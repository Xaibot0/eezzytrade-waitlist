'use client'

import { useState } from 'react'

type WindowData = {
  totalGhs: number
  userCount: number
  tradeCount: number
  star: { email: string; name: string; volume: number; trades: number } | null
}

type Props = {
  h24: WindowData
  d7: WindowData
  d30: WindowData
  usdtBuyRate: number | null
}

type Period = '24h' | '7d' | '30d'
type Currency = 'GHS' | 'USD'

const PERIODS: { key: Period; label: string }[] = [
  { key: '24h', label: 'Last 24 hours' },
  { key: '7d',  label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
]

function fmt(ghsAmount: number, currency: Currency, rate: number) {
  const n = currency === 'USD' ? ghsAmount / rate : ghsAmount
  const symbol = currency === 'USD' ? '$' : 'GHS '
  if (n >= 1_000_000) return `${symbol}${(n / 1_000_000).toFixed(2)}M`
  if (n >= 1_000)     return `${symbol}${(n / 1_000).toFixed(1)}K`
  return `${symbol}${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function VolumeStats({ h24, d7, d30, usdtBuyRate }: Props) {
  const [period, setPeriod] = useState<Period>('24h')
  const [currency, setCurrency] = useState<Currency>('GHS')
  // Fall back to 15 if no USDT rate is set yet
  const rate = usdtBuyRate ?? 15

  const data: Record<Period, WindowData> = { '24h': h24, '7d': d7, '30d': d30 }
  const d = data[period]

  return (
    <section>
      {/* Header + controls */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div>
          <h3 className="text-foreground font-semibold">Trade Volume</h3>
          <p className="text-muted-foreground text-xs mt-0.5">
            {currency === 'USD' && usdtBuyRate
              ? <>Converted at USDT buy rate: <span className="text-[#F5A623]">GHS {usdtBuyRate.toLocaleString()}</span></>
              : currency === 'USD' && !usdtBuyRate
              ? 'Converted at fallback rate (no USDT rate set)'
              : 'Successfully completed trades only'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Currency toggle */}
          <div className="flex items-center bg-sidebar border border-border rounded-lg p-1 gap-1">
            {(['GHS', 'USD'] as Currency[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCurrency(c)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-150 ${
                  currency === c
                    ? 'bg-secondary text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          {/* Period tabs */}
          <div className="flex items-center bg-sidebar border border-border rounded-lg p-1 gap-1">
            {PERIODS.map(({ key }) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-150 ${
                  period === key
                    ? 'bg-[#F5A623] text-[#080808]'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Total volume */}
        <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-1">
          <p className="text-muted-foreground text-xs uppercase tracking-wider">Total volume</p>
          <p className="text-foreground text-3xl font-bold leading-none mt-1">{fmt(d.totalGhs, currency, rate)}</p>
          <p className="text-muted-foreground text-xs mt-1">{d.tradeCount} completed trade{d.tradeCount !== 1 ? 's' : ''}</p>
          <div className="mt-3 h-px bg-secondary" />
          <div className="flex items-center gap-2 mt-3">
            <div className="w-8 h-8 rounded-full bg-[#F5A623]/10 border border-[#F5A623]/20 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4 text-[#F5A623]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
              </svg>
            </div>
            <div>
              <p className="text-foreground text-sm font-semibold">{d.userCount} user{d.userCount !== 1 ? 's' : ''}</p>
              <p className="text-muted-foreground text-xs">generated this volume</p>
            </div>
          </div>
        </div>

        {/* Unique users */}
        <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-1">
          <p className="text-muted-foreground text-xs uppercase tracking-wider">Active traders</p>
          <p className="text-foreground text-3xl font-bold leading-none mt-1">{d.userCount}</p>
          <p className="text-muted-foreground text-xs mt-1">unique user{d.userCount !== 1 ? 's' : ''} with completed trades</p>
          <div className="mt-3 h-px bg-secondary" />
          <div className="flex items-center gap-2 mt-3">
            <div className="w-8 h-8 rounded-full bg-[#3b82f6]/10 border border-[#3b82f6]/20 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4 text-[#3b82f6]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
              </svg>
            </div>
            <div>
              <p className="text-foreground text-sm font-semibold">{d.tradeCount > 0 && d.userCount > 0 ? (d.tradeCount / d.userCount).toFixed(1) : '0'} trades/user</p>
              <p className="text-muted-foreground text-xs">average in this period</p>
            </div>
          </div>
        </div>

        {/* Star user */}
        <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-1 relative overflow-hidden">
          {/* Subtle amber glow */}
          <div className="absolute top-0 right-0 w-24 h-24 bg-[#F5A623]/5 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center gap-2 mb-1">
            <p className="text-muted-foreground text-xs uppercase tracking-wider">Star trader</p>
            <svg className="w-3.5 h-3.5 text-[#F5A623]" viewBox="0 0 24 24" fill="currentColor">
              <path d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
            </svg>
          </div>
          {d.star ? (
            <>
              <div className="flex items-center gap-2.5 mt-1">
                <div className="w-9 h-9 rounded-full bg-[#F5A623]/15 border border-[#F5A623]/30 flex items-center justify-center shrink-0">
                  <span className="text-[#F5A623] text-sm font-bold">{d.star.name.charAt(0).toUpperCase()}</span>
                </div>
                <div className="min-w-0">
                  <p className="text-foreground text-sm font-semibold truncate">{d.star.name}</p>
                  <p className="text-muted-foreground text-xs font-mono truncate">{d.star.email}</p>
                </div>
              </div>
              <div className="mt-3 h-px bg-secondary" />
              <div className="flex items-center justify-between mt-3">
                <div>
                  <p className="text-[#F5A623] text-lg font-bold">{fmt(d.star.volume, currency, rate)}</p>
                  <p className="text-muted-foreground text-xs">{d.star.trades} trade{d.star.trades !== 1 ? 's' : ''} in this period</p>
                </div>
                <div className="text-right">
                  <p className="text-foreground text-sm font-semibold">
                    {d.totalGhs > 0 ? ((d.star.volume / d.totalGhs) * 100).toFixed(1) : '0'}%
                  </p>
                  <p className="text-muted-foreground text-xs">of total vol.</p>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center py-6">
              <p className="text-muted-foreground/70 text-sm">No completed trades in this period</p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
