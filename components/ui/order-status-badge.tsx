import type { OrderStatus } from '@/lib/db/schema'

const config: Record<OrderStatus, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-[#F5A623]/10 text-[#F5A623] border-[#F5A623]/20' },
  processing: { label: 'Processing', className: 'bg-[#3b82f6]/10 text-[#3b82f6] border-[#3b82f6]/20' },
  awaiting_confirmation: { label: 'Awaiting', className: 'bg-[#f59e0b]/10 text-[#f59e0b] border-[#f59e0b]/20' },
  completed: { label: 'Completed', className: 'bg-[#22c55e]/10 text-[#22c55e] border-[#22c55e]/20' },
  cancelled: { label: 'Cancelled', className: 'bg-[#ef4444]/10 text-[#ef4444] border-[#ef4444]/20' },
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { label, className } = config[status] ?? config.pending
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${className}`}>
      {label}
    </span>
  )
}
