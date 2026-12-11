import { getAdminOrder, getAdminOrderChatMessages, getAdminOrderPaymentMethods, getAdminPaymentAccountById, getAssetById, getOrderResetLog, getTicketsForOrder } from '@/app/actions/admin'
import { requireAdminAuth } from '@/lib/utils-auth'
import { notFound } from 'next/navigation'
import { AdminOrderDetail } from '@/components/admin/order-detail'

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [order, messages, currentAdmin] = await Promise.all([
    getAdminOrder(id),
    getAdminOrderChatMessages(id),
    requireAdminAuth(),
  ])
  if (!order) notFound()

  const isSenior = ['admin', 'super_admin'].includes((currentAdmin as { role?: string }).role ?? '')

  const [userPaymentMethod, adminAccount, asset, resetLog, linkedTickets] = await Promise.all([
    getAdminOrderPaymentMethods(order.userPaymentMethodId ?? null),
    order.adminPaymentAccountId ? getAdminPaymentAccountById(order.adminPaymentAccountId) : Promise.resolve(null),
    getAssetById(order.assetId),
    isSenior ? getOrderResetLog(id) : Promise.resolve([]),
    getTicketsForOrder(id),
  ])

  return (
    <AdminOrderDetail
      order={order as any}
      messages={messages}
      userPaymentMethod={userPaymentMethod}
      adminAccount={adminAccount}
      assetSymbol={asset?.symbol ?? order.assetId}
      assetName={asset?.name ?? ''}
      currentAdminId={(currentAdmin as { id: string }).id}
      currentAdminRole={(currentAdmin as { role?: string }).role ?? ''}
      resetLog={resetLog}
      linkedTickets={linkedTickets}
    />
  )
}
