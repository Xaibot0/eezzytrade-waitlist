import { getTicketWithMessages } from '@/app/actions/support'
import { notFound } from 'next/navigation'
import { TicketThread } from '@/components/dashboard/ticket-thread'

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const data = await getTicketWithMessages(id)
  if (!data) notFound()
  return <TicketThread ticket={data.ticket} messages={data.messages} />
}
