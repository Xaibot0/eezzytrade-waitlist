import { getOrder } from '@/app/actions/orders'
import { getAdminPaymentAccountById, getAssetById } from '@/app/actions/admin'
import { getUserPaymentMethodById, getOrderChatMessages } from '@/app/actions/orders'
import { notFound } from 'next/navigation'
import { OrderDetail } from '@/components/dashboard/order-detail'

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const order = await getOrder(id)
  if (!order) notFound()

  const [adminAccount, userMethod, messages, asset] = await Promise.all([
    order.adminPaymentAccountId ? getAdminPaymentAccountById(order.adminPaymentAccountId) : Promise.resolve(null),
    order.userPaymentMethodId ? getUserPaymentMethodById(order.userPaymentMethodId) : Promise.resolve(null),
    getOrderChatMessages(id),
    getAssetById(order.assetId),
  ])

  return (
    <OrderDetail
      order={order}
      adminAccount={adminAccount}
      userMethod={userMethod}
      messages={messages}
      assetSymbol={asset?.symbol ?? order.assetId}
      assetName={asset?.name ?? ''}
    />
  )
}
