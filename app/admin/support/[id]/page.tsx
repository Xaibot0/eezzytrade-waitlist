import { getAdminTicketWithMessages } from '@/app/actions/support'
import { notFound } from 'next/navigation'
import { AdminTicketThread } from '@/components/admin/ticket-thread'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'

export const dynamic = 'force-dynamic'

export default async function AdminTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [data, session] = await Promise.all([
    getAdminTicketWithMessages(id),
    auth.api.getSession({ headers: await headers() }),
  ])
  if (!data) notFound()
  return (
    <AdminTicketThread
      ticket={data.ticket}
      messages={data.messages}
      linkedOrder={data.linkedOrder}
      currentAdminId={session?.user?.id ?? ''}
    />
  )
}
