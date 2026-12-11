import { requireAuth } from '@/lib/utils-auth'
import { getDashboardData } from '@/app/actions/orders'
import { DashboardOverview } from '@/components/dashboard/overview'

export default async function DashboardPage() {
  const user = await requireAuth()
  const { recentOrders, stats, liveRates } = await getDashboardData()

  return <DashboardOverview user={user} recentOrders={recentOrders} stats={stats} liveRates={liveRates} />
}
