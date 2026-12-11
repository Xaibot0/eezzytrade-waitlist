'use client'

import Link from 'next/link'
import { useState, useTransition, useRef, useEffect } from 'react'
import { sendUserMessage } from '@/app/actions/support'
import type { SupportTicket, SupportMessage } from '@/lib/db/schema'

const STATUS_COLORS: Record<string, string> = {
  open: 'text-[#3b82f6] bg-[#3b82f6]/10',
  in_progress: 'text-[#F5A623] bg-[#F5A623]/10',
  resolved: 'text-[#22c55e] bg-[#22c55e]/10',
  closed: 'text-muted-foreground bg-secondary',
}

const STATUS_LABELS: Record<string, string> = {
  open: 'Open', in_progress: 'In Progress', resolved: 'Resolved', closed: 'Closed',
}

export function TicketThread({ ticket, messages }: { ticket: SupportTicket; messages: SupportMessage[] }) {
  const [text, setText] = useState('')
  const [isPending, startTransition] = useTransition()
  const bottomRef = useRef<HTMLDivElement>(null)
  const isClosed = ticket.status === 'closed'

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim() || isClosed) return
    const msg = text.trim()
    setText('')
    startTransition(() => sendUserMessage(ticket.id, msg))
  }

  return (
    <div className="max-w-3xl flex flex-col" style={{ height: 'calc(100vh - 8rem)' }}>
      {/* Header */}
      <div className="flex items-start justify-between mb-6 shrink-0">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link href="/dashboard/support" className="text-muted-foreground hover:text-foreground transition-colors">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"/></svg>
            </Link>
            <h2 className="text-foreground font-bold text-lg">{ticket.subject}</h2>
          </div>
          <p className="text-muted-foreground text-xs">Opened {new Date(ticket.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
        </div>
        <span className={`shrink-0 text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_COLORS[ticket.status] ?? STATUS_COLORS.open}`}>
          {STATUS_LABELS[ticket.status] ?? ticket.status}
        </span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1 mb-4">
        {messages.map(msg => {
          const isSupport = msg.senderRole === 'support'
          return (
            <div key={msg.id} className={`flex ${isSupport ? 'justify-start' : 'justify-end'}`}>
              <div className={`max-w-[80%] rounded-xl px-4 py-3 ${isSupport ? 'bg-card border border-border' : 'bg-[#F5A623]/10 border border-[#F5A623]/15'}`}>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className={`text-xs font-semibold ${isSupport ? 'text-[#F5A623]' : 'text-muted-foreground'}`}>
                    {isSupport ? 'EezzyTrade Support' : 'You'}
                  </span>
                  <span className="text-muted-foreground/70 text-xs">{new Date(msg.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <p className="text-foreground text-sm leading-relaxed whitespace-pre-wrap">{msg.message}</p>
              </div>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      {isClosed ? (
        <div className="shrink-0 text-center py-4 text-muted-foreground text-sm border-t border-border">
          This ticket is closed.
        </div>
      ) : (
        <form onSubmit={handleSend} className="shrink-0 flex gap-2 border-t border-border pt-4">
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) handleSend(e) }}
            rows={2}
            placeholder="Type your message... (Enter to send)"
            className="flex-1 bg-card border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder-[#444] focus:outline-none focus:border-[#F5A623]/40 resize-none"
          />
          <button
            type="submit"
            disabled={isPending || !text.trim()}
            className="self-end bg-[#F5A623] text-[#080808] w-10 h-10 rounded-xl flex items-center justify-center hover:bg-[#d9921e] transition-colors disabled:opacity-40 shrink-0"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"/></svg>
          </button>
        </form>
      )}
    </div>
  )
}
