import { getUserTickets } from '@/app/actions/support'
import { UserSupportList } from '@/components/dashboard/support-list'

export const metadata = { title: 'Support — EezzyTrade' }

export default async function SupportPage() {
  const tickets = await getUserTickets()
  return <UserSupportList tickets={tickets} />
}
