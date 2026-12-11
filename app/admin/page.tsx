export const dynamic = 'force-dynamic'

import { getAdminStats, getAllOrders, getVolumeStats, getUsdtBuyRate } from '@/app/actions/admin'
import { OrderStatusBadge } from '@/components/ui/order-status-badge'
import { CsvAuditLog } from '@/components/admin/csv-audit-log'
import { VolumeStats } from '@/components/admin/volume-stats'
import type { OrderStatus } from '@/lib/db/schema'
import Link from 'next/link'
import { Suspense } from 'react'

export default async function AdminOverviewPage() {
  const [stats, recentOrders, volumeStats, usdtBuyRate] = await Promise.all([
    getAdminStats(),
    getAllOrders(),
    getVolumeStats(),
    getUsdtBuyRate(),
  ])
  const recent = recentOrders.slice(0, 8)

  const statCards = [
    { label: 'Total Orders', value: stats.total, color: 'text-foreground' },
    { label: 'Completed', value: stats.completed, color: 'text-[#22c55e]' },
    { label: 'Pending', value: stats.pending, color: 'text-[#F5A623]' },
    { label: 'Processing', value: stats.processing, color: 'text-[#3b82f6]' },
    { label: 'Total Users', value: stats.totalUsers, color: 'text-foreground' },
  ]

  return (
    <div className="max-w-6xl space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Admin Overview</h2>
        <p className="text-muted-foreground text-sm mt-1">EezzyTrade platform summary.</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {statCards.map((s) => (
          <div key={s.label} className="bg-card border border-border rounded-lg p-4">
            <p className="text-muted-foreground text-xs uppercase tracking-wider mb-1">{s.label}</p>
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Volume stats */}
      <VolumeStats h24={volumeStats.h24} d7={volumeStats.d7} d30={volumeStats.d30} usdtBuyRate={usdtBuyRate} />

      {/* Recent orders */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-foreground font-semibold text-sm">Recent Orders</h3>
          <Link href="/admin/orders" className="text-[#F5A623] text-xs hover:text-[#d9921e] transition-colors">
            View all
          </Link>
        </div>
        <div className="border border-border rounded-lg overflow-hidden">
          <div className="grid grid-cols-5 px-5 py-3 bg-card border-b border-border">
            {['Order', 'Customer', 'Type', 'Amount', 'Status'].map((h) => (
              <span key={h} className="text-muted-foreground text-xs uppercase tracking-wider">{h}</span>
            ))}
          </div>
          {recent.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-muted-foreground text-sm">No orders yet.</p>
            </div>
          ) : (
            recent.map((order) => (
              <Link
                key={order.id}
                href={`/admin/orders/${order.id}`}
                className="grid grid-cols-5 items-center px-5 py-4 border-b border-border last:border-0 hover:bg-card transition-colors"
              >
                <p className="text-foreground text-sm font-mono">{order.orderNumber}</p>
                <div>
                  <p className="text-foreground text-sm truncate">{order.userName ?? '—'}</p>
                  <p className="text-muted-foreground text-xs truncate">{order.userEmail ?? ''}</p>
                </div>
                <span className={`text-xs font-semibold uppercase ${order.type === 'buy' ? 'text-[#F5A623]' : 'text-[#22c55e]'}`}>
                  {order.type}
                </span>
                <div>
                  <p className="text-foreground text-sm">GHS {Number(order.fiatAmount).toLocaleString()}</p>
                  <p className="text-muted-foreground text-xs">{Number(order.assetAmount).toFixed(6)} {order.assetSymbol ?? order.assetId}</p>
                </div>
                <OrderStatusBadge status={order.status as OrderStatus} />
              </Link>
            ))
          )}
        </div>
      </div>
      {/* CSV Export Audit Log — super_admin only */}
      <Suspense fallback={null}>
        <CsvAuditLog />
      </Suspense>

    </div>
  )
}
