'use client'

import Link from 'next/link'
import { useState, useTransition, useRef, useEffect } from 'react'
import { formatTime } from '@/lib/utils'
import {
  adminReplyToTicket, updateTicketStatus, updateTicketPriority,
  claimTicket, releaseClaim, refreshClaim,
  linkOrderToTicket, unlinkOrderFromTicket,
} from '@/app/actions/support'
import type { SupportMessage } from '@/lib/db/schema'

const STATUS_OPTIONS = ['open', 'in_progress', 'resolved', 'closed']
const STATUS_OPTIONS_LABELS: Record<string, string> = {
  open: 'Open', in_progress: 'In Progress', resolved: 'Resolved', closed: 'Close ticket',
}
const PRIORITY_OPTIONS = ['low', 'normal', 'high', 'urgent']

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
  low: 'text-muted-foreground', normal: 'text-muted-foreground',
  high: 'text-[#F5A623]', urgent: 'text-[#ef4444]',
}

type Ticket = {
  id: string; subject: string; status: string; priority: string; orderId: string | null
  createdAt: Date; updatedAt: Date; userName: string | null; userEmail: string | null
  claimedBy: string | null; claimedByName: string | null
  claimedAt: Date | null; claimExpiresAt: Date | null
  closedBy: string | null; closedByName: string | null; closedAt: Date | null
}

type LinkedOrder = {
  id: string; orderNumber: string; type: string; status: string
  assetSymbol: string | null; assetAmount: string; fiatAmount: string; currency: string
  claimedByName: string | null; completedAt: Date | null; createdAt: Date
} | null

const ORDER_STATUS_COLORS: Record<string, string> = {
  pending:               'text-muted-foreground bg-secondary',
  processing:            'text-[#F5A623] bg-[#F5A623]/10',
  awaiting_confirmation: 'text-[#3b82f6] bg-[#3b82f6]/10',
  completed:             'text-[#22c55e] bg-[#22c55e]/10',
  cancelled:             'text-[#ef4444] bg-[#ef4444]/10',
}
const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending', processing: 'Processing',
  awaiting_confirmation: 'Awaiting Confirmation', completed: 'Completed', cancelled: 'Cancelled',
}

export function AdminTicketThread({
  ticket,
  messages,
  linkedOrder: initialLinkedOrder,
  currentAdminId,
}: {
  ticket: Ticket
  messages: SupportMessage[]
  linkedOrder: LinkedOrder
  currentAdminId: string
}) {
  const [text, setText] = useState('')
  const [isPending, startTransition] = useTransition()
  const [claimError, setClaimError] = useState('')
  const [linkedOrder, setLinkedOrder] = useState<LinkedOrder>(initialLinkedOrder)
  const [orderInput, setOrderInput] = useState('')
  const [linkError, setLinkError] = useState('')
  const [showLinkForm, setShowLinkForm] = useState(false)
  const [claimState, setClaimState] = useState<{
    claimedBy: string | null; claimedByName: string | null; claimExpiresAt: Date | null
  }>({
    claimedBy: ticket.claimedBy,
    claimedByName: ticket.claimedByName,
    claimExpiresAt: ticket.claimExpiresAt,
  })
  const bottomRef = useRef<HTMLDivElement>(null)
  const isClosed = ticket.status === 'closed'
  const isMine = claimState.claimedBy === currentAdminId
  const isClaimed = !!claimState.claimedBy && (
    !claimState.claimExpiresAt || new Date(claimState.claimExpiresAt) > new Date()
  )
  const isBlockedByOther = isClaimed && !isMine

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Auto-claim on open (if ticket is unclaimed and not closed)
  useEffect(() => {
    if (isClosed || isClaimed) return
    startTransition(async () => {
      try {
        await claimTicket(ticket.id)
        setClaimState({ claimedBy: currentAdminId, claimedByName: 'You', claimExpiresAt: new Date(Date.now() + 30 * 60 * 1000) })
      } catch {
        // failed silently — claim banner will show who owns it
      }
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Release claim on unmount (navigate away)
  useEffect(() => {
    if (isClosed) return
    return () => {
      // fire-and-forget — server action cannot be awaited in cleanup
      releaseClaim(ticket.id).catch(() => {})
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleClaim = () => {
    setClaimError('')
    startTransition(async () => {
      try {
        await claimTicket(ticket.id)
        setClaimState({ claimedBy: currentAdminId, claimedByName: 'You', claimExpiresAt: new Date(Date.now() + 30 * 60 * 1000) })
      } catch (e) {
        setClaimError((e as Error).message)
      }
    })
  }

  const handleRelease = () => {
    startTransition(async () => {
      await releaseClaim(ticket.id)
      setClaimState({ claimedBy: null, claimedByName: null, claimExpiresAt: null })
    })
  }

  const handleReply = (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim() || isBlockedByOther || isClosed) return
    const msg = text.trim()
    setText('')
    startTransition(async () => {
      await adminReplyToTicket(ticket.id, msg)
      // Refresh claim TTL silently
      await refreshClaim(ticket.id)
    })
  }

  const handleStatusChange = (newStatus: string) => {
    if (isClosed) return
    startTransition(async () => {
      try {
        await updateTicketStatus(ticket.id, newStatus)
      } catch (e) {
        setClaimError((e as Error).message)
      }
    })
  }

  const handleLink = (e: React.FormEvent) => {
    e.preventDefault()
    if (!orderInput.trim()) return
    setLinkError('')
    startTransition(async () => {
      try {
        await linkOrderToTicket(ticket.id, orderInput.trim())
        // Optimistic: refetch by navigating — or just prompt refresh
        setShowLinkForm(false)
        setOrderInput('')
        // Page will revalidate via server action; router.refresh() would work but
        // we keep the full ticket in RSC, so a hard refresh is cleanest here.
        window.location.reload()
      } catch (e) {
        setLinkError((e as Error).message)
      }
    })
  }

  const handleUnlink = () => {
    startTransition(async () => {
      try {
        await unlinkOrderFromTicket(ticket.id)
        setLinkedOrder(null)
      } catch (e) {
        setLinkError((e as Error).message)
      }
    })
  }

  return (
    <div className="max-w-3xl flex flex-col" style={{ height: 'calc(100vh - 8rem)' }}>
      {/* Header */}
      <div className="shrink-0 mb-4">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <Link href="/admin/support" className="text-muted-foreground hover:text-foreground transition-colors shrink-0">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"/></svg>
            </Link>
            <h2 className="text-foreground font-bold text-lg truncate">{ticket.subject}</h2>
          </div>
          <span className={`shrink-0 text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_COLORS[ticket.status] ?? STATUS_COLORS.open}`}>
            {STATUS_LABELS[ticket.status] ?? ticket.status}
          </span>
        </div>
        <p className="text-muted-foreground text-xs ml-6">
          From <span className="text-foreground">{ticket.userName ?? 'Unknown'}</span> · {ticket.userEmail}
        </p>

        {/* Claim banner */}
        {!isClosed && (
          <div className={`mt-3 ml-6 flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-xs border ${
            isMine
              ? 'border-[#22c55e]/25 bg-[#22c55e]/5 text-[#22c55e]'
              : isBlockedByOther
              ? 'border-[#ef4444]/25 bg-[#ef4444]/5 text-[#ef4444]'
              : 'border-border bg-secondary text-muted-foreground'
          }`}>
            <span className="flex items-center gap-2">
              <span className={`w-1.5 h-1.5 rounded-full ${isMine ? 'bg-[#22c55e]' : isBlockedByOther ? 'bg-[#ef4444]' : 'bg-muted-foreground'}`} />
              {isMine
                ? 'Claimed by you — others cannot reply while you hold this ticket.'
                : isBlockedByOther
                ? `Claimed by ${claimState.claimedByName}. You cannot reply while they hold this ticket.`
                : 'Unclaimed — click to claim before replying.'}
            </span>
            {isMine && (
              <button
                onClick={handleRelease}
                disabled={isPending}
                className="text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors shrink-0"
              >
                Release
              </button>
            )}
            {!isClaimed && !isMine && (
              <button
                onClick={handleClaim}
                disabled={isPending}
                className="text-[#F5A623] hover:text-[#d9921e] font-semibold shrink-0 transition-colors"
              >
                Claim
              </button>
            )}
          </div>
        )}

        {/* Closed notice */}
        {isClosed && (
          <div className="mt-3 ml-6 flex items-center gap-2 rounded-lg px-3 py-2 text-xs border border-border bg-secondary text-muted-foreground">
            <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"/></svg>
            Closed by <span className="text-foreground ml-1">{ticket.closedByName ?? 'admin'}</span>
            {ticket.closedAt && <span className="ml-1">· {new Date(ticket.closedAt).toLocaleDateString()}</span>}
            <span className="ml-1 text-muted-foreground/60">· This ticket is permanently closed and cannot be reopened.</span>
          </div>
        )}

        {claimError && (
          <p className="mt-2 ml-6 text-xs text-[#ef4444]">{claimError}</p>
        )}

        {/* Controls */}
        {!isClosed && (
          <div className="flex flex-wrap gap-2 mt-3 ml-6">
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground text-xs">Status:</span>
              <select
                defaultValue={ticket.status}
                onChange={e => handleStatusChange(e.target.value)}
                disabled={isBlockedByOther || isPending}
                className="bg-card border border-border text-foreground text-xs rounded-md px-2 py-1.5 focus:outline-none focus:border-[#F5A623]/40 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {STATUS_OPTIONS.map(s => (
                  <option key={s} value={s}>{STATUS_OPTIONS_LABELS[s] ?? s}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground text-xs">Priority:</span>
              <select
                defaultValue={ticket.priority}
                onChange={e => startTransition(() => updateTicketPriority(ticket.id, e.target.value))}
                disabled={isBlockedByOther || isPending}
                className="bg-card border border-border text-xs rounded-md px-2 py-1.5 focus:outline-none focus:border-[#F5A623]/40 disabled:opacity-50 disabled:cursor-not-allowed capitalize"
                style={{ color: PRIORITY_COLORS[ticket.priority] ?? 'var(--muted-foreground)' }}
              >
                {PRIORITY_OPTIONS.map(p => <option key={p} value={p} className="text-foreground">{p}</option>)}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Linked Order panel */}
      <div className="shrink-0 mb-3">
        <div className="border border-border rounded-xl bg-card overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
            <div className="flex items-center gap-2">
              <svg className="w-3.5 h-3.5 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244"/></svg>
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Linked Order</span>
            </div>
            {!isClosed && isMine && !linkedOrder && (
              <button
                onClick={() => setShowLinkForm(v => !v)}
                className="text-xs text-[#F5A623] hover:text-[#d9921e] font-medium transition-colors"
              >
                {showLinkForm ? 'Cancel' : '+ Link order'}
              </button>
            )}
            {!isClosed && isMine && linkedOrder && (
              <button
                onClick={handleUnlink}
                disabled={isPending}
                className="text-xs text-muted-foreground hover:text-[#ef4444] transition-colors disabled:opacity-50"
              >
                Unlink
              </button>
            )}
          </div>

          {/* Link form */}
          {showLinkForm && !linkedOrder && (
            <form onSubmit={handleLink} className="px-4 py-3 flex gap-2 items-center border-b border-border">
              <input
                value={orderInput}
                onChange={e => { setOrderInput(e.target.value.toUpperCase()); setLinkError('') }}
                placeholder="Enter order number e.g. ORD-ABC123"
                className="flex-1 bg-secondary border border-border rounded-lg px-3 py-2 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623]/40"
              />
              <button
                type="submit"
                disabled={isPending || !orderInput.trim()}
                className="bg-[#F5A623] text-[#080808] text-xs font-semibold px-4 py-2 rounded-lg hover:bg-[#d9921e] disabled:opacity-50 transition-colors shrink-0"
              >
                Link
              </button>
            </form>
          )}
          {linkError && <p className="px-4 pb-2 text-xs text-[#ef4444]">{linkError}</p>}

          {/* Linked order card */}
          {linkedOrder ? (
            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${linkedOrder.type === 'buy' ? 'bg-[#22c55e]/10 text-[#22c55e]' : 'bg-[#3b82f6]/10 text-[#3b82f6]'}`}>
                  {linkedOrder.type === 'buy' ? 'B' : 'S'}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-foreground text-sm font-semibold font-mono">{linkedOrder.orderNumber}</span>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${ORDER_STATUS_COLORS[linkedOrder.status] ?? 'text-muted-foreground bg-secondary'}`}>
                      {ORDER_STATUS_LABELS[linkedOrder.status] ?? linkedOrder.status}
                    </span>
                  </div>
                  <p className="text-muted-foreground text-xs mt-0.5">
                    {linkedOrder.assetAmount} {linkedOrder.assetSymbol} · {Number(linkedOrder.fiatAmount).toLocaleString()} {linkedOrder.currency}
                    {linkedOrder.claimedByName && <span className="ml-2 opacity-60">— handled by {linkedOrder.claimedByName}</span>}
                  </p>
                </div>
              </div>
              <Link
                href={`/admin/orders/${linkedOrder.id}`}
                className="shrink-0 text-xs text-[#F5A623] hover:text-[#d9921e] font-medium transition-colors whitespace-nowrap"
              >
                View order →
              </Link>
            </div>
          ) : (
            <p className="px-4 py-3 text-xs text-muted-foreground">
              {isClosed ? 'No order was linked to this ticket.' : 'No order linked yet. Link an order by number to give context to the payment admin.'}
            </p>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1 mb-4">
        {messages.map(msg => {
          const isSupport = msg.senderRole === 'support'
          return (
            <div key={msg.id} className={`flex ${isSupport ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-xl px-4 py-3 ${isSupport ? 'bg-[#F5A623]/10 border border-[#F5A623]/15' : 'bg-card border border-border'}`}>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className={`text-xs font-semibold ${isSupport ? 'text-[#F5A623]' : 'text-muted-foreground'}`}>
                    {isSupport ? 'Support' : (ticket.userName ?? 'Customer')}
                  </span>
                  <span className="text-muted-foreground/70 text-xs">{formatTime(msg.createdAt)}</span>
                </div>
                <p className="text-foreground text-sm leading-relaxed whitespace-pre-wrap">{msg.message}</p>
              </div>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>

      {/* Reply box */}
      {isClosed ? (
        <div className="shrink-0 text-center py-4 text-muted-foreground text-sm border-t border-border">
          This ticket is permanently closed.
        </div>
      ) : isBlockedByOther ? (
        <div className="shrink-0 text-center py-4 text-muted-foreground text-sm border-t border-border">
          Claimed by <span className="text-foreground">{claimState.claimedByName}</span> — you cannot reply while they hold this ticket.
        </div>
      ) : (
        <form onSubmit={handleReply} className="shrink-0 flex gap-2 border-t border-border pt-4">
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) handleReply(e) }}
            rows={2}
            placeholder={isMine ? 'Reply to customer... (Enter to send)' : 'Claim this ticket to reply...'}
            disabled={!isMine && isClaimed}
            className="flex-1 bg-card border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:border-[#F5A623]/40 resize-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isPending || !text.trim() || (!isMine && isClaimed)}
            className="self-end bg-[#F5A623] text-[#080808] w-10 h-10 rounded-xl flex items-center justify-center hover:bg-[#d9921e] transition-colors disabled:opacity-40 shrink-0"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"/></svg>
          </button>
        </form>
      )}
    </div>
  )
}
