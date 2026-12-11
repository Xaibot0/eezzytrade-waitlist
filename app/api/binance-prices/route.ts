import { NextResponse } from 'next/server'

// CoinGecko IDs mapped to their ticker symbol (as shown in the marquee)
const COINS: { id: string; symbol: string }[] = [
  { id: 'bitcoin',          symbol: 'BTCUSDT' },
  { id: 'ethereum',         symbol: 'ETHUSDT' },
  { id: 'solana',           symbol: 'SOLUSDT' },
  { id: 'binancecoin',      symbol: 'BNBUSDT' },
  { id: 'ripple',           symbol: 'XRPUSDT' },
  { id: 'cardano',          symbol: 'ADAUSDT' },
  { id: 'dogecoin',         symbol: 'DOGEUSDT' },
  { id: 'tron',             symbol: 'TRXUSDT' },
  { id: 'litecoin',         symbol: 'LTCUSDT' },
  { id: 'polkadot',         symbol: 'DOTUSDT' },
  { id: 'chainlink',        symbol: 'LINKUSDT' },
  { id: 'avalanche-2',      symbol: 'AVAXUSDT' },
]

const IDS = COINS.map(c => c.id).join(',')

export async function GET() {
  try {
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${IDS}&vs_currencies=usd&include_24hr_change=true`
    const res = await fetch(url, {
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 10 },
    })
    if (!res.ok) throw new Error('CoinGecko error')
    const raw: Record<string, { usd: number; usd_24h_change: number }> = await res.json()

    // Map to the Binance ticker shape PriceTicker already expects
    const data = COINS
      .filter(c => raw[c.id])
      .map(c => ({
        symbol: c.symbol,
        lastPrice: raw[c.id].usd.toString(),
        priceChangePercent: (raw[c.id].usd_24h_change ?? 0).toFixed(2),
      }))

    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=20' },
    })
  } catch {
    return NextResponse.json({ error: 'unavailable' }, { status: 503 })
  }
}
