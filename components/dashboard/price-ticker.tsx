'use client'

import { useEffect, useState, useCallback } from 'react'

const BINANCE_SYMBOLS = [
  'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT',
  'ADAUSDT', 'DOGEUSDT', 'TRXUSDT', 'LTCUSDT', 'DOTUSDT',
  'LINKUSDT', 'AVAXUSDT',
]

interface BinanceTicker {
  symbol: string
  lastPrice: string
  priceChangePercent: string
}

export function PriceTicker() {
  const [tickers, setTickers] = useState<BinanceTicker[] | null>(null)
  const [failed, setFailed] = useState(false)

  const fetchBinance = useCallback(async () => {
    try {
      const res = await fetch('/api/binance-prices', { signal: AbortSignal.timeout(8000) })
      if (!res.ok) throw new Error('unavailable')
      const data: BinanceTicker[] = await res.json()
      if (!Array.isArray(data)) throw new Error('invalid')
      setTickers(data)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [])

  useEffect(() => {
    fetchBinance()
    const interval = setInterval(fetchBinance, 10_000)
    return () => clearInterval(interval)
  }, [fetchBinance])

  // Duplicate for seamless loop
  const items = tickers ? [...tickers, ...tickers] : []

  return (
    <>
      <style>{`@keyframes marquee { from { transform: translateX(0) } to { transform: translateX(-50%) } }`}</style>

      <div
        className="relative rounded-lg overflow-hidden border border-border bg-sidebar px-3"
        style={{ height: '44px' }}
        aria-label="Live Binance crypto prices"
      >
        {failed ? (
          <div className="flex items-center h-full">
            <span className="text-muted-foreground/70 text-xs font-mono">Price feed unavailable</span>
          </div>
        ) : !tickers ? (
          <div className="flex items-center gap-4 h-full">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-3 w-20 rounded bg-secondary animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="overflow-hidden h-full flex items-center">
            <div
              className="flex gap-6 whitespace-nowrap"
              style={{ animation: 'marquee 45s linear infinite' }}
              onMouseEnter={(e) => (e.currentTarget.style.animationPlayState = 'paused')}
              onMouseLeave={(e) => (e.currentTarget.style.animationPlayState = 'running')}
            >
              {items.map((t, i) => {
                const sym = t.symbol.replace('USDT', '')
                const price = parseFloat(t.lastPrice)
                const pct = parseFloat(t.priceChangePercent)
                const isUp = pct >= 0
                return (
                  <span key={i} className="inline-flex items-center gap-2 text-xs font-mono">
                    <span className="text-muted-foreground font-semibold">{sym}</span>
                    <span className="text-foreground">
                      ${price < 1
                        ? price.toFixed(5)
                        : price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className={isUp ? 'text-emerald-400' : 'text-red-400'}>
                      {isUp ? '+' : ''}{pct.toFixed(2)}%
                    </span>
                    <span className="text-muted-foreground/50">|</span>
                  </span>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </>
  )
}
