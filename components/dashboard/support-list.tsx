'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { createTicket } from '@/app/actions/support'
import type { SupportTicket } from '@/lib/db/schema'

const STATUS_COLORS: Record<string, string> = {
  open: 'text-[#3b82f6] bg-[#3b82f6]/10',
  in_progress: 'text-[#F5A623] bg-[#F5A623]/10',
  resolved: 'text-[#22c55e] bg-[#22c55e]/10',
  closed: 'text-muted-foreground bg-secondary',
}

const STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
}

export function UserSupportList({ tickets }: { tickets: SupportTicket[] }) {
  const [showNew, setShowNew] = useState(false)
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!subject.trim() || !message.trim()) return
    setError('')
    startTransition(async () => {
      try {
        await createTicket({ subject: subject.trim(), message: message.trim() })
        setSubject('')
        setMessage('')
        setShowNew(false)
      } catch {
        setError('Failed to create ticket. Please try again.')
      }
    })
  }

  return (
    <div className="max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Support</h2>
          <p className="text-muted-foreground text-sm mt-1">Get help from the EezzyTrade team.</p>
        </div>
        <button
          onClick={() => setShowNew(v => !v)}
          className="inline-flex items-center gap-2 bg-[#F5A623] text-[#080808] text-xs font-semibold px-4 py-2.5 rounded-md hover:bg-[#d9921e] transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
          New Ticket
        </button>
      </div>

      {/* New ticket form */}
      {showNew && (
        <form onSubmit={handleSubmit} className="bg-card border border-border rounded-xl p-6 mb-6">
          <h3 className="text-foreground font-semibold text-sm mb-4">New Support Ticket</h3>
          <div className="space-y-4">
            <div>
              <label className="text-muted-foreground text-xs uppercase tracking-wider block mb-1.5">Subject</label>
              <input
                value={subject}
                onChange={e => setSubject(e.target.value)}
                placeholder="Brief description of your issue"
                className="w-full bg-sidebar border border-border rounded-md px-3 py-2.5 text-sm text-foreground placeholder-[#444] focus:outline-none focus:border-[#F5A623]/50"
                required
              />
            </div>
            <div>
              <label className="text-muted-foreground text-xs uppercase tracking-wider block mb-1.5">Message</label>
              <textarea
                value={message}
                onChange={e => setMessage(e.target.value)}
                rows={4}
                placeholder="Describe your issue in detail..."
                className="w-full bg-sidebar border border-border rounded-md px-3 py-2.5 text-sm text-foreground placeholder-[#444] focus:outline-none focus:border-[#F5A623]/50 resize-none"
                required
              />
            </div>
            {error && <p className="text-[#ef4444] text-xs">{error}</p>}
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={isPending}
                className="bg-[#F5A623] text-[#080808] text-xs font-semibold px-5 py-2.5 rounded-md hover:bg-[#d9921e] transition-colors disabled:opacity-50"
              >
                {isPending ? 'Submitting...' : 'Submit Ticket'}
              </button>
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="text-muted-foreground text-xs px-4 py-2.5 rounded-md hover:text-foreground transition-colors border border-border hover:border-border"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Ticket list */}
      {tickets.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground/70">
          <svg className="w-10 h-10 mx-auto mb-3 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}><path strokeLinecap="round" strokeLinejoin="round" d="M8.625 9.75a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 01.778-.332 48.294 48.294 0 005.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z"/></svg>
          <p className="text-sm">No tickets yet. Open one if you need help.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {tickets.map(ticket => (
            <Link
              key={ticket.id}
              href={`/dashboard/support/${ticket.id}`}
              className="flex items-center justify-between bg-card border border-border rounded-xl px-5 py-4 hover:border-border transition-colors group"
            >
              <div className="min-w-0">
                <p className="text-foreground text-sm font-medium truncate group-hover:text-[#F5A623] transition-colors">{ticket.subject}</p>
                <p className="text-muted-foreground text-xs mt-0.5">{new Date(ticket.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              </div>
              <span className={`ml-4 shrink-0 text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_COLORS[ticket.status] ?? STATUS_COLORS.open}`}>
                {STATUS_LABELS[ticket.status] ?? ticket.status}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
