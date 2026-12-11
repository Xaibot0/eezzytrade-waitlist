import { redis, BINANCE_PRICES_KEY, BINANCE_PRICES_TTL } from '@/lib/redis'

export type BinancePrices = Record<string, number>

// CoinGecko symbol → coin ID mapping for supported assets
// CoinGecko uses IDs not tickers, so we maintain this map
const COINGECKO_IDS: Record<string, string> = {
  BTC:   'bitcoin',
  ETH:   'ethereum',
  BNB:   'binancecoin',
  SOL:   'solana',
  USDC:  'usd-coin',
  TRX:   'tron',
  XRP:   'ripple',
  LTC:   'litecoin',
  DOGE:  'dogecoin',
  ADA:   'cardano',
  MATIC: 'matic-network',
  DOT:   'polkadot',
  AVAX:  'avalanche-2',
  LINK:  'chainlink',
  UNI:   'uniswap',
  ATOM:  'cosmos',
}

// Normalise raw DB symbol to base ticker: "USDT_ERC20" → "USDT", "BTC" → "BTC"
function baseSymbol(raw: string): string {
  return raw.toUpperCase().split('_')[0].split('/')[0]
}

async function fetchFromCoinGecko(bases: string[]): Promise<BinancePrices> {
  if (bases.length === 0) return {}

  const ids = bases
    .map(s => COINGECKO_IDS[s])
    .filter(Boolean)

  if (ids.length === 0) {
    console.error('[prices] no CoinGecko IDs found for:', bases)
    return {}
  }

  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(',')}&vs_currencies=usd`

  try {
    const res = await fetch(url, {
      cache: 'no-store',
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(5000),
    })

    if (!res.ok) {
      console.error(`[prices] CoinGecko returned ${res.status}`)
      return {}
    }

    // Response: { bitcoin: { usd: 65000 }, ethereum: { usd: 3200 }, ... }
    const data = (await res.json()) as Record<string, { usd: number }>
    const result: BinancePrices = {}

    // Invert COINGECKO_IDS map for lookup: "bitcoin" → "BTC"
    const idToSymbol = Object.fromEntries(
      Object.entries(COINGECKO_IDS).map(([sym, id]) => [id, sym])
    )

    for (const [id, prices] of Object.entries(data)) {
      const sym = idToSymbol[id]
      if (sym && prices.usd) result[sym] = prices.usd
    }

    return result
  } catch (err) {
    console.error('[prices] CoinGecko fetch failed:', (err as Error).message)
    return {}
  }
}

export async function getLivePricesUsdt(symbols: string[]): Promise<BinancePrices> {
  // Normalise to base tickers, drop USDT (always 1)
  const bases = [...new Set(
    symbols.map(baseSymbol).filter(s => s !== 'USDT')
  )]

  // 1. Check Redis — return immediately if all bases are cached
  const cached = await redis.get<BinancePrices>(BINANCE_PRICES_KEY)
  if (cached && bases.every(s => cached[s] !== undefined)) {
    return { USDT: 1, ...Object.fromEntries(bases.map(s => [s, cached[s]])) }
  }

  // 2. Cache miss — fetch from CoinGecko
  const prices = await fetchFromCoinGecko(bases)

  // 3. Write to Redis only if we got real prices (never cache empty on failure)
  if (Object.keys(prices).length > 0) {
    await redis.set(BINANCE_PRICES_KEY, prices, { ex: BINANCE_PRICES_TTL })
  }

  return { USDT: 1, ...prices }
}

/**
 * Derives GHS buy/sell rates from a USDT market price and the admin-set base rates.
 *
 * USDT:  rate = admin-set GHS/USDT directly
 * Other: buy_rate  = market_price_usd × usdt_buy_rate_ghs
 *        sell_rate = market_price_usd × usdt_sell_rate_ghs
 */
export function computeGhsRates(
  assetSymbol: string,
  priceUsdt: number,
  usdtBuyRate: number,
  usdtSellRate: number,
): { buyRate: number; sellRate: number } {
  if (baseSymbol(assetSymbol) === 'USDT') {
    return { buyRate: usdtBuyRate, sellRate: usdtSellRate }
  }
  return {
    buyRate:  priceUsdt * usdtBuyRate,
    sellRate: priceUsdt * usdtSellRate,
  }
}
