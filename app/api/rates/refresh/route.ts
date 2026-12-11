import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { assets, rates } from '@/lib/db/schema'
import { eq, and } from 'drizzle-orm'
import { getLivePricesUsdt, computeGhsRates } from '@/lib/binance'

/**
 * GET /api/rates/refresh
 * Returns live GHS rates for all active assets derived from CoinGecko prices
 * × the admin-set USDT/GHS base rate.
 * Prices are served from the Redis 10s cache — CoinGecko is only called on miss.
 */
export async function GET() {
  // Fetch USDT base rates + all active asset metadata in parallel
  const [usdtRows, activeAssets] = await Promise.all([
    db
      .select({ buyRate: rates.buyRate, sellRate: rates.sellRate })
      .from(assets)
      .innerJoin(rates, and(eq(rates.assetId, assets.id), eq(rates.isActive, true)))
      .where(and(eq(assets.symbol, 'USDT'), eq(assets.isActive, true)))
      .limit(1),
    db
      .select({ id: assets.id, symbol: assets.symbol, name: assets.name, network: assets.network })
      .from(assets)
      .where(eq(assets.isActive, true)),
  ])

  if (!usdtRows[0]) {
    return NextResponse.json({ error: 'USDT base rates not set' }, { status: 400 })
  }

  const usdtBuy  = Number(usdtRows[0].buyRate)
  const usdtSell = Number(usdtRows[0].sellRate)

  // Get live prices via Redis cache → CoinGecko
  const symbols = activeAssets.map(a => a.symbol)
  const livePrices = await getLivePricesUsdt(symbols)

  const result = activeAssets.map(a => {
    const priceUsdt = livePrices[a.symbol.toUpperCase().split('_')[0]] ?? (a.symbol.toUpperCase().startsWith('USDT') ? 1 : null)
    if (priceUsdt === null) return { ...a, priceUsdt: null, buyRateGhs: null, sellRateGhs: null }
    const { buyRate, sellRate } = computeGhsRates(a.symbol, priceUsdt, usdtBuy, usdtSell)
    return { ...a, priceUsdt, buyRateGhs: buyRate, sellRateGhs: sellRate }
  })

  return NextResponse.json({
    refreshedAt: new Date().toISOString(),
    usdtBuyRate: usdtBuy,
    usdtSellRate: usdtSell,
    assets: result,
  })
}
