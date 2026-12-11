import { getAllOrders } from '@/app/actions/admin'
import { requireAdminAuth } from '@/lib/utils-auth'
import { OrderStatusBadge } from '@/components/ui/order-status-badge'
import type { OrderStatus } from '@/lib/db/schema'
import Link from 'next/link'

const STATUSES = ['all', 'pending', 'processing', 'awaiting_confirmation', 'completed', 'cancelled']

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const { status = 'all' } = await searchParams
  const [orders, currentAdmin] = await Promise.all([getAllOrders(status), requireAdminAuth()])
  const now = new Date()

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Orders</h2>
          <p className="text-muted-foreground text-sm mt-1">{orders.length} orders</p>
        </div>
      </div>

      {/* Status filter */}
      <div className="flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <Link
            key={s}
            href={`/admin/orders?status=${s}`}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors capitalize ${
              status === s
                ? 'bg-[#F5A623] text-[#080808]'
                : 'bg-card border border-border text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            {s === 'awaiting_confirmation' ? 'Awaiting' : s}
          </Link>
        ))}
      </div>

      <div className="border border-border rounded-lg overflow-hidden">
        <div className="grid grid-cols-7 px-5 py-3 bg-card border-b border-border">
          {['Order', 'Customer', 'Type', 'Asset', 'Amount', 'Claimed by', 'Status'].map((h) => (
            <span key={h} className="text-muted-foreground text-xs uppercase tracking-wider">{h}</span>
          ))}
        </div>
        {orders.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <p className="text-muted-foreground text-sm">No orders found.</p>
          </div>
        ) : (
          orders.map((order) => (
            <Link
              key={order.id}
              href={`/admin/orders/${order.id}`}
              className="grid grid-cols-7 items-center px-5 py-4 border-b border-border last:border-0 hover:bg-card transition-colors"
            >
              <div>
                <p className="text-foreground text-sm font-mono">{order.orderNumber}</p>
                <p className="text-muted-foreground text-xs">{new Date(order.createdAt).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-foreground text-sm truncate">{order.userName ?? '—'}</p>
                <p className="text-muted-foreground text-xs truncate">{order.userEmail ?? ''}</p>
              </div>
              <span className={`text-xs font-semibold uppercase ${order.type === 'buy' ? 'text-[#F5A623]' : 'text-[#22c55e]'}`}>
                {order.type}
              </span>
              <div>
                <p className="text-foreground text-sm">{order.assetSymbol ?? order.assetId}</p>
                <p className="text-muted-foreground text-xs">{order.network}</p>
              </div>
              <div>
                <p className="text-foreground text-sm">GHS {Number(order.fiatAmount).toLocaleString()}</p>
                <p className="text-muted-foreground text-xs">{Number(order.assetAmount).toFixed(6)} {order.assetSymbol ?? ''}</p>
              </div>
              {/* Claim badge */}
              <div>
                {order.claimedBy && order.claimExpiresAt && new Date(order.claimExpiresAt) > now ? (
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${
                    order.claimedBy === (currentAdmin as { id: string }).id
                      ? 'bg-[#F5A623]/15 text-[#F5A623] border border-[#F5A623]/30'
                      : 'bg-[#ef4444]/10 text-[#ef4444] border border-[#ef4444]/20'
                  }`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                    {order.claimedBy === (currentAdmin as { id: string }).id ? 'You' : order.claimedByName ?? 'Admin'}
                  </span>
                ) : (
                  <span className="text-muted-foreground text-xs">—</span>
                )}
              </div>
              <OrderStatusBadge status={order.status as OrderStatus} />
            </Link>
          ))
        )}
      </div>
    </div>
  )
}
