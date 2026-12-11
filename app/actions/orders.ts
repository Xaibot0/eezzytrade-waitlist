'use server'

import { db } from '@/lib/db'
import { orders, assets, rates, adminPaymentAccounts, adminDepositWallets, userPaymentMethods, chatMessages, notifications, user } from '@/lib/db/schema'
import { eq, and, desc, count, sql, inArray } from 'drizzle-orm'
import { getUserId } from '@/lib/utils-auth'
import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache'
import { getLivePricesUsdt, computeGhsRates } from '@/lib/binance'
import { randomUUID } from 'crypto'
import { rateLimit } from '@/lib/rate-limit'
import { sendOrderPlacedEmail, sendProofSubmittedAdminAlert } from '@/lib/email'
import { getAdminAlertRecipients, TRADE_ALERT_ROLES } from '@/lib/admin-recipients'
import { getAdminPaymentAccountById, getAssetById } from '@/app/actions/admin'

function generateOrderNumber() {
  const ts = Date.now().toString(36).toUpperCase()
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `ET-${ts}-${rand}`
}

// Fetches USDT base rates from DB — cached 5 min, busted when admin updates rates
const _getUsdtBaseRates = unstable_cache(
  async () => {
    const rows = await db
      .select({ buyRate: rates.buyRate, sellRate: rates.sellRate })
      .from(assets)
      .innerJoin(rates, and(eq(rates.assetId, assets.id), eq(rates.isActive, true)))
      .where(and(eq(assets.symbol, 'USDT'), eq(assets.isActive, true)))
      .limit(1)
    return rows[0] ? { buy: Number(rows[0].buyRate), sell: Number(rows[0].sellRate) } : null
  },
  ['usdt-base-rates'],
  { revalidate: 300, tags: ['assets-rates'] },
)

// Fetches active assets metadata from DB — cached 5 min
const _getActiveAssetsMeta = unstable_cache(
  async () =>
    db
      .select({
        id: assets.id,
        symbol: assets.symbol,
        name: assets.name,
        network: assets.network,
        icon: assets.icon,
        networkFee: assets.networkFee,
        rateId: rates.id,
      })
      .from(assets)
      .leftJoin(rates, and(eq(rates.assetId, assets.id), eq(rates.isActive, true)))
      .where(eq(assets.isActive, true)),
  ['active-assets-meta'],
  { revalidate: 300, tags: ['assets-rates'] },
)

/**
 * Returns all active assets with LIVE GHS rates derived from:
 *   - USDT/GHS base rate (from DB, cached 5 min — admin-set)
 *   - Live Binance prices in USDT (from Redis, max 10s old)
 *
 * No scheduler needed — Redis acts as a shared price buffer across all
 * serverless instances. Binance is called at most 6×/min regardless of traffic.
 */
export async function getAssetsWithRates() {
  const [assetsMeta, baseRates] = await Promise.all([
    _getActiveAssetsMeta(),
    _getUsdtBaseRates(),
  ])

  if (!baseRates) return assetsMeta.map(a => ({
    ...a, buyRate: null, sellRate: null, currency: 'GHS',
  }))

  const symbols = assetsMeta.map(a => a.symbol)
  const livePrices = await getLivePricesUsdt(symbols)

  return assetsMeta.map(a => {
    const priceUsdt = livePrices[a.symbol.toUpperCase()] ?? null
    if (priceUsdt === null) return { ...a, buyRate: null, sellRate: null, currency: 'GHS' }
    const { buyRate, sellRate } = computeGhsRates(a.symbol, priceUsdt, baseRates.buy, baseRates.sell)
    return {
      ...a,
      buyRate: buyRate.toFixed(8),
      sellRate: sellRate.toFixed(8),
      currency: 'GHS',
      priceUsdt, // raw market price — used for tooltip
    }
  })
}

const _getActiveAdminPaymentAccounts = unstable_cache(
  async () =>
    db
      .select()
      .from(adminPaymentAccounts)
      .where(eq(adminPaymentAccounts.isActive, true)),
  ['payment-accounts'],
  { revalidate: 300, tags: ['payment-accounts'] }, // 5-min
)

export async function getActiveAdminPaymentAccounts() {
  return _getActiveAdminPaymentAccounts()
}

export async function getUserPaymentMethods() {
  const userId = await getUserId()
  return db
    .select()
    .from(userPaymentMethods)
    .where(eq(userPaymentMethods.userId, userId))
    .orderBy(desc(userPaymentMethods.createdAt))
}

async function assertKycApproved(userId: string) {
  const [u] = await db.select({ kycStatus: user.kycStatus }).from(user).where(eq(user.id, userId)).limit(1)
  if (!u || u.kycStatus !== 'approved') {
    throw new Error('KYC_REQUIRED')
  }
}

export async function createBuyOrder(data: {
  assetId: string
  assetAmount: string
  fiatAmount: string
  rate: string
  adminPaymentAccountId: string
  walletAddress: string
  network: string
  networkFee?: string
  networkFeeAgreed?: boolean
}) {
  const userId = await getUserId()
  await assertKycApproved(userId)

  // Max 5 pending/draft buy orders at a time
  const [{ count: pendingBuyCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(orders)
    .where(and(eq(orders.userId, userId), eq(orders.type, 'buy'), sql`status IN ('pending','draft')`))
  if (pendingBuyCount >= 5) {
    throw new Error('You already have 5 pending buy orders. Please wait for them to be processed before placing a new one.')
  }

  // If a non-zero network fee exists, user must agree
  if (data.networkFee && Number(data.networkFee) > 0 && !data.networkFeeAgreed) {
    throw new Error('You must agree to the network fee to proceed.')
  }

  // The payment account must still be an active admin account — guards against
  // a stale/tampered selection referencing a deactivated or unknown account.
  const [validAccount] = await db
    .select({ id: adminPaymentAccounts.id })
    .from(adminPaymentAccounts)
    .where(and(eq(adminPaymentAccounts.id, data.adminPaymentAccountId), eq(adminPaymentAccounts.isActive, true)))
    .limit(1)
  if (!validAccount) {
    throw new Error('The selected payment account is no longer available. Please refresh and try again.')
  }

  // 5 orders per 10 minutes per user
  const rl = await rateLimit(`order:${userId}`, 5, 10 * 60_000)
  if (!rl.success) throw new Error('Too many orders. Please wait a few minutes before trying again.')

  const orderNumber = generateOrderNumber()
  const id = randomUUID()
  await db.insert(orders).values({
    id,
    orderNumber,
    userId,
    assetId: data.assetId,
    type: 'buy',
    assetAmount: data.assetAmount,
    fiatAmount: data.fiatAmount,
    rate: data.rate,
    currency: 'GHS',
    status: 'draft',
    draftExpiresAt: new Date(Date.now() + 30 * 60_000), // auto-cancel after 30 minutes if proof not submitted
    adminPaymentAccountId: data.adminPaymentAccountId,
    walletAddress: data.walletAddress,
    network: data.network,
    networkFee: data.networkFee ?? '0',
    updatedAt: new Date(),
  })

  await db.insert(notifications).values({
    id: randomUUID(),
    userId,
    title: 'Buy order placed',
    message: `Your buy order has been placed. Please complete payment.`,
    type: 'info',
    orderId: id,
  })

  // Fire-and-forget email — fetch user + asset details
  const [userRow] = await db.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, userId)).limit(1)
  const [assetRow] = await db.select({ symbol: assets.symbol }).from(assets).where(eq(assets.id, data.assetId)).limit(1)
  if (userRow && assetRow) {
    sendOrderPlacedEmail({
      to: userRow.email,
      userName: userRow.name ?? userRow.email,
      orderNumber,
      orderId: id,
      type: 'buy',
      assetAmount: data.assetAmount,
      assetSymbol: assetRow.symbol,
      fiatAmount: data.fiatAmount,
      rate: data.rate,
    }).catch(() => {})
  }

  revalidatePath('/dashboard/orders')
  return { orderId: id }
}

export async function createSellOrder(data: {
  assetId: string
  assetAmount: string
  fiatAmount: string
  rate: string
  walletAddress: string
  network: string
  userPaymentMethodId: string
}) {
  const userId = await getUserId()
  await assertKycApproved(userId)

  // Admin must have an active deposit wallet configured for this asset —
  // otherwise there's nowhere for the user's crypto to be received.
  const [depositWallet] = await db
    .select({ id: adminDepositWallets.id })
    .from(adminDepositWallets)
    .where(and(eq(adminDepositWallets.assetId, data.assetId), eq(adminDepositWallets.isActive, true)))
    .limit(1)
  if (!depositWallet) {
    throw new Error('This asset is not currently available for selling. Please choose a different asset.')
  }

  // Max 5 pending/draft sell orders at a time
  const [{ count: pendingSellCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(orders)
    .where(and(eq(orders.userId, userId), eq(orders.type, 'sell'), sql`status IN ('pending','draft')`))
  if (pendingSellCount >= 5) {
    throw new Error('You already have 5 pending sell orders. Please wait for them to be processed before placing a new one.')
  }

  // 5 orders per 10 minutes per user
  const rl = await rateLimit(`order:${userId}`, 5, 10 * 60_000)
  if (!rl.success) throw new Error('Too many orders. Please wait a few minutes before trying again.')

  const orderNumber = generateOrderNumber()
  const id = randomUUID()
  await db.insert(orders).values({
    id,
    orderNumber,
    userId,
    assetId: data.assetId,
    type: 'sell',
    assetAmount: data.assetAmount,
    fiatAmount: data.fiatAmount,
    rate: data.rate,
    currency: 'GHS',
    status: 'draft',
    draftExpiresAt: new Date(Date.now() + 30 * 60_000), // auto-cancel after 30 minutes if proof not submitted
    walletAddress: data.walletAddress,
    network: data.network,
    userPaymentMethodId: data.userPaymentMethodId,
    updatedAt: new Date(),
  })

  await db.insert(notifications).values({
    id: randomUUID(),
    userId,
    title: 'Sell order placed',
    message: `Your sell order has been placed. Please send crypto to the provided address.`,
    type: 'info',
    orderId: id,
  })

  // Fire-and-forget email
  const [userRow] = await db.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, userId)).limit(1)
  const [assetRow] = await db.select({ symbol: assets.symbol }).from(assets).where(eq(assets.id, data.assetId)).limit(1)
  if (userRow && assetRow) {
    sendOrderPlacedEmail({
      to: userRow.email,
      userName: userRow.name ?? userRow.email,
      orderNumber,
      orderId: id,
      type: 'sell',
      assetAmount: data.assetAmount,
      assetSymbol: assetRow.symbol,
      fiatAmount: data.fiatAmount,
      rate: data.rate,
    }).catch(() => {})
  }

  revalidatePath('/dashboard/orders')
  return { orderId: id }
}

export async function uploadPaymentProof(orderId: string, proofUrl: string, transactionId: string) {
  const userId = await getUserId()

  // Fetch order + user details for the email
  const [orderRow] = await db
    .select({
      orderNumber: orders.orderNumber,
      type: orders.type,
      assetAmount: orders.assetAmount,
      fiatAmount: orders.fiatAmount,
      rate: orders.rate,
      network: orders.network,
      walletAddress: orders.walletAddress,
      assetSymbol: assets.symbol,
    })
    .from(orders)
    .leftJoin(assets, eq(assets.id, orders.assetId))
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1)

  await db
    .update(orders)
    .set({
      paymentProofUrl: proofUrl,
      transactionId,
      status: 'awaiting_confirmation', // draft → awaiting_confirmation (visible to admin)
      draftExpiresAt: null,
      updatedAt: new Date(),
    })
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))

  revalidatePath(`/dashboard/orders/${orderId}`)
  revalidatePath('/dashboard/orders')

  // Notify payments_admin, admin, super_admin — fire and forget
  if (orderRow) {
    const [currentUser, recipients] = await Promise.all([
      db.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, userId)).limit(1),
      getAdminAlertRecipients(TRADE_ALERT_ROLES),
    ])
    const submitter = currentUser[0]

    sendProofSubmittedAdminAlert({
      recipients,
      userName: submitter?.name ?? 'Unknown user',
      userEmail: submitter?.email ?? '',
      orderNumber: orderRow.orderNumber,
      orderId,
      transactionId,
      type: orderRow.type,
      assetAmount: orderRow.assetAmount,
      assetSymbol: orderRow.assetSymbol ?? undefined,
      fiatAmount: orderRow.fiatAmount,
      rate: orderRow.rate,
      network: orderRow.network,
      walletAddress: orderRow.walletAddress,
    }).catch(err => console.error('[email] new trade alert failed:', err))
  }
}

export async function getUserOrders() {
  const userId = await getUserId()
  return db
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
      userPaymentMethodId: orders.userPaymentMethodId,
      paymentProofUrl: orders.paymentProofUrl,
      transactionId: orders.transactionId,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
      // adminNote, adminPaymentAccountId, claimedBy*, completedBy*, assignedTo
      // intentionally excluded — internal staff fields must never reach the client
    })
    .from(orders)
    .leftJoin(assets, eq(orders.assetId, assets.id))
    .where(and(eq(orders.userId, userId), sql`status != 'draft'`))
    .orderBy(desc(orders.createdAt))
}

export async function getOrder(orderId: string) {
  const userId = await getUserId()
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1)
  return order ?? null
}

// Cancel a single draft order owned by the current user (called on abandon / beforeunload)
export async function cancelDraftOrder(orderId: string) {
  const userId = await getUserId()
  await db
    .update(orders)
    .set({ status: 'cancelled', draftExpiresAt: null, updatedAt: new Date() })
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId), sql`status = 'draft'`))
  revalidatePath('/dashboard/orders')
}


export async function getOrderDetail(orderId: string) {
  // Use getSession directly (never redirect) so this is safe to call from client components
  const { getSession } = await import('@/lib/utils-auth')
  const session = await getSession().catch(() => null)
  const userId = session?.user?.id
  if (!userId) return null

  // Fetch order scoped to this user — explicit field list, no internal fields exposed
  const [order] = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      userId: orders.userId,
      assetId: orders.assetId,
      type: orders.type,
      assetAmount: orders.assetAmount,
      fiatAmount: orders.fiatAmount,
      rate: orders.rate,
      currency: orders.currency,
      status: orders.status,
      walletAddress: orders.walletAddress,
      network: orders.network,
      adminPaymentAccountId: orders.adminPaymentAccountId, // needed to fetch payment instructions
      userPaymentMethodId: orders.userPaymentMethodId,
      paymentProofUrl: orders.paymentProofUrl,
      transactionId: orders.transactionId,
      networkFee: orders.networkFee,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
      completedAt: orders.completedAt,
      // adminNote, claimedBy, claimedByName, claimedAt, claimExpiresAt,
      // completedBy, completedByName, completedByEmail, assignedTo intentionally excluded
    })
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1)
  if (!order) return null

  // Fetch all related data in parallel — direct DB queries, no redirect risk
  const [adminAccount, userMethod, messages, assetRow] = await Promise.all([
    order.adminPaymentAccountId
      ? db.select({
          id: adminPaymentAccounts.id,
          type: adminPaymentAccounts.type,
          accountName: adminPaymentAccounts.accountName,
          accountNumber: adminPaymentAccounts.accountNumber,
          provider: adminPaymentAccounts.provider,
          currency: adminPaymentAccounts.currency,
        }).from(adminPaymentAccounts).where(eq(adminPaymentAccounts.id, order.adminPaymentAccountId)).limit(1).then(r => r[0] ?? null)
      : Promise.resolve(null),
    order.userPaymentMethodId
      ? db.select().from(userPaymentMethods).where(and(eq(userPaymentMethods.id, order.userPaymentMethodId), eq(userPaymentMethods.userId, userId))).limit(1).then(r => r[0] ?? null)
      : Promise.resolve(null),
    db.select().from(chatMessages).where(eq(chatMessages.orderId, orderId)).orderBy(chatMessages.createdAt),
    db.select().from(assets).where(eq(assets.id, order.assetId)).limit(1).then(r => r[0] ?? null),
  ])

  // Strip the internal FK from the order before returning to the client
  const { adminPaymentAccountId: _stripped, ...safeOrder } = order

  return {
    order: safeOrder,
    adminAccount,
    userMethod,
    messages,
    assetSymbol: assetRow?.symbol ?? order.assetId,
    assetName: assetRow?.name ?? '',
  }
}

export async function addPaymentMethod(data: {
  type: 'bank' | 'momo'
  accountName: string
  accountNumber: string
  provider: string
  isDefault: boolean
}) {
  const userId = await getUserId()

  if (data.isDefault) {
    await db
      .update(userPaymentMethods)
      .set({ isDefault: false, updatedAt: new Date() })
      .where(eq(userPaymentMethods.userId, userId))
  }

  await db.insert(userPaymentMethods).values({
    id: randomUUID(),
    userId,
    ...data,
    updatedAt: new Date(),
  })
  revalidatePath('/dashboard/profile')
}

export async function deletePaymentMethod(id: string) {
  const userId = await getUserId()
  await db
    .delete(userPaymentMethods)
    .where(and(eq(userPaymentMethods.id, id), eq(userPaymentMethods.userId, userId)))
  revalidatePath('/dashboard/profile')
}

export async function getUserPaymentMethodById(id: string) {
  const userId = await getUserId()
  const [row] = await db
    .select()
    .from(userPaymentMethods)
    .where(and(eq(userPaymentMethods.id, id), eq(userPaymentMethods.userId, userId)))
    .limit(1)
  return row ?? null
}

export async function getOrderChatMessages(orderId: string) {
  const userId = await getUserId()
  // Verify the order belongs to this user before returning messages
  const [order] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1)
  if (!order) return []
  return db.select().from(chatMessages).where(eq(chatMessages.orderId, orderId)).orderBy(chatMessages.createdAt)
}

export async function getDashboardData() {
  const userId = await getUserId()
  const [recentOrders, orderCounts, liveRates] = await Promise.all([
    db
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
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
      })
      .from(orders)
      .leftJoin(assets, eq(orders.assetId, assets.id))
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt))
      .limit(5),
    db
      .select({ status: orders.status, count: count() })
      .from(orders)
      .where(eq(orders.userId, userId))
      .groupBy(orders.status),
    getAssetsWithRates(),
  ])

  const stats = {
    total: orderCounts.reduce((a, b) => a + Number(b.count), 0),
    completed: orderCounts.find(o => o.status === 'completed')?.count ?? 0,
    pending: orderCounts.find(o => o.status === 'pending')?.count ?? 0,
    processing: orderCounts.find(o => o.status === 'processing')?.count ?? 0,
  }

  return { recentOrders, stats, liveRates }
}
