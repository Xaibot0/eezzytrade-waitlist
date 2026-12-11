'use client'

import { useState } from 'react'
import Link from 'next/link'
import { OrderStatusBadge } from '@/components/ui/order-status-badge'
import { PriceTicker } from '@/components/dashboard/price-ticker'

type OrderWithSymbol = {
  id: string
  orderNumber: string
  type: string
  assetAmount: string | number
  assetId: string
  assetSymbol: string | null
  fiatAmount: string | number
  status: string
  createdAt: Date
  network: string | null
}

interface Rate {
  symbol: string
  name: string
  network: string | null
  buyRate: string | number | null
  sellRate: string | number | null
  currency: string
  priceUsdt?: number | null
}

interface Props {
  user: { id: string; name: string; email: string }
  recentOrders: OrderWithSymbol[]
  stats: { total: number; completed: number | string; pending: number | string; processing: number | string }
  liveRates: Rate[]
}

export function DashboardOverview({ user, recentOrders, stats, liveRates }: Props) {
  const [rateCurrency, setRateCurrency] = useState<'GHS' | 'USD'>('GHS')

  function formatRate(ghsRate: string | number | null, priceUsdt: number | null | undefined) {
    if (!ghsRate || Number(ghsRate) === 0) return '—'
    if (rateCurrency === 'GHS') {
      return `GHS ${Number(ghsRate).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    }
    // USD: use live CoinGecko market price directly
    if (!priceUsdt) return '—'
    return `$${priceUsdt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }

  const statCards = [
    { label: 'Total Orders', value: stats.total, color: 'text-foreground' },
    { label: 'Completed', value: stats.completed, color: 'text-[#22c55e]' },
    { label: 'Pending', value: stats.pending, color: 'text-[#F5A623]' },
    { label: 'Processing', value: stats.processing, color: 'text-[#3b82f6]' },
  ]

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Greeting */}
      <div>
        <h2 className="text-2xl font-bold text-foreground">Good day, {user.name.split(' ')[0]}.</h2>
        <p className="text-muted-foreground text-sm mt-1">Here&apos;s your trading overview.</p>
      </div>

      {/* Admin-set OTC rates */}
      {liveRates.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <h3 className="text-foreground font-semibold text-sm">Today&apos;s OTC Rates</h3>
              <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground uppercase tracking-widest">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            </div>
            {/* Currency toggle */}
            <div className="flex items-center bg-secondary rounded-md p-0.5 gap-0.5">
              {(['GHS', 'USD'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setRateCurrency(c)}
                  className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
                    rateCurrency === c
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {liveRates.map((r) => (
              <div key={r.symbol} className="bg-card border border-border rounded-lg p-4 flex items-center justify-between hover:border-[#F5A623]/20 transition-colors">
                <div>
                  <p className="text-foreground font-bold text-sm leading-none">{r.symbol}</p>
                  <p className="text-muted-foreground text-[11px] mt-1">{r.network ? `${r.name} · ${r.network}` : r.name}</p>
                </div>
                <div className="flex items-center gap-4 text-right">
                  <div>
                    <p className="text-muted-foreground text-[10px] uppercase tracking-wider mb-0.5">Buy</p>
                    <p className="text-[#F5A623] font-bold text-sm">{formatRate(r.buyRate, r.priceUsdt)}</p>
                  </div>
                  <div className="w-px h-8 bg-secondary" />
                  <div>
                    <p className="text-muted-foreground text-[10px] uppercase tracking-wider mb-0.5">Sell</p>
                    <p className="text-foreground font-bold text-sm">{formatRate(r.sellRate, r.priceUsdt)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live price ticker */}
      <PriceTicker />

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/dashboard/buy"
          className="group flex flex-col gap-2 p-5 bg-card border border-border rounded-lg hover:border-[#F5A623]/30 hover:bg-card transition-all duration-200"
        >
          <div className="w-9 h-9 rounded-md bg-[#F5A623]/10 flex items-center justify-center">
            <svg className="w-5 h-5 text-[#F5A623]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 13.5L12 21m0 0l-7.5-7.5M12 21V3" />
            </svg>
          </div>
          <p className="text-foreground font-semibold text-sm">Buy Crypto</p>
          <p className="text-muted-foreground text-xs">Purchase crypto with bank or MoMo</p>
        </Link>
        <Link
          href="/dashboard/sell"
          className="group flex flex-col gap-2 p-5 bg-card border border-border rounded-lg hover:border-[#22c55e]/30 hover:bg-card transition-all duration-200"
        >
          <div className="w-9 h-9 rounded-md bg-[#22c55e]/10 flex items-center justify-center">
            <svg className="w-5 h-5 text-[#22c55e]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5L12 3m0 0l7.5 7.5M12 3v18" />
            </svg>
          </div>
          <p className="text-foreground font-semibold text-sm">Sell Crypto</p>
          <p className="text-muted-foreground text-xs">Convert crypto to cash instantly</p>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {statCards.map((s) => (
          <div key={s.label} className="bg-card border border-border rounded-lg p-4">
            <p className="text-muted-foreground text-xs uppercase tracking-wider mb-1">{s.label}</p>
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Recent orders */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-foreground font-semibold text-sm">Recent Orders</h3>
          <Link href="/dashboard/orders" className="text-[#F5A623] text-xs hover:text-[#d9921e] transition-colors">
            View all
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="border border-border border-dashed rounded-lg p-10 text-center">
            <p className="text-muted-foreground text-sm">No orders yet.</p>
            <Link href="/dashboard/buy" className="text-[#F5A623] text-sm hover:underline mt-1 inline-block">
              Place your first order
            </Link>
          </div>
        ) : (
          <div className="border border-border rounded-lg overflow-hidden">
            {recentOrders.map((order, i) => (
              <Link
                key={order.id}
                href={`/dashboard/orders?expand=${order.id}`}
                className="flex items-center justify-between px-5 py-4 hover:bg-card transition-colors border-b border-border last:border-0"
              >
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold ${order.type === 'buy' ? 'bg-[#F5A623]/10 text-[#F5A623]' : 'bg-[#22c55e]/10 text-[#22c55e]'}`}>
                    {order.type === 'buy' ? '↓' : '↑'}
                  </div>
                  <div>
                    <p className="text-foreground text-sm font-medium">{order.orderNumber}</p>
                    <p className="text-muted-foreground text-xs">{new Date(order.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                  </div>
                </div>
                <div className="text-right flex items-center gap-4">
                  <div>
                    <p className="text-foreground text-sm">{Number(order.assetAmount).toFixed(6)} {order.assetSymbol ?? order.assetId}</p>
                    <p className="text-muted-foreground text-xs">GHS {Number(order.fiatAmount).toLocaleString()}</p>
                  </div>
                  <OrderStatusBadge status={order.status as any} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
