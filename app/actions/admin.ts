'use server'

import { db, pool } from '@/lib/db'
import {
  orders, assets, rates, adminPaymentAccounts, user,
  chatMessages, notifications, userPaymentMethods, adminInvites, adminLoginHistory,
  csvDownloadLogs, adminActivityLog, supportTickets,
} from '@/lib/db/schema'
import type { UserRole } from '@/lib/db/schema'
import { eq, desc, and, ne, gte, sql } from 'drizzle-orm'
import { requireRole, requireSecureAdmin } from '@/lib/utils-auth'
import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache'
import { randomUUID } from 'crypto'
import { headers } from 'next/headers'
import { sendOrderStatusEmail, sendOrderResetAdminAlert, sendPaymentAccountChangeAlert } from '@/lib/email'
import { redis, BINANCE_PRICES_KEY } from '@/lib/redis'

// ─── Admin Activity Audit ──────────────────────────────────────────────────

type AuditActor = { id: string; name: string; email: string; role: string }

async function logAdminActivity(
  actor: AuditActor,
  action: string,
  entity: string,
  entityId: string | null,
  description: string,
  metadata?: Record<string, unknown>,
) {
  // Log all admin role actions
  const LOGGABLE_ROLES = ['support', 'kyc_validator', 'reconciliation_admin', 'payments_admin', 'admin', 'super_admin']
  if (!LOGGABLE_ROLES.includes(actor.role)) return
  await db.insert(adminActivityLog).values({
    id: randomUUID(),
    actorId: actor.id,
    actorName: (actor as { name?: string }).name ?? 'Unknown',
    actorEmail: (actor as { email?: string }).email ?? '',
    actorRole: actor.role,
    action,
    entity,
    entityId: entityId ?? null,
    description,
    metadata: metadata ? JSON.stringify(metadata) : null,
    createdAt: new Date(),
  }).catch(() => { /* non-fatal */ })
}

export async function getAdminActivityLog({ limit = 100, offset = 0 }: { limit?: number; offset?: number } = {}) {
  await requireRole(['super_admin'])
  return db
    .select()
    .from(adminActivityLog)
    .orderBy(desc(adminActivityLog.createdAt))
    .limit(limit)
    .offset(offset)
}

// ─── Orders ────────────────────────────────────────────────────────────────

export async function getAllOrders(status?: string) {
  await requireRole(['support', 'admin', 'super_admin', 'payments_admin'])
  const query = db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      userId: orders.userId,
      assetId: orders.assetId,
      assetSymbol: assets.symbol,
      type: orders.type,
      assetAmount: orders.assetAmount,
      fiatAmount: orders.fiatAmount,
      rate: orders.rate,
      currency: orders.currency,
      status: orders.status,
      walletAddress: orders.walletAddress,
      network: orders.network,
      adminPaymentAccountId: orders.adminPaymentAccountId,
      userPaymentMethodId: orders.userPaymentMethodId,
      paymentProofUrl: orders.paymentProofUrl,
      transactionId: orders.transactionId,
      adminNote: orders.adminNote,
      assignedTo: orders.assignedTo,
      claimedBy: orders.claimedBy,
      claimedByName: orders.claimedByName,
      claimedAt: orders.claimedAt,
      claimExpiresAt: orders.claimExpiresAt,
      completedAt: orders.completedAt,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
      userName: user.name,
      userEmail: user.email,
    })
    .from(orders)
    .leftJoin(user, eq(orders.userId, user.id))
    .leftJoin(assets, eq(orders.assetId, assets.id))
    .where(sql`${orders.status} != 'draft'`)
    .orderBy(desc(orders.createdAt))

  const results = await query
  if (status && status !== 'all') {
    return results.filter(o => o.status === status)
  }
  return results
}

export async function getAdminOrder(orderId: string) {
  await requireRole(['support', 'admin', 'super_admin', 'payments_admin'])
  const [order] = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      userId: orders.userId,
      assetId: orders.assetId,
      assetSymbol: assets.symbol,
      assetName: assets.name,
      type: orders.type,
      assetAmount: orders.assetAmount,
      fiatAmount: orders.fiatAmount,
      rate: orders.rate,
      currency: orders.currency,
      status: orders.status,
      walletAddress: orders.walletAddress,
      network: orders.network,
      adminPaymentAccountId: orders.adminPaymentAccountId,
      userPaymentMethodId: orders.userPaymentMethodId,
      paymentProofUrl: orders.paymentProofUrl,
      transactionId: orders.transactionId,
      adminNote: orders.adminNote,
      assignedTo: orders.assignedTo,
      claimedBy: orders.claimedBy,
      claimedByName: orders.claimedByName,
      claimedAt: orders.claimedAt,
      claimExpiresAt: orders.claimExpiresAt,
      completedAt: orders.completedAt,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
      userName: user.name,
      userEmail: user.email,
    })
    .from(orders)
    .leftJoin(user, eq(orders.userId, user.id))
    .leftJoin(assets, eq(orders.assetId, assets.id))
    .where(eq(orders.id, orderId))
    .limit(1)
  return order ?? null
}

// ─── Allowed status transitions per role ──────────────────────────────────
// payments_admin: can only move forward, cannot reset completed/cancelled
// admin / super_admin / support: unrestricted
const PAYMENTS_ADMIN_TRANSITIONS: Record<string, string[]> = {
  pending: ['processing', 'cancelled'],
  processing: ['awaiting_confirmation', 'cancelled'],
  awaiting_confirmation: ['completed', 'cancelled'],
  // completed and cancelled are terminal for payments_admin
}

const CLAIM_TTL_MS = 10 * 60 * 1000 // 10 minutes

export async function claimOrder(orderId: string) {
  const adminUser = await requireRole(['support', 'admin', 'super_admin', 'payments_admin'])
  const now = new Date()

  // Fetch current claim state
  const [current] = await db
    .select({
      status: orders.status,
      claimedBy: orders.claimedBy,
      claimedByName: orders.claimedByName,
      claimExpiresAt: orders.claimExpiresAt,
      orderNumber: orders.orderNumber,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1)

  if (!current) throw new Error('Order not found.')

  // Terminal orders cannot be claimed
  if (['completed', 'cancelled'].includes(current.status)) {
    throw new Error('This order is already finalised.')
  }

  // Check if currently claimed by someone else and claim hasn't expired
  if (
    current.claimedBy &&
    current.claimedBy !== adminUser.id &&
    current.claimExpiresAt &&
    new Date(current.claimExpiresAt) > now
  ) {
    throw new Error(`This order is currently being processed by ${current.claimedByName ?? 'another admin'}. Try again in a few minutes.`)
  }

  const claimExpiresAt = new Date(now.getTime() + CLAIM_TTL_MS)

  await db.update(orders).set({
    claimedBy: adminUser.id,
    claimedByName: adminUser.name,
    claimedAt: now,
    claimExpiresAt,
    updatedAt: now,
  }).where(eq(orders.id, orderId))

  await logAdminActivity(
    adminUser as AuditActor,
    'claim_order',
    'order',
    orderId,
    `Claimed order ${current.orderNumber} for processing (expires ${claimExpiresAt.toISOString()})`,
    { orderId, orderNumber: current.orderNumber },
  )

  revalidatePath('/admin/orders')
  revalidatePath(`/admin/orders/${orderId}`)
  return { claimExpiresAt }
}

export async function releaseOrderClaim(orderId: string) {
  const adminUser = await requireRole(['support', 'admin', 'super_admin', 'payments_admin'])

  const [current] = await db
    .select({ claimedBy: orders.claimedBy, orderNumber: orders.orderNumber })
    .from(orders).where(eq(orders.id, orderId)).limit(1)

  if (!current) throw new Error('Order not found.')

  // Only the claim holder or a senior admin can release
  const isSenior = ['admin', 'super_admin'].includes(adminUser.role ?? '')
  if (current.claimedBy !== adminUser.id && !isSenior) {
    throw new Error('You can only release your own claim.')
  }

  await db.update(orders).set({
    claimedBy: null,
    claimedByName: null,
    claimedAt: null,
    claimExpiresAt: null,
    updatedAt: new Date(),
  }).where(eq(orders.id, orderId))

  await logAdminActivity(
    adminUser as AuditActor,
    'release_order_claim',
    'order',
    orderId,
    `Released claim on order ${current.orderNumber}`,
    { orderId, orderNumber: current.orderNumber },
  )

  revalidatePath('/admin/orders')
  revalidatePath(`/admin/orders/${orderId}`)
}

export async function updateOrderStatus(
  orderId: string,
  status: string,
  adminNote?: string
) {
  const adminUser = await requireRole(['support', 'admin', 'super_admin', 'payments_admin'])
  const now = new Date()

  const [before] = await db
    .select({
      status: orders.status,
      orderNumber: orders.orderNumber,
      claimedBy: orders.claimedBy,
      claimExpiresAt: orders.claimExpiresAt,
    })
    .from(orders).where(eq(orders.id, orderId)).limit(1)

  if (!before) throw new Error('Order not found.')

  // Role-based transition enforcement for payments_admin
  const role = (adminUser as { role?: string }).role ?? ''
  if (role === 'payments_admin') {
    const allowed = PAYMENTS_ADMIN_TRANSITIONS[before.status] ?? []
    if (!allowed.includes(status)) {
      throw new Error(
        `You cannot move this order from "${before.status}" to "${status}". ` +
        (before.status === 'completed' || before.status === 'cancelled'
          ? 'Completed and cancelled orders can only be reset by an admin.'
          : `Allowed next statuses: ${allowed.join(', ')}.`)
      )
    }
  }

  // Claim verification — must hold a non-expired claim to update status
  const claimActive = before.claimedBy && before.claimExpiresAt && new Date(before.claimExpiresAt) > now
  if (claimActive && before.claimedBy !== adminUser.id) {
    throw new Error('This order is claimed by another admin. You cannot update its status right now.')
  }
  // If this admin WAS the claimer but their claim has expired, force a re-claim
  if (!claimActive && before.claimedBy === adminUser.id && before.claimExpiresAt) {
    throw new Error('Your claim on this order has expired. Please re-claim the order before processing it.')
  }

  const update: Record<string, unknown> = {
    status,
    updatedAt: now,
    ...(adminNote !== undefined ? { adminNote } : {}),
    ...(status === 'completed' || status === 'cancelled'
      // Clear the claim when order is finalised; record who completed it
      ? {
          completedAt: status === 'completed' ? now : undefined,
          completedBy: status === 'completed' ? adminUser.id : null,
          completedByName: status === 'completed' ? ((adminUser as { name?: string }).name ?? null) : null,
          completedByEmail: status === 'completed' ? ((adminUser as { email?: string }).email ?? null) : null,
          claimedBy: null, claimedByName: null, claimedAt: null, claimExpiresAt: null,
        }
      : {}),
  }
  await db.update(orders).set(update).where(eq(orders.id, orderId))
  await logAdminActivity(
    adminUser as AuditActor,
    'update_order_status',
    'order',
    orderId,
    `Changed order ${before?.orderNumber ?? orderId} status from "${before?.status ?? '?'}" to "${status}"${adminNote ? ` — note: "${adminNote}"` : ''}`,
    { orderId, orderNumber: before?.orderNumber, from: before?.status, to: status, adminNote },
  )

  // Notify customer (in-app + email)
  const [order] = await db
    .select({
      id: orders.id, orderNumber: orders.orderNumber, userId: orders.userId,
      type: orders.type, assetAmount: orders.assetAmount, fiatAmount: orders.fiatAmount,
      assetId: orders.assetId, adminNote: orders.adminNote,
      rate: orders.rate, network: orders.network, walletAddress: orders.walletAddress,
      transactionId: orders.transactionId, userPaymentMethodId: orders.userPaymentMethodId,
      completedAt: orders.completedAt,
    })
    .from(orders).where(eq(orders.id, orderId)).limit(1)
  if (order) {
    const msgMap: Record<string, string> = {
      processing: 'Your order is being processed.',
      awaiting_payment: 'Please complete your payment to proceed.',
      awaiting_confirmation: 'We received your payment and are confirming.',
      completed: 'Your order is complete!',
      cancelled: 'Your order was cancelled.',
    }
    if (msgMap[status]) {
      await db.insert(notifications).values({
        id: randomUUID(),
        userId: order.userId,
        title: `Order ${status.replace(/_/g, ' ')}`,
        message: msgMap[status],
        type: status === 'completed' ? 'success' : status === 'cancelled' ? 'error' : 'info',
        orderId,
      })
    }

    // Fire-and-forget email
    const [userRow] = await db.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, order.userId)).limit(1)
    const [assetRow] = await db.select({ symbol: assets.symbol }).from(assets).where(eq(assets.id, order.assetId)).limit(1)
    if (userRow && assetRow) {
      let payoutAccount: string | null = null
      if (order.type === 'sell' && order.userPaymentMethodId) {
        const [pm] = await db
          .select({ accountName: userPaymentMethods.accountName, accountNumber: userPaymentMethods.accountNumber, provider: userPaymentMethods.provider })
          .from(userPaymentMethods)
          .where(eq(userPaymentMethods.id, order.userPaymentMethodId))
          .limit(1)
        if (pm) payoutAccount = `${pm.provider ? `${pm.provider} · ` : ''}${pm.accountName} · ${pm.accountNumber}`
      }
      const isBuy = order.type === 'buy'
      sendOrderStatusEmail({
        to: userRow.email,
        userName: userRow.name ?? userRow.email,
        orderNumber: order.orderNumber,
        orderId: order.id,
        type: order.type as 'buy' | 'sell',
        assetAmount: order.assetAmount,
        assetSymbol: assetRow.symbol,
        fiatAmount: order.fiatAmount,
        status,
        adminNote: adminNote ?? null,
        details: [
          { label: 'Rate', value: `GHS ${Number(order.rate).toLocaleString()} / ${assetRow.symbol}` },
          { label: 'Network', value: order.network },
          { label: isBuy ? 'Sent to wallet' : 'From wallet', value: order.walletAddress, mono: true },
          { label: isBuy ? 'Your payment ref' : 'Your tx hash', value: order.transactionId, mono: true },
          { label: 'Paid out to', value: payoutAccount },
          {
            label: 'Completed',
            value: status === 'completed' && order.completedAt
              ? new Date(order.completedAt).toLocaleString('en-GB', { timeZone: 'Africa/Accra', dateStyle: 'medium', timeStyle: 'short' })
              : null,
          },
        ],
      }).catch(err => console.error('[email] order status email failed:', err))
    }
  }

  // Auto-adjust company balances when an order is completed
  if (status === 'completed') {
    const { autoUpdateBalanceOnOrder } = await import('@/app/actions/reconciliation')
    await autoUpdateBalanceOnOrder(orderId).catch(() => {
      // Non-fatal — reconciliation balances may not be set up yet
    })
  }

  revalidatePath('/admin/orders')
  revalidatePath(`/admin/orders/${orderId}`)
  revalidateTag('admin-stats', 'seconds')
  revalidateTag('volume-stats', 'seconds')
}

/**
 * Resets a completed or cancelled order back to "pending".
 * Requires a valid TOTP code from the acting admin — only admin / super_admin may call this.
 * Every reset is written to adminActivityLog with full before/after metadata.
 */
export async function resetOrderToPending(
  orderId: string,
  totpCode: string,
  reason: string,
): Promise<{ ok: boolean; error?: string }> {
  const adminUser = await requireRole(['admin', 'super_admin'])

  // TOTP gate
  const { verifyAdminTotpCode } = await import('@/app/actions/admin-settings')
  const verify = await verifyAdminTotpCode(totpCode)
  if (!verify.ok) return { ok: false, error: verify.error ?? 'Invalid 2FA code' }

  const now = new Date()

  // Single read — fetch everything needed for the update, audit log, and notifications
  const [order] = await db
    .select({
      status: orders.status, orderNumber: orders.orderNumber,
      userId: orders.userId, type: orders.type,
      assetAmount: orders.assetAmount, fiatAmount: orders.fiatAmount,
      assetId: orders.assetId,
      completedBy: orders.completedBy,
      completedByName: orders.completedByName,
      completedByEmail: orders.completedByEmail,
    })
    .from(orders).where(eq(orders.id, orderId)).limit(1)

  if (!order) return { ok: false, error: 'Order not found.' }
  if (!['completed', 'cancelled'].includes(order.status)) {
    return { ok: false, error: `Order is "${order.status}" — only completed or cancelled orders can be reset.` }
  }

  // Run the write + audit log + user/asset lookups all in parallel
  const [, , [userRow], [assetRow]] = await Promise.all([
    db.update(orders).set({
      status: 'pending',
      adminNote: reason || null,
      claimedBy: null, claimedByName: null, claimedAt: null, claimExpiresAt: null,
      completedAt: null,
      updatedAt: now,
    }).where(eq(orders.id, orderId)),

    logAdminActivity(
      adminUser as AuditActor,
      'reset_order_to_pending',
      'order',
      orderId,
      `Reset order ${order.orderNumber} from "${order.status}" to "pending" — reason: "${reason || 'none'}"`,
      { orderId, orderNumber: order.orderNumber, from: order.status, to: 'pending', reason, actorId: adminUser.id, actorName: (adminUser as { name?: string }).name },
    ),

    db.select({ id: user.id, email: user.email, name: user.name })
      .from(user).where(eq(user.id, order.userId)).limit(1),

    db.select({ symbol: assets.symbol })
      .from(assets).where(eq(assets.id, order.assetId)).limit(1),
  ])

  // 1. In-app notification for the customer
  await db.insert(notifications).values({
    id: randomUUID(),
    userId: order.userId,
    title: 'Order reset to pending',
    message: `Your order ${order.orderNumber} has been reset to pending for review. Our team will be in touch shortly.`,
    type: 'warning',
    orderId,
  })

  // 2. Email to customer — fire-and-forget
  if (userRow && assetRow) {
    sendOrderStatusEmail({
      to: userRow.email,
      userName: userRow.name ?? userRow.email,
      orderNumber: order.orderNumber,
      orderId,
      type: order.type as 'buy' | 'sell',
      assetAmount: order.assetAmount,
      assetSymbol: assetRow.symbol,
      fiatAmount: order.fiatAmount,
      status: 'pending',
      adminNote: reason || null,
    }).catch(() => {})
  }

  // 3. Email the admin who completed this order + generic ADMIN_EMAIL inbox
  const adminUserTyped = adminUser as AuditActor
  const notifyAdminEmails = new Map<string, string>() // email → display name

  if (process.env.ADMIN_EMAIL) {
    notifyAdminEmails.set(process.env.ADMIN_EMAIL, 'Admin Team')
  }

  if (
    order.completedByEmail &&
    order.completedByEmail !== adminUser.email &&
    order.completedByEmail !== process.env.ADMIN_EMAIL
  ) {
    notifyAdminEmails.set(order.completedByEmail, order.completedByName ?? 'Admin')
  }

  for (const [email, name] of notifyAdminEmails) {
    sendOrderResetAdminAlert({
      adminEmail: email,
      adminName: name,
      resetByName: adminUserTyped.name,
      resetByEmail: adminUserTyped.email,
      resetByRole: adminUserTyped.role,
      orderNumber: order.orderNumber,
      orderId,
      previousStatus: order.status,
      reason,
    }).catch(() => {})
  }

  revalidatePath('/admin/orders')
  revalidatePath(`/admin/orders/${orderId}`)
  revalidateTag('admin-stats', 'seconds')
  revalidateTag('volume-stats', 'seconds')
  return { ok: true }
}

/** Returns the full reset history for a given order from the audit log. */
export async function getOrderResetLog(orderId: string) {
  await requireRole(['admin', 'super_admin'])
  return db
    .select()
    .from(adminActivityLog)
    .where(and(eq(adminActivityLog.action, 'reset_order_to_pending'), eq(adminActivityLog.entityId, orderId)))
    .orderBy(desc(adminActivityLog.createdAt))
}

export async function setOrderWalletAddress(orderId: string, walletAddress: string, network: string) {
  const adminUser = await requireSecureAdmin(['super_admin'])
  await db.update(orders).set({ walletAddress, network, updatedAt: new Date() }).where(eq(orders.id, orderId))
  await logAdminActivity(
    adminUser as AuditActor,
    'set_order_wallet_address',
    'order',
    orderId,
    `Set wallet address on order ${orderId} — network: ${network}, address: ${walletAddress}`,
    { orderId, walletAddress, network },
  )
  revalidatePath(`/admin/orders/${orderId}`)
}

export async function getAdminOrderChatMessages(orderId: string) {
  await requireRole(['support', 'admin', 'super_admin', 'payments_admin'])
  return db.select().from(chatMessages).where(eq(chatMessages.orderId, orderId)).orderBy(chatMessages.createdAt)
}

export async function getAdminOrderPaymentMethods(userPaymentMethodId: string | null) {
  if (!userPaymentMethodId) return null
  await requireRole(['support', 'admin', 'super_admin', 'payments_admin'])
  const [m] = await db.select().from(userPaymentMethods).where(eq(userPaymentMethods.id, userPaymentMethodId)).limit(1)
  return m ?? null
}

// ─── Stats ──────────────────��───────────────────────��───��──────────────────

// Raw DB fetch — used directly in dev and wrapped in unstable_cache for prod.
async function fetchAdminStats() {
  const [counts] = await db
    .select({
      total:      sql<string>`count(*)`,
      completed:  sql<string>`count(*) filter (where ${orders.status} = 'completed')`,
      pending:    sql<string>`count(*) filter (where ${orders.status} = 'pending')`,
      processing: sql<string>`count(*) filter (where ${orders.status} in ('processing','awaiting_confirmation'))`,
    })
    .from(orders)
  const [{ totalUsers }] = await db
    .select({ totalUsers: sql<string>`count(*)` })
    .from(user)
    .where(eq(user.role, 'customer'))
  return {
    total:      parseInt(counts?.total      ?? '0', 10),
    completed:  parseInt(counts?.completed  ?? '0', 10),
    pending:    parseInt(counts?.pending    ?? '0', 10),
    processing: parseInt(counts?.processing ?? '0', 10),
    totalUsers: parseInt(totalUsers ?? '0', 10),
  }
}

// Cached version for production only (unstable_cache tag-busting is broken in dev)
const _getAdminStatsCached = unstable_cache(fetchAdminStats, ['admin-stats'], { revalidate: 120, tags: ['admin-stats'] })

export async function getAdminStats() {
  await requireRole(['admin', 'super_admin'])
  return process.env.NODE_ENV === 'production' ? _getAdminStatsCached() : fetchAdminStats()
}

// All three time windows in 2 queries total (aggregation + top-user per window).
async function fetchVolumeStats() {
    const now  = new Date()
    const h24  = new Date(now.getTime() - 24 * 60 * 60 * 1000)
    const d7   = new Date(now.getTime() - 7  * 24 * 60 * 60 * 1000)
    const d30  = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

    // One query — conditional aggregation across all three windows
    const [agg] = await db
      .select({
        ghs24:  sql<string>`coalesce(sum(${orders.fiatAmount}::numeric) filter (where ${orders.completedAt} >= ${h24}), 0)`,
        cnt24:  sql<string>`count(*) filter (where ${orders.completedAt} >= ${h24})`,
        usr24:  sql<string>`count(distinct ${orders.userId}) filter (where ${orders.completedAt} >= ${h24})`,
        ghs7:   sql<string>`coalesce(sum(${orders.fiatAmount}::numeric) filter (where ${orders.completedAt} >= ${d7}),  0)`,
        cnt7:   sql<string>`count(*) filter (where ${orders.completedAt} >= ${d7})`,
        usr7:   sql<string>`count(distinct ${orders.userId}) filter (where ${orders.completedAt} >= ${d7})`,
        ghs30:  sql<string>`coalesce(sum(${orders.fiatAmount}::numeric) filter (where ${orders.completedAt} >= ${d30}), 0)`,
        cnt30:  sql<string>`count(*) filter (where ${orders.completedAt} >= ${d30})`,
        usr30:  sql<string>`count(distinct ${orders.userId}) filter (where ${orders.completedAt} >= ${d30})`,
      })
      .from(orders)
      .where(and(eq(orders.status, 'completed'), gte(orders.completedAt, d30)))

    // One query — top user per window (rank by 30-day volume covers all three)
    const topUsers = await db
      .select({
        email:  user.email,
        name:   user.name,
        vol24:  sql<string>`coalesce(sum(${orders.fiatAmount}::numeric) filter (where ${orders.completedAt} >= ${h24}), 0)`,
        tr24:   sql<string>`count(*) filter (where ${orders.completedAt} >= ${h24})`,
        vol7:   sql<string>`coalesce(sum(${orders.fiatAmount}::numeric) filter (where ${orders.completedAt} >= ${d7}),  0)`,
        tr7:    sql<string>`count(*) filter (where ${orders.completedAt} >= ${d7})`,
        vol30:  sql<string>`coalesce(sum(${orders.fiatAmount}::numeric) filter (where ${orders.completedAt} >= ${d30}), 0)`,
        tr30:   sql<string>`count(*) filter (where ${orders.completedAt} >= ${d30})`,
      })
      .from(orders)
      .leftJoin(user, eq(orders.userId, user.id))
      .where(and(eq(orders.status, 'completed'), gte(orders.completedAt, d30)))
      .groupBy(orders.userId, user.email, user.name)
      .orderBy(sql`sum(${orders.fiatAmount}::numeric) filter (where ${orders.completedAt} >= ${d30}) desc`)
      .limit(5)

    const p = (v?: string) => parseFloat(v ?? '0')
    const i = (v?: string) => parseInt(v ?? '0', 10)

    const star = (vol: string, trades: string) => {
      const top = topUsers.find(u => parseFloat(vol) > 0)
      return top ? { email: top.email ?? '—', name: top.name ?? '—', volume: p(vol), trades: i(trades) } : null
    }

    return {
      h24: { totalGhs: p(agg?.ghs24), tradeCount: i(agg?.cnt24), userCount: i(agg?.usr24), star: star(topUsers[0]?.vol24 ?? '0', topUsers[0]?.tr24 ?? '0') },
      d7:  { totalGhs: p(agg?.ghs7),  tradeCount: i(agg?.cnt7),  userCount: i(agg?.usr7),  star: star(topUsers[0]?.vol7  ?? '0', topUsers[0]?.tr7  ?? '0') },
      d30: { totalGhs: p(agg?.ghs30), tradeCount: i(agg?.cnt30), userCount: i(agg?.usr30), star: star(topUsers[0]?.vol30 ?? '0', topUsers[0]?.tr30 ?? '0') },
    }
}

// Cached version for production only (unstable_cache tag-busting is broken in dev)
const _getVolumeStatsCached = unstable_cache(fetchVolumeStats, ['volume-stats'], { revalidate: 120, tags: ['volume-stats'] })

export async function getVolumeStats() {
  await requireRole(['admin', 'super_admin'])
  return process.env.NODE_ENV === 'production' ? _getVolumeStatsCached() : fetchVolumeStats()
}

// ─── Rates ─────────────────────────────────────────────────────────────────

// Returns USDT buy rate in GHS (e.g. 15.5 means 1 USDT = GHS 15.5)
// Used to convert GHS volume figures to USD equivalents
export async function getUsdtBuyRate(): Promise<number | null> {
  await requireRole(['admin', 'super_admin', 'support', 'kyc_validator', 'reconciliation_admin', 'payments_admin'])
  const usdtAsset = await db
    .select({ buyRate: rates.buyRate })
    .from(assets)
    .innerJoin(rates, and(eq(rates.assetId, assets.id), eq(rates.isActive, true)))
    .where(and(eq(assets.symbol, 'USDT'), eq(assets.isActive, true)))
    .limit(1)
  const raw = usdtAsset[0]?.buyRate
  return raw ? Number(raw) : null
}

export async function getRatesWithAssets() {
  await requireRole(['admin', 'super_admin'])
  return db
    .select({
      rateId: rates.id,
      assetId: assets.id,
      symbol: assets.symbol,
      name: assets.name,
      network: assets.network,
      icon: assets.icon,
      buyRate: rates.buyRate,
      sellRate: rates.sellRate,
      currency: rates.currency,
      isActive: rates.isActive,
      updatedAt: rates.updatedAt,
    })
    .from(assets)
    .leftJoin(rates, and(eq(rates.assetId, assets.id), eq(rates.isActive, true)))
    .where(eq(assets.isActive, true))
}

// Combined assets + rates + networkFee for the unified Assets & Rates page
export async function getAssetsWithRates() {
  await requireRole(['admin', 'super_admin'])
  const rows = await db
    .select({
      id: assets.id,
      symbol: assets.symbol,
      name: assets.name,
      network: assets.network,
      icon: assets.icon,
      networkFee: assets.networkFee,
      isActive: assets.isActive,
      createdAt: assets.createdAt,
      rateId: rates.id,
      buyRate: rates.buyRate,
      sellRate: rates.sellRate,
    })
    .from(assets)
    .leftJoin(rates, and(eq(rates.assetId, assets.id), eq(rates.isActive, true)))
    .orderBy(assets.symbol)
  return rows
}

export async function upsertRate(assetId: string, buyRate: string, sellRate: string) {
  const adminUser = await requireRole(['admin', 'super_admin'])

  if (isNaN(Number(buyRate)) || Number(buyRate) <= 0) throw new Error('Buy rate must be a positive number')
  if (isNaN(Number(sellRate)) || Number(sellRate) <= 0) throw new Error('Sell rate must be a positive number')

  // Get asset name for logging
  const [asset] = await db.select({ symbol: assets.symbol }).from(assets).where(eq(assets.id, assetId)).limit(1)

  // Deactivate old rate
  await db
    .update(rates)
    .set({ isActive: false, updatedAt: new Date() })
    .where(and(eq(rates.assetId, assetId), eq(rates.isActive, true)))

  // Insert new active rate
  await db.insert(rates).values({
    id: randomUUID(),
    assetId,
    buyRate,
    sellRate,
    currency: 'GHS',
    isActive: true,
    updatedBy: adminUser.id,
    updatedAt: new Date(),
    createdAt: new Date(),
  })

  await logAdminActivity(
    adminUser as AuditActor,
    'upsert_rate',
    'asset',
    assetId,
    `Updated ${asset?.symbol ?? assetId} rates — buy: GHS ${buyRate}, sell: GHS ${sellRate}`,
    { assetId, symbol: asset?.symbol, buyRate, sellRate },
  )

  // If USDT base rate changed, bust Redis price cache so the next
  // getAssetsWithRates call immediately re-fetches from Binance
  if (asset?.symbol === 'USDT') {
    await redis.del(BINANCE_PRICES_KEY)
  }

  revalidatePath('/admin/assets')
  revalidatePath('/')
  revalidateTag('assets-rates', 'seconds')
}

/**
 * Admin-triggered: force-bust the Binance Redis price cache.
 * The next getAssetsWithRates call will pull a fresh Binance price immediately.
 */
export async function bustPriceCache() {
  await requireRole(['admin', 'super_admin'])
  await redis.del(BINANCE_PRICES_KEY)
  revalidateTag('assets-rates', 'seconds')
  return { ok: true }
}

// ─── Assets ────────────────────────────────────────────────────────────────

export async function getAllAssets() {
  await requireRole(['admin', 'super_admin', 'payments_admin'])
  return db.select().from(assets).orderBy(assets.symbol)
}

export async function createAsset(data: { symbol: string; name: string; network: string; icon: string; networkFee?: string }) {
  const adminUser = await requireRole(['admin', 'super_admin'])
  const newId = randomUUID()
  await db.insert(assets).values({
    id: newId,
    symbol: data.symbol.toUpperCase(),
    name: data.name,
    network: data.network,
    icon: data.icon,
    networkFee: data.networkFee && Number(data.networkFee) > 0 ? data.networkFee : '0',
    isActive: true,
    createdAt: new Date(),
  })
  await logAdminActivity(
    adminUser as AuditActor,
    'create_asset',
    'asset',
    newId,
    `Created new asset ${data.symbol.toUpperCase()} (${data.name}) on ${data.network}`,
    { ...data },
  )
  revalidatePath('/admin/assets')
  revalidateTag('assets-rates', 'seconds')
}

export async function updateNetworkFee(assetId: string, networkFee: string) {
  const adminUser = await requireRole(['admin', 'super_admin'])
  const fee = Number(networkFee)
  if (isNaN(fee) || fee < 0) throw new Error('Invalid network fee')
  const [asset] = await db.select({ symbol: assets.symbol }).from(assets).where(eq(assets.id, assetId)).limit(1)
  await db.update(assets).set({ networkFee: fee.toString() }).where(eq(assets.id, assetId))
  await logAdminActivity(
    adminUser as AuditActor,
    'update_network_fee',
    'asset',
    assetId,
    `Updated ${asset?.symbol ?? assetId} network fee to ${fee} USDT`,
    { assetId, symbol: asset?.symbol, networkFee: fee.toString() },
  )
  revalidatePath('/admin/assets')
  revalidateTag('assets-rates', 'seconds')
}

export async function toggleAsset(id: string, isActive: boolean) {
  const adminUser = await requireRole(['admin', 'super_admin'])
  const [asset] = await db.select({ symbol: assets.symbol }).from(assets).where(eq(assets.id, id)).limit(1)
  await db.update(assets).set({ isActive }).where(eq(assets.id, id))
  await logAdminActivity(
    adminUser as AuditActor,
    'toggle_asset',
    'asset',
    id,
    `${isActive ? 'Enabled' : 'Disabled'} asset ${asset?.symbol ?? id}`,
    { assetId: id, symbol: asset?.symbol, isActive },
  )
  revalidatePath('/admin/assets')
  revalidatePath('/')
  revalidateTag('assets-rates', 'seconds')
}

// ─── Admin Payment Accounts ─────────�����───────────────��──────────────────────

export async function getAdminPaymentAccounts() {
  await requireRole(['support', 'admin', 'super_admin', 'payments_admin'])
  return db.select().from(adminPaymentAccounts).orderBy(desc(adminPaymentAccounts.createdAt))
}

export async function getAdminPaymentAccountById(id: string) {
  await requireRole(['support', 'admin', 'super_admin', 'payments_admin'])
  const [row] = await db.select().from(adminPaymentAccounts).where(eq(adminPaymentAccounts.id, id)).limit(1)
  return row ?? null
}

export async function getAssetById(id: string) {
  const [row] = await db
    .select({ id: assets.id, symbol: assets.symbol, name: assets.name, network: assets.network })
    .from(assets).where(eq(assets.id, id)).limit(1)
  return row ?? null
}

export async function getActiveAssets() {
  return db
    .select({ id: assets.id, symbol: assets.symbol, name: assets.name, network: assets.network })
    .from(assets)
    .where(eq(assets.isActive, true))
    .orderBy(assets.symbol)
}

// Only super_admins may change where customer funds are sent, and every
// change triggers an out-of-band alert to the CEO.
const PAYMENT_ACCOUNT_EDITOR_ROLES: UserRole[] = ['super_admin']

async function getRequestIp() {
  const h = await headers()
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown'
}

async function alertPaymentAccountChange(
  actor: AuditActor,
  action: 'created' | 'enabled' | 'disabled' | 'deleted',
  account: { accountName?: string | null; accountNumber?: string | null; provider?: string | null; type?: string | null },
) {
  const ip = await getRequestIp()
  await sendPaymentAccountChangeAlert({
    action,
    actorName: actor.name ?? 'Unknown',
    actorEmail: actor.email ?? '',
    actorRole: actor.role,
    accountName: account.accountName ?? '—',
    accountNumber: account.accountNumber ?? '—',
    provider: account.provider ?? '—',
    type: account.type ?? '—',
    ip,
  }).catch((err) => console.error('[payment-account-alert] failed to send', err))
}

export async function createAdminPaymentAccount(data: {
  type: string; accountName: string; accountNumber: string; provider: string; currency: string
}) {
  const adminUser = await requireSecureAdmin(PAYMENT_ACCOUNT_EDITOR_ROLES)
  const newId = randomUUID()
  await db.insert(adminPaymentAccounts).values({
    id: newId,
    type: data.type,
    accountName: data.accountName,
    accountNumber: data.accountNumber,
    provider: data.provider,
    currency: data.currency,
    isActive: true,
    createdBy: adminUser.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  })
  await logAdminActivity(
    adminUser as AuditActor,
    'create_payment_account',
    'payment_account',
    newId,
    `Added ${data.type} payment account "${data.accountName}" (${data.provider} — ${data.accountNumber})`,
    { ...data },
  )
  await alertPaymentAccountChange(adminUser as AuditActor, 'created', data)
  revalidatePath('/admin/accounts')
  revalidateTag('payment-accounts', 'seconds')
}

export async function toggleAdminPaymentAccount(id: string, isActive: boolean) {
  const adminUser = await requireSecureAdmin(PAYMENT_ACCOUNT_EDITOR_ROLES)
  const [acct] = await db.select({
    accountName: adminPaymentAccounts.accountName,
    accountNumber: adminPaymentAccounts.accountNumber,
    provider: adminPaymentAccounts.provider,
    type: adminPaymentAccounts.type,
  }).from(adminPaymentAccounts).where(eq(adminPaymentAccounts.id, id)).limit(1)
  await db.update(adminPaymentAccounts).set({ isActive, updatedAt: new Date() }).where(eq(adminPaymentAccounts.id, id))
  await alertPaymentAccountChange(adminUser as AuditActor, isActive ? 'enabled' : 'disabled', acct ?? {})
  await logAdminActivity(
    adminUser as AuditActor,
    'toggle_payment_account',
    'payment_account',
    id,
    `${isActive ? 'Enabled' : 'Disabled'} payment account "${acct?.accountName ?? id}"`,
    { id, accountName: acct?.accountName, isActive },
  )
  revalidatePath('/admin/accounts')
  revalidateTag('payment-accounts', 'seconds')
}

export async function deleteAdminPaymentAccount(id: string) {
  const adminUser = await requireSecureAdmin(PAYMENT_ACCOUNT_EDITOR_ROLES)
  const [acct] = await db.select({
    accountName: adminPaymentAccounts.accountName,
    accountNumber: adminPaymentAccounts.accountNumber,
    provider: adminPaymentAccounts.provider,
    type: adminPaymentAccounts.type,
  }).from(adminPaymentAccounts).where(eq(adminPaymentAccounts.id, id)).limit(1)
  await db.delete(adminPaymentAccounts).where(eq(adminPaymentAccounts.id, id))
  await alertPaymentAccountChange(adminUser as AuditActor, 'deleted', acct ?? {})
  await logAdminActivity(
    adminUser as AuditActor,
    'delete_payment_account',
    'payment_account',
    id,
    `Deleted payment account "${acct?.accountName ?? id}" (${acct?.provider ?? ''})`,
    { id, accountName: acct?.accountName, provider: acct?.provider },
  )
  revalidatePath('/admin/accounts')
  revalidateTag('payment-accounts', 'seconds')
}

// ─── Users ─────────────���─���─────────────────────────────────────────────────

export async function getAllUsers() {
  await requireRole(['admin', 'super_admin'])
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      accountType: user.accountType,
      businessName: user.businessName,
      banned: user.banned,
      banReason: user.banReason,
      banExpires: user.banExpires,
      emailVerified: user.emailVerified,
      kycStatus: user.kycStatus,
      createdAt: user.createdAt,
      lockedUntil: sql<Date | null>`"user"."lockedUntil"`,
    })
    .from(user)
    .where(eq(user.role, 'customer'))
    .orderBy(desc(user.createdAt))
}

export async function unlockUserAccount(userId: string) {
  const adminUser = await requireRole(['admin', 'super_admin'])
  const [target] = await db
    .select({ email: user.email, name: user.name })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1)
  await pool.query(
    'UPDATE "user" SET "failedLoginAttempts" = 0, "lockedUntil" = NULL WHERE id = $1',
    [userId],
  )
  await logAdminActivity(
    adminUser as AuditActor,
    'unlock_account',
    'user',
    userId,
    `Unlocked account for ${target?.email ?? userId}`,
    { userId, email: target?.email, name: target?.name },
  )
  revalidatePath('/admin/users')
}

export async function banUser(userId: string, reason: string) {
  const adminUser = await requireRole(['admin', 'super_admin'])
  const [target] = await db.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, userId)).limit(1)
  const finalReason = reason.trim() || 'Banned by admin'
  await db
    .update(user)
    .set({ banned: true, banReason: finalReason, banExpires: null, updatedAt: new Date() })
    .where(eq(user.id, userId))
  await logAdminActivity(
    adminUser as AuditActor,
    'ban_user',
    'user',
    userId,
    `Permanently banned user ${target?.email ?? userId} — reason: "${finalReason}"`,
    { userId, email: target?.email, name: target?.name, reason: finalReason },
  )
  revalidatePath('/admin/users')
}

export async function suspendUser(userId: string, reason: string, expiresAt: Date) {
  const adminUser = await requireRole(['admin', 'super_admin'])
  const [target] = await db.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, userId)).limit(1)
  const finalReason = reason.trim() || 'Suspended by admin'
  await db
    .update(user)
    .set({ banned: true, banReason: finalReason, banExpires: expiresAt, updatedAt: new Date() })
    .where(eq(user.id, userId))
  await logAdminActivity(
    adminUser as AuditActor,
    'suspend_user',
    'user',
    userId,
    `Suspended user ${target?.email ?? userId} until ${expiresAt.toISOString().slice(0, 10)} — reason: "${finalReason}"`,
    { userId, email: target?.email, name: target?.name, reason: finalReason, expiresAt: expiresAt.toISOString() },
  )
  revalidatePath('/admin/users')
}

export async function unbanUser(userId: string) {
  const adminUser = await requireRole(['admin', 'super_admin'])
  const [target] = await db.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, userId)).limit(1)
  await db
    .update(user)
    .set({ banned: false, banReason: null, banExpires: null, updatedAt: new Date() })
    .where(eq(user.id, userId))
  await logAdminActivity(
    adminUser as AuditActor,
    'unban_user',
    'user',
    userId,
    `Restored access for user ${target?.email ?? userId}`,
    { userId, email: target?.email, name: target?.name },
  )
  revalidatePath('/admin/users')
}

export async function toggleUserBan(userId: string, banned: boolean) {
  await requireRole(['admin', 'super_admin'])
  await db
    .update(user)
    .set({ banned, banReason: banned ? 'Banned by admin' : null, updatedAt: new Date() })
    .where(eq(user.id, userId))
  revalidatePath('/admin/users')
}

// ─── Team Management (Super Admin only) ───────────────────────────────────

export async function getTeamMembers() {
  await requireRole(['super_admin'])
  return db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt })
    .from(user)
    .where(ne(user.role, 'customer'))
    .orderBy(desc(user.createdAt))
}

export async function updateTeamMemberRole(userId: string, role: string) {
  await requireRole(['super_admin'])
  await db.update(user).set({ role, updatedAt: new Date() }).where(eq(user.id, userId))
  revalidatePath('/admin/team')
}

export async function removeTeamMember(userId: string) {
  await requireRole(['super_admin'])
  // Downgrade to customer instead of delete
  await db.update(user).set({ role: 'customer', updatedAt: new Date() }).where(eq(user.id, userId))
  revalidatePath('/admin/team')
}

const ALLOWED_DOMAIN = 'eezzygroup.com'

export async function inviteTeamMember(email: string, role: string) {
  const inviter = await requireRole(['super_admin'])

  // Domain check — only @eezzygroup.com
  const domain = email.split('@')[1]?.toLowerCase()
  if (domain !== ALLOWED_DOMAIN) {
    throw new Error(`Only @${ALLOWED_DOMAIN} email addresses can be invited.`)
  }

  // Prevent duplicate pending invites
  const [existing] = await db.select().from(adminInvites).where(eq(adminInvites.email, email)).limit(1)
  if (existing && !existing.acceptedAt && new Date(existing.expiresAt) > new Date()) {
    throw new Error('An active invite already exists for this email.')
  }

  // Validate role
  const ALLOWED_ROLES = ['support', 'kyc_validator', 'reconciliation_admin', 'payments_admin', 'admin']
  if (!ALLOWED_ROLES.includes(role)) throw new Error('Invalid role selected.')

  // If the user already has an account, upgrade their role directly
  const [existingUser] = await db.select().from(user).where(eq(user.email, email)).limit(1)
  if (existingUser) {
    if (existingUser.role !== 'customer') throw new Error('This person is already a team member.')
    await db.update(user).set({ role, updatedAt: new Date() }).where(eq(user.id, existingUser.id))
    revalidatePath('/admin/team')
    return { invited: false, upgraded: true }
  }

  // No account yet — create invite token (expires in 7 days)
  const token = randomUUID()
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  await db.insert(adminInvites).values({
    id: randomUUID(),
    email,
    role,
    token,
    invitedBy: inviter.id,
    expiresAt,
    createdAt: new Date(),
  }).onConflictDoUpdate({
    target: adminInvites.email,
    set: { role, token, invitedBy: inviter.id, expiresAt, acceptedAt: null },
  })

  revalidatePath('/admin/team')
  return { invited: true, upgraded: false, token }
}

export async function getPendingInvites() {
  await requireRole(['super_admin'])
  return db
    .select()
    .from(adminInvites)
    .where(eq(adminInvites.acceptedAt, null as unknown as Date))
    .orderBy(desc(adminInvites.createdAt))
}

export async function revokeInvite(id: string) {
  await requireRole(['super_admin'])
  await db.delete(adminInvites).where(eq(adminInvites.id, id))
  revalidatePath('/admin/team')
}

export async function getInviteByToken(token: string) {
  const [invite] = await db.select().from(adminInvites).where(eq(adminInvites.token, token)).limit(1)
  if (!invite) return null
  if (invite.acceptedAt) return null
  if (new Date(invite.expiresAt) < new Date()) return null
  return invite
}

export async function acceptInvite(token: string) {
  const invite = await getInviteByToken(token)
  if (!invite) throw new Error('Invite is invalid or expired.')
  // The user will have just registered — find them and set their role
  const [existingUser] = await db.select().from(user).where(eq(user.email, invite.email)).limit(1)
  if (!existingUser) throw new Error('Please register with your invited email address first.')
  await db.update(user).set({ role: invite.role, updatedAt: new Date() }).where(eq(user.id, existingUser.id))
  await db.update(adminInvites).set({ acceptedAt: new Date() }).where(eq(adminInvites.id, invite.id))
  revalidatePath('/admin/team')
}

// ─── Team Members with Last Login ─────────────────────────────────���───────

export async function getTeamMembersWithLastLogin() {
  await requireRole(['super_admin'])
  const members = await db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt })
    .from(user)
    .where(ne(user.role, 'customer'))
    .orderBy(desc(user.createdAt))

  // For each member, get their most recent login
  const memberIds = members.map(m => m.id)
  if (memberIds.length === 0) return members.map(m => ({ ...m, lastLogin: null as Date | null }))

  const recentLogins = await db
    .select({ userId: adminLoginHistory.userId, loginAt: adminLoginHistory.loginAt })
    .from(adminLoginHistory)
    .where(sql`${adminLoginHistory.userId} IN ${memberIds}`)
    .orderBy(desc(adminLoginHistory.loginAt))

  const lastLoginMap = new Map<string, Date>()
  for (const l of recentLogins) {
    if (!lastLoginMap.has(l.userId)) lastLoginMap.set(l.userId, l.loginAt)
  }

  return members.map(m => ({ ...m, lastLogin: lastLoginMap.get(m.id) ?? null }))
}

export async function getAdminLoginHistory(userId: string) {
  await requireRole(['super_admin'])
  return db
    .select()
    .from(adminLoginHistory)
    .where(eq(adminLoginHistory.userId, userId))
    .orderBy(desc(adminLoginHistory.loginAt))
    .limit(50)
}

// ─── User Trade History (super_admin only) ─────────────────────────────────

export async function getUserTradesWithPayments(targetUserId: string) {
  await requireRole(['super_admin'])
  const rows = await db
    .select({
      // order
      id: orders.id,
      orderNumber: orders.orderNumber,
      type: orders.type,
      status: orders.status,
      assetAmount: orders.assetAmount,
      fiatAmount: orders.fiatAmount,
      rate: orders.rate,
      currency: orders.currency,
      network: orders.network,
      networkFee: orders.networkFee,
      transactionId: orders.transactionId,
      paymentProofUrl: orders.paymentProofUrl,
      completedAt: orders.completedAt,
      createdAt: orders.createdAt,
      // asset
      assetSymbol: assets.symbol,
      assetName: assets.name,
      // crypto wallet address used on this order
      walletAddress: orders.walletAddress,
      // user payment method (bank/momo) snapshot at time of order
      paymentMethodId: userPaymentMethods.id,
      paymentMethodType: userPaymentMethods.type,
      paymentAccountName: userPaymentMethods.accountName,
      paymentAccountNumber: userPaymentMethods.accountNumber,
      paymentProvider: userPaymentMethods.provider,
    })
    .from(orders)
    .leftJoin(assets, eq(orders.assetId, assets.id))
    .leftJoin(userPaymentMethods, eq(orders.userPaymentMethodId, userPaymentMethods.id))
    .where(eq(orders.userId, targetUserId))
    .orderBy(desc(orders.createdAt))

  return rows
}

export async function downloadUserTradesCsv(targetUserId: string, targetUserName: string, targetUserEmail: string) {
  const adminUser = await requireRole(['super_admin'])
  const hdrs = await headers()
  const ip = hdrs.get('x-forwarded-for') ?? hdrs.get('x-real-ip') ?? 'unknown'
  const ua = hdrs.get('user-agent') ?? 'unknown'

  const rows = await getUserTradesWithPayments(targetUserId)

  // Log the download
  await db.insert(csvDownloadLogs).values({
    id: randomUUID(),
    downloadedBy: adminUser.id,
    downloadedByName: (adminUser as { name?: string }).name ?? 'Admin',
    downloadedByEmail: (adminUser as { email?: string }).email ?? '',
    role: adminUser.role,
    ipAddress: ip,
    userAgent: ua,
    rowCount: rows.length.toString(),
    filters: JSON.stringify({ userId: targetUserId, userName: targetUserName, userEmail: targetUserEmail }),
    downloadedAt: new Date(),
  })

  const escape = (v: string | null | undefined) => {
    if (v == null) return ''
    const s = String(v)
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s
  }

  const csvHeaders = [
    'Order Number', 'Type', 'Status', 'Asset', 'Asset Amount',
    'GHS Amount', 'Rate', 'Network', 'Network Fee (USDT)',
    'Crypto Wallet Address', 'Payment Method', 'Account Name',
    'Account Number / Mobile', 'Provider', 'Transaction ID',
    'Completed At', 'Created At',
  ]

  const csvLines = [
    csvHeaders.join(','),
    ...rows.map(r => [
      escape(r.orderNumber),
      escape(r.type),
      escape(r.status),
      escape(r.assetSymbol),
      escape(r.assetAmount),
      escape(r.fiatAmount),
      escape(r.rate),
      escape(r.network),
      escape(r.networkFee),
      escape(r.walletAddress),
      escape(r.paymentMethodType),
      escape(r.paymentAccountName),
      escape(r.paymentAccountNumber),
      escape(r.paymentProvider),
      escape(r.transactionId),
      escape(r.completedAt?.toISOString()),
      escape(r.createdAt.toISOString()),
    ].join(',')),
  ]

  return {
    csv: csvLines.join('\n'),
    rowCount: rows.length,
    filename: `trades_${targetUserName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`,
  }
}

/**
 * Fetch all support tickets linked to a given order.
 * Used by the payment admin on the order detail page so they can see if the
 * user has raised a support ticket about this order without leaving the page.
 */
export async function getTicketsForOrder(orderId: string) {
  await requireRole(['support', 'admin', 'super_admin', 'payments_admin', 'reconciliation_admin'])

  return db
    .select({
      id: supportTickets.id,
      subject: supportTickets.subject,
      status: supportTickets.status,
      priority: supportTickets.priority,
      claimedByName: supportTickets.claimedByName,
      claimExpiresAt: supportTickets.claimExpiresAt,
      createdAt: supportTickets.createdAt,
      updatedAt: supportTickets.updatedAt,
    })
    .from(supportTickets)
    .where(eq(supportTickets.orderId, orderId))
    .orderBy(desc(supportTickets.updatedAt))
}
