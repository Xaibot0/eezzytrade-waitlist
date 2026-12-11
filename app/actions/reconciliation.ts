'use server'

import { db } from '@/lib/db'
import { companyBalances, companyBalanceHistory, orders, assets, csvDownloadLogs } from '@/lib/db/schema'
import type { UserRole } from '@/lib/db/schema'
import { eq, desc, and, gte, lte } from 'drizzle-orm'
import { requireRole } from '@/lib/utils-auth'
import { revalidatePath } from 'next/cache'
import { randomUUID } from 'crypto'
import { headers } from 'next/headers'

const RECON_ROLES = ['reconciliation_admin', 'admin', 'super_admin', 'payments_admin'] as const

// ─── Stats ──────────────────────────────────────────────────────────────────

export async function getReconciliationStats() {
  await requireRole([...RECON_ROLES] as UserRole[])
  const allOrders = await db
    .select({ status: orders.status, type: orders.type, fiatAmount: orders.fiatAmount, assetSymbol: assets.symbol })
    .from(orders)
    .leftJoin(assets, eq(orders.assetId, assets.id))

  const byStatus = {
    completed: allOrders.filter(o => o.status === 'completed').length,
    cancelled: allOrders.filter(o => o.status === 'cancelled').length,
    pending: allOrders.filter(o => o.status === 'pending').length,
    processing: allOrders.filter(o => o.status === 'processing').length,
    awaiting_confirmation: allOrders.filter(o => o.status === 'awaiting_confirmation').length,
  }

  const completedOrders = allOrders.filter(o => o.status === 'completed')
  const ghsVolume = completedOrders.reduce((sum, o) => sum + parseFloat(o.fiatAmount ?? '0'), 0)

  const assetVolume: Record<string, number> = {}
  for (const o of completedOrders) {
    const key = o.assetSymbol ?? 'Unknown'
    assetVolume[key] = (assetVolume[key] ?? 0) + 1
  }

  return { byStatus, ghsVolume, assetVolume, totalOrders: allOrders.length }
}

// ─── Balances ────────────────────────────────────────────────────────────────

export async function getCompanyBalances() {
  await requireRole([...RECON_ROLES] as UserRole[])
  return db.select().from(companyBalances).orderBy(companyBalances.type, companyBalances.assetSymbol)
}

export async function getBalanceHistory(balanceId: string, limit = 20) {
  await requireRole([...RECON_ROLES] as UserRole[])
  return db
    .select()
    .from(companyBalanceHistory)
    .where(eq(companyBalanceHistory.balanceId, balanceId))
    .orderBy(desc(companyBalanceHistory.createdAt))
    .limit(limit)
}

export async function upsertCompanyBalance({
  type,
  assetId,
  assetSymbol,
  newAmount,
  walletAddress,
  mobileNumber,
  topUpRef,
  notes,
}: {
  type: 'ghs_bank' | 'crypto_wallet' | 'mobile_money'
  assetId?: string
  assetSymbol?: string
  newAmount: string
  walletAddress?: string
  mobileNumber?: string
  topUpRef?: string
  notes?: string
}) {
  const adminUser = await requireRole([...RECON_ROLES] as UserRole[])
  const adminName = (adminUser as { name?: string }).name ?? 'Admin'

  const whereClause =
    type === 'crypto_wallet'
      ? and(eq(companyBalances.type, 'crypto_wallet'), eq(companyBalances.assetId, assetId!))
      : type === 'mobile_money'
        ? and(eq(companyBalances.type, 'mobile_money'), eq(companyBalances.mobileNumber, mobileNumber!))
        : eq(companyBalances.type, 'ghs_bank')

  const [existing] = await db.select().from(companyBalances).where(whereClause).limit(1)

  if (existing) {
    await db.insert(companyBalanceHistory).values({
      id: randomUUID(),
      balanceId: existing.id,
      previousAmount: existing.balanceAmount,
      newAmount,
      changedBy: adminUser.id,
      changedByName: adminName,
      changeReason: 'manual_update',
      notes: topUpRef ? `Ref: ${topUpRef}${notes ? ` — ${notes}` : ''}` : (notes ?? null),
      createdAt: new Date(),
    })
    await db.update(companyBalances).set({
      balanceAmount: newAmount,
      walletAddress: walletAddress !== undefined ? walletAddress : existing.walletAddress,
      mobileNumber: mobileNumber !== undefined ? mobileNumber : existing.mobileNumber,
      topUpRef: topUpRef !== undefined ? topUpRef : existing.topUpRef,
      notes: notes ?? existing.notes,
      lastUpdatedBy: adminUser.id,
      lastUpdatedAt: new Date(),
    }).where(eq(companyBalances.id, existing.id))
  } else {
    const id = randomUUID()
    await db.insert(companyBalances).values({
      id,
      type,
      assetId: assetId ?? null,
      assetSymbol: assetSymbol ?? null,
      balanceAmount: newAmount,
      walletAddress: walletAddress ?? null,
      mobileNumber: mobileNumber ?? null,
      topUpRef: topUpRef ?? null,
      notes: notes ?? null,
      lastUpdatedBy: adminUser.id,
      lastUpdatedAt: new Date(),
    })
    await db.insert(companyBalanceHistory).values({
      id: randomUUID(),
      balanceId: id,
      previousAmount: '0',
      newAmount,
      changedBy: adminUser.id,
      changedByName: adminName,
      changeReason: 'manual_update',
      notes: topUpRef ? `Initial balance — Ref: ${topUpRef}` : 'Initial balance set',
      createdAt: new Date(),
    })
  }

  revalidatePath('/admin/reconciliation')
}

// ─── Auto-update from completed order ────────────────────────────────────────

export async function autoUpdateBalanceOnOrder(orderId: string) {
  const [order] = await db
    .select({ id: orders.id, type: orders.type, assetId: orders.assetId, assetAmount: orders.assetAmount, fiatAmount: orders.fiatAmount, status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1)

  if (!order || order.status !== 'completed') return

  const [asset] = await db.select().from(assets).where(eq(assets.id, order.assetId)).limit(1)
  const assetSymbol = asset?.symbol ?? 'UNKNOWN'

  const ghsDelta = order.type === 'buy' ? parseFloat(order.fiatAmount) : -parseFloat(order.fiatAmount)
  const cryptoDelta = order.type === 'buy' ? -parseFloat(order.assetAmount) : parseFloat(order.assetAmount)

  const SYSTEM_USER = 'system'
  const SYSTEM_NAME = 'Auto (order)'

  // GHS bank balance
  const [ghsBalance] = await db.select().from(companyBalances)
    .where(eq(companyBalances.type, 'ghs_bank')).limit(1)

  if (ghsBalance) {
    const prev = parseFloat(ghsBalance.balanceAmount)
    const next = (prev + ghsDelta).toFixed(2)
    await db.update(companyBalances).set({
      balanceAmount: next,
      lastUpdatedBy: SYSTEM_USER,
      lastUpdatedAt: new Date(),
    }).where(eq(companyBalances.id, ghsBalance.id))
    await db.insert(companyBalanceHistory).values({
      id: randomUUID(),
      balanceId: ghsBalance.id,
      previousAmount: prev.toFixed(2),
      newAmount: next,
      changedBy: SYSTEM_USER,
      changedByName: SYSTEM_NAME,
      changeReason: 'auto_order',
      orderId: order.id,
      notes: `${order.type === 'buy' ? 'Buy' : 'Sell'} order completed — GHS ${order.type === 'buy' ? '+' : '-'}${Math.abs(ghsDelta).toFixed(2)}`,
      createdAt: new Date(),
    })
  }

  // Crypto wallet balance
  const [cryptoBalance] = await db.select().from(companyBalances)
    .where(and(eq(companyBalances.type, 'crypto_wallet'), eq(companyBalances.assetId, order.assetId)))
    .limit(1)

  if (cryptoBalance) {
    const prev = parseFloat(cryptoBalance.balanceAmount)
    const next = (prev + cryptoDelta).toFixed(8)
    await db.update(companyBalances).set({
      balanceAmount: next,
      lastUpdatedBy: SYSTEM_USER,
      lastUpdatedAt: new Date(),
    }).where(eq(companyBalances.id, cryptoBalance.id))
    await db.insert(companyBalanceHistory).values({
      id: randomUUID(),
      balanceId: cryptoBalance.id,
      previousAmount: prev.toFixed(8),
      newAmount: next,
      changedBy: SYSTEM_USER,
      changedByName: SYSTEM_NAME,
      changeReason: 'auto_order',
      orderId: order.id,
      notes: `${order.type === 'buy' ? 'Buy' : 'Sell'} order completed — ${assetSymbol} ${order.type === 'buy' ? '-' : '+'}${Math.abs(cryptoDelta).toFixed(8)}`,
      createdAt: new Date(),
    })
  }

  revalidatePath('/admin/reconciliation')
}

// ─── CSV Export ───────────────────────────────────────────────────────────────

export async function downloadTradesCsv(filters?: {
  status?: string
  type?: string
  from?: string
  to?: string
}) {
  const adminUser = await requireRole([...RECON_ROLES] as UserRole[])
  const hdrs = await headers()
  const ip = hdrs.get('x-forwarded-for') ?? hdrs.get('x-real-ip') ?? 'unknown'
  const ua = hdrs.get('user-agent') ?? 'unknown'

  let query = db
    .select({
      orderNumber: orders.orderNumber,
      type: orders.type,
      status: orders.status,
      assetSymbol: assets.symbol,
      assetAmount: orders.assetAmount,
      fiatAmount: orders.fiatAmount,
      rate: orders.rate,
      networkFee: orders.networkFee,
      walletAddress: orders.walletAddress,
      network: orders.network,
      currency: orders.currency,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
    })
    .from(orders)
    .leftJoin(assets, eq(orders.assetId, assets.id))
    .$dynamic()

  const conditions = []
  if (filters?.status) conditions.push(eq(orders.status, filters.status))
  if (filters?.type) conditions.push(eq(orders.type, filters.type))
  if (filters?.from) conditions.push(gte(orders.createdAt, new Date(filters.from)))
  if (filters?.to) conditions.push(lte(orders.createdAt, new Date(filters.to)))
  if (conditions.length) query = query.where(and(...conditions))

  const rows = await query.orderBy(desc(orders.createdAt))

  // Write audit log
  await db.insert(csvDownloadLogs).values({
    id: randomUUID(),
    downloadedBy: adminUser.id,
    downloadedByName: (adminUser as { name?: string }).name ?? 'Admin',
    downloadedByEmail: (adminUser as { email?: string }).email ?? '',
    role: adminUser.role,
    ipAddress: ip,
    userAgent: ua,
    rowCount: rows.length.toString(),
    filters: filters ? JSON.stringify(filters) : null,
    downloadedAt: new Date(),
  })

  const escape = (v: string | null | undefined) => {
    if (v == null) return ''
    const s = String(v)
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s
  }

  const csvHeaders = [
    'Order Number', 'Type', 'Status', 'Asset', 'Asset Amount',
    'GHS Amount', 'Rate', 'Network Fee (USDT)', 'Wallet Address',
    'Network', 'Currency', 'Created At', 'Updated At',
  ]

  const csvLines = [
    csvHeaders.join(','),
    ...rows.map(r => [
      escape(r.orderNumber), escape(r.type), escape(r.status),
      escape(r.assetSymbol), escape(r.assetAmount), escape(r.fiatAmount),
      escape(r.rate), escape(r.networkFee), escape(r.walletAddress),
      escape(r.network), escape(r.currency),
      escape(r.createdAt?.toISOString()), escape(r.updatedAt?.toISOString()),
    ].join(',')),
  ]

  return {
    csv: csvLines.join('\n'),
    rowCount: rows.length,
    filename: `trades_export_${new Date().toISOString().slice(0, 10)}.csv`,
  }
}

// ─── CSV Audit Log (super_admin only) ────────────────────────────────────────

export async function getCsvDownloadLogs(limit = 50) {
  await requireRole(['super_admin'] as UserRole[])
  return db
    .select()
    .from(csvDownloadLogs)
    .orderBy(desc(csvDownloadLogs.downloadedAt))
    .limit(limit)
}
