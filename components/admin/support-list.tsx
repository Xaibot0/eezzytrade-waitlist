'use client'

import Link from 'next/link'
import { formatDate } from '@/lib/utils'

const STATUS_COLORS: Record<string, string> = {
  open: 'text-[#3b82f6] bg-[#3b82f6]/10',
  in_progress: 'text-[#F5A623] bg-[#F5A623]/10',
  resolved: 'text-[#22c55e] bg-[#22c55e]/10',
  closed: 'text-muted-foreground bg-secondary',
}
const STATUS_LABELS: Record<string, string> = {
  open: 'Open', in_progress: 'In Progress', resolved: 'Resolved', closed: 'Closed',
}
const PRIORITY_COLORS: Record<string, string> = {
  low: 'text-muted-foreground', normal: 'text-muted-foreground', high: 'text-[#F5A623]', urgent: 'text-[#ef4444]',
}

type Ticket = {
  id: string; subject: string; status: string; priority: string
  createdAt: Date; updatedAt: Date; userName: string | null; userEmail: string | null
  claimedBy: string | null; claimedByName: string | null; claimExpiresAt: Date | null
  closedBy: string | null; closedByName: string | null
}

function isClaimActive(ticket: Ticket) {
  return !!ticket.claimedBy && (!ticket.claimExpiresAt || new Date(ticket.claimExpiresAt) > new Date())
}

export function AdminSupportList({ tickets, currentAdminId }: { tickets: Ticket[]; currentAdminId: string }) {
  const open = tickets.filter(t => t.status === 'open').length
  const inProgress = tickets.filter(t => t.status === 'in_progress').length

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Support Tickets</h2>
          <p className="text-muted-foreground text-sm mt-1">{open} open · {inProgress} in progress</p>
        </div>
      </div>

      {tickets.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground/70">
          <svg className="w-10 h-10 mx-auto mb-3 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}><path strokeLinecap="round" strokeLinejoin="round" d="M8.625 9.75a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 01.778-.332 48.294 48.294 0 005.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z"/></svg>
          <p className="text-sm">No tickets yet.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="grid grid-cols-[1fr_140px_80px_80px_120px_100px] gap-4 px-5 py-3 border-b border-border">
            {['Ticket', 'Customer', 'Priority', 'Status', 'Claimed by', 'Updated'].map(h => (
              <p key={h} className="text-muted-foreground text-xs uppercase tracking-wider">{h}</p>
            ))}
          </div>
          {tickets.map((ticket, i) => {
            const claimed = isClaimActive(ticket)
            const mine = ticket.claimedBy === currentAdminId
            return (
              <Link
                key={ticket.id}
                href={`/admin/support/${ticket.id}`}
                className={`grid grid-cols-[1fr_140px_80px_80px_120px_100px] gap-4 px-5 py-4 hover:bg-secondary/30 transition-colors ${i < tickets.length - 1 ? 'border-b border-border' : ''}`}
              >
                <div className="min-w-0">
                  <p className="text-foreground text-sm truncate">{ticket.subject}</p>
                  {ticket.status === 'closed' && (
                    <p className="text-muted-foreground/60 text-xs mt-0.5">Closed · cannot be reopened</p>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-foreground text-sm truncate">{ticket.userName ?? '—'}</p>
                  <p className="text-muted-foreground text-xs truncate">{ticket.userEmail ?? '—'}</p>
                </div>
                <span className={`text-xs font-medium capitalize self-center ${PRIORITY_COLORS[ticket.priority] ?? 'text-muted-foreground'}`}>
                  {ticket.priority}
                </span>
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full self-center w-fit ${STATUS_COLORS[ticket.status] ?? STATUS_COLORS.open}`}>
                  {STATUS_LABELS[ticket.status] ?? ticket.status}
                </span>
                <div className="self-center">
                  {ticket.status === 'closed' ? (
                    <span className="text-xs text-muted-foreground/60">—</span>
                  ) : claimed ? (
                    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${mine ? 'bg-[#22c55e]/10 text-[#22c55e]' : 'bg-[#ef4444]/10 text-[#ef4444]'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${mine ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}`} />
                      {mine ? 'You' : (ticket.claimedByName ?? 'Admin')}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Unclaimed</span>
                  )}
                </div>
                <p className="text-muted-foreground text-xs self-center">
                  {formatDate(ticket.updatedAt)}
                </p>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
