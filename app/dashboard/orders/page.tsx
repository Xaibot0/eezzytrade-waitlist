'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import { getUserOrders, getOrderDetail } from '@/app/actions/orders'
import { OrderStatusBadge } from '@/components/ui/order-status-badge'
import { OrderDetail } from '@/components/dashboard/order-detail'
import type { OrderStatus, AdminPaymentAccount, UserPaymentMethod, ChatMessage } from '@/lib/db/schema'
import Link from 'next/link'

type OrderRow = Awaited<ReturnType<typeof getUserOrders>>[number]

type DetailData = {
  order: Awaited<ReturnType<typeof getOrderDetail>>['order']
  adminAccount: AdminPaymentAccount | null
  userMethod: UserPaymentMethod | null
  messages: ChatMessage[]
  assetSymbol: string
  assetName: string
}

export default function OrdersPage() {
  const searchParams = useSearchParams()
  const expandParam = searchParams.get('expand')

  const [orders, setOrders] = useState<OrderRow[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [detailData, setDetailData] = useState<Record<string, DetailData>>({})
  const [detailLoading, setDetailLoading] = useState<string | null>(null)

  useEffect(() => {
    getUserOrders().then((fetched) => {
      setOrders(fetched)
      // Auto-expand order from URL param once orders are loaded
      if (expandParam && fetched.some(o => o.id === expandParam)) {
        setExpandedId(expandParam)
        setDetailLoading(expandParam)
        getOrderDetail(expandParam)
          .then((detail) => {
            if (detail) setDetailData(prev => ({ ...prev, [expandParam]: detail as DetailData }))
          })
          .finally(() => setDetailLoading(null))
      }
    }).finally(() => setLoading(false))
  }, [expandParam])


  const handleToggle = useCallback(async (orderId: string) => {
    // Collapse if already open
    if (expandedId === orderId) {
      setExpandedId(null)
      return
    }

    setExpandedId(orderId)

    // Use cached data if already fetched
    if (detailData[orderId]) return

    setDetailLoading(orderId)
    try {
      const detail = await getOrderDetail(orderId)
      if (detail) {
        setDetailData(prev => ({ ...prev, [orderId]: detail as DetailData }))
      }
    } finally {
      setDetailLoading(null)
    }
  }, [expandedId, detailData])

  if (loading) {
    return (
      <div className="max-w-4xl">
        <div className="mb-8">
          <div className="h-8 w-32 bg-card rounded animate-pulse" />
          <div className="h-4 w-20 bg-card rounded animate-pulse mt-2" />
        </div>
        <div className="border border-border rounded-lg overflow-hidden divide-y divide-border">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="grid grid-cols-5 px-5 py-4 gap-4">
              {[...Array(5)].map((_, j) => (
                <div key={j} className="h-4 bg-card rounded animate-pulse" />
              ))}
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-foreground">My Orders</h2>
        <p className="text-muted-foreground text-sm mt-1">{orders.length} total orders</p>
      </div>

      {orders.length === 0 ? (
        <div className="border border-dashed border-border rounded-lg p-16 text-center">
          <p className="text-muted-foreground text-sm mb-2">No orders yet.</p>
          <Link href="/dashboard/buy" className="text-[#F5A623] text-sm hover:underline">
            Place your first trade
          </Link>
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          {/* Header */}
          <div className="hidden sm:grid grid-cols-5 px-5 py-3 bg-card border-b border-border">
            {['Order', 'Type', 'Asset', 'Amount', 'Status'].map((h) => (
              <span key={h} className="text-muted-foreground text-xs uppercase tracking-wider">{h}</span>
            ))}
          </div>

          {orders.map((order) => (
            <div key={order.id} className="border-b border-border last:border-0">
              {/* Row */}
              <button
                type="button"
                onClick={() => handleToggle(order.id)}
                className="w-full grid grid-cols-5 items-center px-5 py-4 hover:bg-card transition-colors text-left"
              >
                <div>
                  <p className="text-foreground text-sm font-mono">{order.orderNumber}</p>
                  <p className="text-muted-foreground text-xs">{new Date(order.createdAt).toLocaleDateString()}</p>
                </div>
                <div>
                  <span className={`text-xs font-semibold uppercase ${order.type === 'buy' ? 'text-[#F5A623]' : 'text-[#22c55e]'}`}>
                    {order.type}
                  </span>
                </div>
                <div>
                  <p className="text-foreground text-sm">{order.assetSymbol ?? order.assetId}</p>
                  <p className="text-muted-foreground text-xs">{order.network}</p>
                </div>
                <div>
                  <p className="text-foreground text-sm">{Number(order.assetAmount).toFixed(6)} {order.assetSymbol ?? ''}</p>
                  <p className="text-muted-foreground text-xs">GHS {Number(order.fiatAmount).toLocaleString()}</p>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <OrderStatusBadge status={order.status as OrderStatus} />
                  <svg
                    className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform duration-200 ${expandedId === order.id ? 'rotate-180' : ''}`}
                    fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </button>

              {/* Inline expand */}
              {expandedId === order.id && (
                <div className="border-t border-border bg-background px-5 py-6">
                  {detailLoading === order.id ? (
                    <div className="flex items-center justify-center py-12">
                      <span className="w-6 h-6 border-2 border-[#F5A623] border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : detailData[order.id] ? (
                    <OrderDetail
                      order={detailData[order.id].order}
                      adminAccount={detailData[order.id].adminAccount}
                      userMethod={detailData[order.id].userMethod}
                      messages={detailData[order.id].messages}
                      assetSymbol={detailData[order.id].assetSymbol}
                      assetName={detailData[order.id].assetName}
                    />
                  ) : (
                    <p className="text-muted-foreground text-sm text-center py-8">Failed to load order details. Please try again.</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
