import { getAllTickets } from '@/app/actions/support'
import { AdminSupportList } from '@/components/admin/support-list'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Support Tickets — EezzyTrade Admin' }

export default async function AdminSupportPage() {
  const [tickets, session] = await Promise.all([
    getAllTickets(),
    auth.api.getSession({ headers: await headers() }),
  ])
  return <AdminSupportList tickets={tickets} currentAdminId={session?.user?.id ?? ''} />
}
