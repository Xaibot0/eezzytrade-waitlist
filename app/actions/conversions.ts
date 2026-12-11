'use server'

import { db } from '@/lib/db'
import {
  conversionAssetConfigs, conversions, conversionGlobals,
  assets, rates, adminDepositWallets, user, notifications,
} from '@/lib/db/schema'
import { sendConversionSubmittedAdminAlert, sendConversionStatusEmail } from '@/lib/email'
import { getAdminAlertRecipients, TRADE_ALERT_ROLES } from '@/lib/admin-recipients'
import { eq, and, desc } from 'drizzle-orm'
import { getUserId, requireRole } from '@/lib/utils-auth'
import { revalidatePath } from 'next/cache'
import { randomUUID } from 'crypto'
import { rateLimit } from '@/lib/rate-limit'
import { getLivePricesUsdt } from '@/lib/binance'
import { computeConversion } from '@/lib/conversion-math'

// ─── Helpers ───────────────────────────────────────────────────────────────

function generateConversionNumber() {
  const ts = Date.now().toString(36).toUpperCase()
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `CV-${ts}-${rand}`
}

async function assertKycApproved(userId: string) {
  const [u] = await db.select({ kycStatus: user.kycStatus }).from(user).where(eq(user.id, userId)).limit(1)
  if (!u || u.kycStatus !== 'approved') throw new Error('KYC_REQUIRED')
}

/**
 * Fetch the internal GHS rates for a set of asset symbols + the USDT base rate.
 * Returns a map of symbol → { ghsBuyRate, ghsSellRate }.
 *
 * For each non-USDT asset we derive its USDT price from our internal GHS rates:
 *   usdtPriceOfAsset = asset.ghsSellRate / usdt.ghsBuyRate   (user selling asset)
 *   usdtPriceOfAsset = asset.ghsBuyRate  / usdt.ghsSellRate  (user buying asset)
 *
 * If an asset has no internal rate stored we fall back to CoinGecko × USDT base.
 */
async function getInternalRates(symbols: string[]) {
  const activeAssets = await db
    .select({
      symbol: assets.symbol,
      assetId: assets.id,
      buyRate: rates.buyRate,
      sellRate: rates.sellRate,
    })
    .from(assets)
    .leftJoin(rates, and(eq(rates.assetId, assets.id), eq(rates.isActive, true)))
    .where(eq(assets.isActive, true))

  const map = new Map(activeAssets.map(a => [
    a.symbol.toUpperCase(),
    { ghsBuy: Number(a.buyRate ?? 0), ghsSell: Number(a.sellRate ?? 0) },
  ]))

  const usdt = map.get('USDT')
  if (!usdt || usdt.ghsBuy === 0) throw new Error('USDT base rate is not configured.')

  // For any symbol missing an internal rate, fall back to CoinGecko × internal USDT rate
  const missing = symbols.filter(s => {
    const r = map.get(s.toUpperCase())
    return !r || r.ghsBuy === 0
  })
  if (missing.length > 0) {
    const livePrices = await getLivePricesUsdt(missing)
    for (const sym of missing) {
      const p = livePrices[sym.toUpperCase()]
      if (p) {
        map.set(sym.toUpperCase(), {
          ghsBuy: p * usdt.ghsBuy,   // CoinGecko USDT × internal USDT buy rate
          ghsSell: p * usdt.ghsSell, // CoinGecko USDT × internal USDT sell rate
        })
      }
    }
  }

  return { map, usdt }
}

/**
 * Derive the "USDT-equivalent" prices used in computeConversion from internal GHS rates.
 *
 * fromAsset (user is SELLING):  usdtPrice = ghsSellRate / usdt.ghsBuyRate
 *   → we use the sell rate because the user is giving up fromAsset (we buy it from them)
 * toAsset (user is BUYING):    usdtPrice = ghsBuyRate  / usdt.ghsSellRate
 *   → we use the buy rate because the user receives toAsset (we sell it to them)
 *
 * computeConversion then applies: toAmount = (from × fromUsdtPrice) / (toUsdtPrice × (1 + spread/100))
 * GHS cancels out internally — the user only sees crypto amounts + USDT reference value.
 */
function deriveUsdtPrices(
  fromSymbol: string,
  toSymbol: string,
  rateMap: Map<string, { ghsBuy: number; ghsSell: number }>,
  usdt: { ghsBuy: number; ghsSell: number },
) {
  const from = rateMap.get(fromSymbol.toUpperCase())
  const to   = rateMap.get(toSymbol.toUpperCase())
  if (!from || !to) throw new Error(`Rate not available for ${fromSymbol} or ${toSymbol}.`)

  const fromUsdtPrice = from.ghsSell / usdt.ghsBuy   // selling fromAsset
  const toUsdtPrice   = to.ghsBuy   / usdt.ghsSell   // buying toAsset
  return { fromUsdtPrice, toUsdtPrice }
}

// ─── User — Read ───────────────────────────────────────────────────────────

/** Active quick-convert pairs with live computed rates from internal GHS base. */
export async function getActiveConversionConfigs() {
  const configs = await db.select().from(conversionAssetConfigs)
    .where(eq(conversionAssetConfigs.isActive, true))
    .orderBy(conversionAssetConfigs.fromAssetSymbol)

  if (configs.length === 0) return []

  const symbols = [...new Set(configs.flatMap(c => [c.fromAssetSymbol, c.toAssetSymbol]))]
  const { map, usdt } = await getInternalRates(symbols)

  return configs.map(c => {
    let fromUsdtPrice: number
    let toUsdtPrice: number

    if (c.useFixedRate) {
      // Admin has locked explicit USDT prices for this pair — use them directly
      fromUsdtPrice = Number(c.fromUsdtRate)
      toUsdtPrice   = Number(c.toUsdtRate)
    } else {
      try {
        const derived = deriveUsdtPrices(c.fromAssetSymbol, c.toAssetSymbol, map, usdt)
        fromUsdtPrice = derived.fromUsdtPrice
        toUsdtPrice   = derived.toUsdtPrice
      } catch {
        fromUsdtPrice = 0
        toUsdtPrice   = 0
      }
    }

    const spread = Number(c.spreadPercent)
    const previewRate = fromUsdtPrice > 0 && toUsdtPrice > 0
      ? computeConversion(1, fromUsdtPrice, toUsdtPrice, spread).effectiveRate
      : null

    return {
      ...c,
      liveFromUsdtPrice: fromUsdtPrice,
      liveToUsdtPrice: toUsdtPrice,
      spreadPercent: spread,
      previewRate, // how many toAsset per 1 fromAsset (spread included)
    }
  })
}

/** All active assets for custom conversion, with deposit wallets keyed by asset. */
export async function getAssetsForCustomConversion() {
  const [activeAssets, depositWallets, globals] = await Promise.all([
    db.select().from(assets).where(eq(assets.isActive, true)).orderBy(assets.symbol),
    db.select().from(adminDepositWallets).where(eq(adminDepositWallets.isActive, true)),
    db.select().from(conversionGlobals).where(eq(conversionGlobals.id, 'global')).limit(1),
  ])

  const defaultSpread = Number(globals[0]?.defaultSpreadPercent ?? 1.5)

  return {
    assets: activeAssets.map(a => ({
      ...a,
      depositWallets: depositWallets.filter(w => w.assetId === a.id),
    })),
    defaultSpread,
  }
}

export async function getUserConversions() {
  const userId = await getUserId()
  return db
    .select()
    .from(conversions)
    .where(eq(conversions.userId, userId))
    .orderBy(desc(conversions.createdAt))
}

// ─── User — Write ──────────────────────────────────────────────────────────

/** Submit a quick-convert (pre-configured pair). */
export async function createQuickConversion(data: {
  configId: string
  fromAmount: string
  receiveWalletAddress: string
  receiveWalletNetwork: string
}) {
  const userId = await getUserId()
  await assertKycApproved(userId)

  const rl = await rateLimit(`conversion:${userId}`, 5, 10 * 60_000)
  if (!rl.success) throw new Error('Too many requests. Please wait before submitting.')

  const [config] = await db
    .select()
    .from(conversionAssetConfigs)
    .where(and(eq(conversionAssetConfigs.id, data.configId), eq(conversionAssetConfigs.isActive, true)))
    .limit(1)
  if (!config) throw new Error('Conversion pair not available.')

  const fromAmount = Number(data.fromAmount)
  if (isNaN(fromAmount) || fromAmount <= 0) throw new Error('Invalid amount.')

  let fromUsdtPrice: number
  let toUsdtPrice: number

  if (config.useFixedRate) {
    fromUsdtPrice = Number(config.fromUsdtRate)
    toUsdtPrice   = Number(config.toUsdtRate)
  } else {
    const { map, usdt } = await getInternalRates([config.fromAssetSymbol, config.toAssetSymbol])
    const derived = deriveUsdtPrices(config.fromAssetSymbol, config.toAssetSymbol, map, usdt)
    fromUsdtPrice = derived.fromUsdtPrice
    toUsdtPrice   = derived.toUsdtPrice
  }

  const spread = Number(config.spreadPercent)
  const { toAmount, usdtValue } = computeConversion(fromAmount, fromUsdtPrice, toUsdtPrice, spread)

  const id = randomUUID()
  const conversionNumber = generateConversionNumber()
  await db.insert(conversions).values({
    id,
    conversionNumber,
    userId,
    configId: config.id,
    fromAssetId: config.fromAssetId,
    toAssetId: config.toAssetId,
    fromAssetSymbol: config.fromAssetSymbol,
    toAssetSymbol: config.toAssetSymbol,
    fromAmount: data.fromAmount,
    toAmount: toAmount.toFixed(8),
    fromUsdtRate: fromUsdtPrice.toString(),
    toUsdtRate: toUsdtPrice.toString(),
    spreadPercent: spread.toString(),
    conversionType: 'quick',
    depositWalletAddress: config.depositWalletAddress,
    depositWalletNetwork: config.depositWalletNetwork,
    receiveWalletAddress: data.receiveWalletAddress,
    receiveWalletNetwork: data.receiveWalletNetwork,
    status: 'pending',
    createdAt: new Date(),
    updatedAt: new Date(),
  })

  revalidatePath('/dashboard/convert')
  return { id, conversionNumber, usdtValue }
}

/** Submit a custom conversion (any asset → any asset). */
export async function createCustomConversion(data: {
  fromAssetId: string
  toAssetId: string
  fromAssetSymbol: string
  toAssetSymbol: string
  fromAmount: string
  depositWalletAddress: string
  depositWalletNetwork: string
  receiveWalletAddress: string
  receiveWalletNetwork: string
}) {
  const userId = await getUserId()
  await assertKycApproved(userId)

  const rl = await rateLimit(`conversion:${userId}`, 5, 10 * 60_000)
  if (!rl.success) throw new Error('Too many requests. Please wait before submitting.')

  if (data.fromAssetId === data.toAssetId) throw new Error('Cannot convert an asset to itself.')

  const fromAmount = Number(data.fromAmount)
  if (isNaN(fromAmount) || fromAmount <= 0) throw new Error('Invalid amount.')

  const [{ map, usdt }, globalsRows] = await Promise.all([
    getInternalRates([data.fromAssetSymbol, data.toAssetSymbol]),
    db.select().from(conversionGlobals).where(eq(conversionGlobals.id, 'global')).limit(1),
  ])

  const { fromUsdtPrice, toUsdtPrice } = deriveUsdtPrices(data.fromAssetSymbol, data.toAssetSymbol, map, usdt)
  const spread = Number(globalsRows[0]?.defaultSpreadPercent ?? 1.5)
  const { toAmount, usdtValue } = computeConversion(fromAmount, fromUsdtPrice, toUsdtPrice, spread)

  const id = randomUUID()
  const conversionNumber = generateConversionNumber()
  await db.insert(conversions).values({
    id,
    conversionNumber,
    userId,
    configId: null,
    fromAssetId: data.fromAssetId,
    toAssetId: data.toAssetId,
    fromAssetSymbol: data.fromAssetSymbol,
    toAssetSymbol: data.toAssetSymbol,
    fromAmount: data.fromAmount,
    toAmount: toAmount.toFixed(8),
    fromUsdtRate: fromUsdtPrice.toString(),
    toUsdtRate: toUsdtPrice.toString(),
    spreadPercent: spread.toString(),
    conversionType: 'custom',
    depositWalletAddress: data.depositWalletAddress,
    depositWalletNetwork: data.depositWalletNetwork,
    receiveWalletAddress: data.receiveWalletAddress,
    receiveWalletNetwork: data.receiveWalletNetwork,
    status: 'pending',
    createdAt: new Date(),
    updatedAt: new Date(),
  })

  revalidatePath('/dashboard/convert')
  return { id, conversionNumber, usdtValue }
}

export async function submitConversionProof(data: {
  conversionId: string
  txHash: string
  screenshotUrl?: string
}) {
  const userId = await getUserId()
  if (!data.txHash.trim()) throw new Error('Transaction hash is required.')
  await db
    .update(conversions)
    .set({
      txHash: data.txHash.trim(),
      screenshotUrl: data.screenshotUrl ?? null,
      status: 'awaiting_confirmation',
      updatedAt: new Date(),
    })
    .where(and(eq(conversions.id, data.conversionId), eq(conversions.userId, userId)))
  revalidatePath('/dashboard/convert')

  const [conv] = await db
    .select()
    .from(conversions)
    .where(and(eq(conversions.id, data.conversionId), eq(conversions.userId, userId)))
    .limit(1)
  if (conv) {
    const [[submitter], recipients] = await Promise.all([
      db.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, userId)).limit(1),
      getAdminAlertRecipients(TRADE_ALERT_ROLES),
    ])
    sendConversionSubmittedAdminAlert({
      recipients,
      userName: submitter?.name ?? 'Unknown user',
      userEmail: submitter?.email ?? '',
      ...conv,
    }).catch(err => console.error('[email] conversion alert failed:', err))
  }
}

// ─── Admin — Conversion Configs ────────────────────────────────────────────

export async function getAllConversionConfigs() {
  await requireRole(['super_admin'])
  return db.select().from(conversionAssetConfigs).orderBy(desc(conversionAssetConfigs.createdAt))
}

export async function upsertConversionConfig(data: {
  id?: string
  fromAssetId: string
  toAssetId: string
  fromAssetSymbol: string
  toAssetSymbol: string
  fromUsdtRate: string
  toUsdtRate: string
  depositWalletAddress: string
  depositWalletNetwork: string
  estimatedMinutes: string
  isActive: boolean
  spreadPercent: string
  useFixedRate: boolean
}) {
  const actor = await requireRole(['super_admin'])
  const payload = {
    fromAssetId: data.fromAssetId,
    toAssetId: data.toAssetId,
    fromAssetSymbol: data.fromAssetSymbol,
    toAssetSymbol: data.toAssetSymbol,
    fromUsdtRate: data.fromUsdtRate,
    toUsdtRate: data.toUsdtRate,
    depositWalletAddress: data.depositWalletAddress,
    depositWalletNetwork: data.depositWalletNetwork,
    estimatedMinutes: data.estimatedMinutes,
    isActive: data.isActive,
    spreadPercent: data.spreadPercent,
    useFixedRate: data.useFixedRate,
    updatedAt: new Date(),
  }
  if (data.id) {
    await db.update(conversionAssetConfigs).set(payload).where(eq(conversionAssetConfigs.id, data.id))
  } else {
    await db.insert(conversionAssetConfigs).values({
      id: randomUUID(), ...payload, createdBy: actor.id, createdAt: new Date(),
    })
  }
  revalidatePath('/admin/conversions')
}

export async function deleteConversionConfig(id: string) {
  await requireRole(['super_admin'])
  await db.delete(conversionAssetConfigs).where(eq(conversionAssetConfigs.id, id))
  revalidatePath('/admin/conversions')
}

// ─── Admin — Global Spread ─────────────────────────────────────────────────

export async function getConversionGlobals() {
  const [row] = await db.select().from(conversionGlobals).where(eq(conversionGlobals.id, 'global')).limit(1)
  return row ?? { id: 'global', defaultSpreadPercent: '1.5', updatedBy: 'system', updatedAt: new Date() }
}

export async function updateConversionGlobals(defaultSpreadPercent: string) {
  const actor = await requireRole(['super_admin'])
  await db
    .update(conversionGlobals)
    .set({ defaultSpreadPercent, updatedBy: actor.id, updatedAt: new Date() })
    .where(eq(conversionGlobals.id, 'global'))
  revalidatePath('/admin/conversions')
}

// ─── Admin — Conversion Orders ─────────────────────────────────────────────

export async function getAllConversions() {
  await requireRole(['admin', 'super_admin', 'payments_admin'])
  return db.select().from(conversions).orderBy(desc(conversions.createdAt))
}

export async function updateConversionStatus(id: string, status: string, adminNote?: string) {
  await requireRole(['admin', 'super_admin', 'payments_admin'])
  await db
    .update(conversions)
    .set({
      status,
      adminNote: adminNote ?? null,
      completedAt: status === 'completed' ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(conversions.id, id))
  revalidatePath('/admin/conversions')

  if (status === 'completed' || status === 'cancelled') {
    const [conv] = await db.select().from(conversions).where(eq(conversions.id, id)).limit(1)
    if (!conv) return
    const [owner] = await db.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, conv.userId)).limit(1)
    await db.insert(notifications).values({
      id: randomUUID(),
      userId: conv.userId,
      title: `Conversion ${status}`,
      message: status === 'completed'
        ? `Your ${conv.toAmount} ${conv.toAssetSymbol} has been sent to your wallet.`
        : `Your conversion ${conv.conversionNumber} was cancelled.`,
      type: status === 'completed' ? 'success' : 'error',
    }).catch(err => console.error('[notify] conversion notification failed:', err))
    if (owner?.email) {
      sendConversionStatusEmail({
        ...conv,
        to: owner.email,
        userName: owner.name ?? owner.email,
        status,
        adminNote: adminNote ?? null,
      }).catch(err => console.error('[email] conversion status email failed:', err))
    }
  }
}
