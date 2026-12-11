'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { updateOrderStatus, claimOrder, releaseOrderClaim, resetOrderToPending } from '@/app/actions/admin'
import { OrderStatusBadge } from '@/components/ui/order-status-badge'
import type { OrderStatus, AdminPaymentAccount, UserPaymentMethod, ChatMessage, AdminActivityLog } from '@/lib/db/schema'
import { formatDateTime, formatTime } from '@/lib/utils'
import Link from 'next/link'
import { getPusherClient, PUSHER_CHANNELS, PUSHER_EVENTS } from '@/lib/pusher'

function proofSrc(pathname: string) {
  if (/^https?:\/\//.test(pathname)) return pathname
  return `/api/proof-file?pathname=${encodeURIComponent(pathname)}`
}

function ProofPreview({ pathname, alt }: { pathname: string; alt: string }) {
  const [failed, setFailed] = useState(false)
  const src = proofSrc(pathname)
  const isPdf = pathname.toLowerCase().endsWith('.pdf')

  return (
    <a href={src} target="_blank" rel="noopener noreferrer" className="block group">
      {isPdf || failed ? (
        <div className="flex items-center justify-center rounded-lg border border-border bg-sidebar px-4 py-8 text-sm text-muted-foreground group-hover:border-[#F5A623]/40 transition-colors">
          {isPdf ? 'PDF receipt — tap to open' : 'Preview unavailable — tap to open file'}
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          className="w-full max-h-72 object-contain rounded-lg border border-border group-hover:border-[#F5A623]/40 transition-colors bg-sidebar"
        />
      )}
      <p className="text-muted-foreground text-xs mt-1.5 text-center group-hover:text-[#F5A623] transition-colors">Click to open full image</p>
    </a>
  )
}

type AdminOrder = {
  id: string; orderNumber: string; userId: string; assetId: string; type: string
  assetAmount: string; fiatAmount: string; rate: string; currency: string; status: string
  walletAddress: string | null; network: string | null; adminPaymentAccountId: string | null
  userPaymentMethodId: string | null; paymentProofUrl: string | null; transactionId: string | null
  adminNote: string | null; assignedTo: string | null; completedAt: Date | null
  claimedBy: string | null; claimedByName: string | null
  claimedAt: Date | null; claimExpiresAt: Date | null
  createdAt: Date; updatedAt: Date; userName: string | null; userEmail: string | null
}

type LinkedTicket = {
  id: string; subject: string; status: string; priority: string
  claimedByName: string | null; claimExpiresAt: Date | null
  createdAt: Date; updatedAt: Date
}

interface Props {
  order: AdminOrder
  messages: ChatMessage[]
  userPaymentMethod: UserPaymentMethod | null
  adminAccount: AdminPaymentAccount | null
  assetSymbol: string
  assetName: string
  currentAdminId: string
  currentAdminRole: string
  resetLog: AdminActivityLog[]
  linkedTickets?: LinkedTicket[]
  readOnly?: boolean
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500) }}
      className="shrink-0 text-muted-foreground hover:text-[#F5A623] transition-colors"
      title="Copy"
    >
      {copied ? (
        <svg className="w-4 h-4 text-[#22c55e]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
      ) : (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
      )}
    </button>
  )
}

// Transitions available to payments_admin (forward-only)
const PAYMENTS_ADMIN_TRANSITIONS: Record<string, { label: string; value: string; color: string }[]> = {
  pending: [
    { label: 'Mark Processing', value: 'processing', color: 'bg-[#3b82f6] text-foreground' },
    { label: 'Cancel', value: 'cancelled', color: 'bg-[#ef444415] text-[#ef4444] border border-[#ef444430]' },
  ],
  processing: [
    { label: 'Awaiting Confirmation', value: 'awaiting_confirmation', color: 'bg-[#F5A623] text-[#080808]' },
    { label: 'Cancel', value: 'cancelled', color: 'bg-[#ef444415] text-[#ef4444] border border-[#ef444430]' },
  ],
  awaiting_confirmation: [
    { label: 'Mark Completed', value: 'completed', color: 'bg-[#22c55e] text-[#080808]' },
    { label: 'Cancel', value: 'cancelled', color: 'bg-[#ef444415] text-[#ef4444] border border-[#ef444430]' },
  ],
}

// Senior admin transitions — includes reset from completed/cancelled back to pending
const SENIOR_ADMIN_TRANSITIONS: Record<string, { label: string; value: string; color: string }[]> = {
  ...PAYMENTS_ADMIN_TRANSITIONS,
  completed: [
    { label: 'Reset to Pending', value: 'pending', color: 'bg-[#ef444415] text-[#ef4444] border border-[#ef444430]' },
  ],
  cancelled: [
    { label: 'Reset to Pending', value: 'pending', color: 'bg-[#ef444415] text-[#ef4444] border border-[#ef444430]' },
  ],
}

export function AdminOrderDetail({ order, messages: initialMessages, userPaymentMethod, adminAccount, assetSymbol, assetName, currentAdminId, currentAdminRole, resetLog, linkedTickets = [], readOnly = false }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [claimLoading, setClaimLoading] = useState(false)
  const [claimError, setClaimError] = useState<string | null>(null)
  // Reset-to-pending TOTP dialog state
  const [showResetDialog, setShowResetDialog] = useState(false)
  const [resetTotpCode, setResetTotpCode] = useState('')
  const [resetReason, setResetReason] = useState('')
  const [resetLoading, setResetLoading] = useState(false)
  const [resetError, setResetError] = useState<string | null>(null)
  const [adminNote, setAdminNote] = useState(order.adminNote ?? '')

  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState(initialMessages)

  const now = new Date()
  const isSeniorAdmin = ['admin', 'super_admin'].includes(currentAdminRole)
  const isTerminal = ['completed', 'cancelled'].includes(order.status)
  const claimActive = !!(order.claimedBy && order.claimExpiresAt && new Date(order.claimExpiresAt) > now)
  const isMyClaim = claimActive && order.claimedBy === currentAdminId
  const isLockedByOther = claimActive && order.claimedBy !== currentAdminId

  // Determine which transitions this admin can perform
  const transitionMap = isSeniorAdmin ? SENIOR_ADMIN_TRANSITIONS : PAYMENTS_ADMIN_TRANSITIONS
  const nextStatuses = readOnly || isLockedByOther ? [] : (transitionMap[order.status] ?? [])

  const handleReset = async () => {
    if (!resetTotpCode || resetTotpCode.length !== 6) {
      setResetError('Enter your 6-digit authenticator code.')
      return
    }
    setResetLoading(true)
    setResetError(null)
    const result = await resetOrderToPending(order.id, resetTotpCode, resetReason)
    if (!result.ok) {
      setResetError(result.error ?? 'Reset failed.')
      setResetLoading(false)
      return
    }
    setShowResetDialog(false)
    setResetTotpCode('')
    setResetReason('')
    setResetLoading(false)
    router.refresh()
  }

  const handleClaim = async () => {
    setClaimLoading(true)
    setClaimError(null)
    try {
      await claimOrder(order.id)
      router.refresh()
    } catch (e: unknown) {
      setClaimError(e instanceof Error ? e.message : 'Failed to claim order.')
    } finally {
      setClaimLoading(false)
    }
  }

  const handleRelease = async () => {
    setClaimLoading(true)
    setClaimError(null)
    try {
      await releaseOrderClaim(order.id)
      router.refresh()
    } catch (e: unknown) {
      setClaimError(e instanceof Error ? e.message : 'Failed to release claim.')
    } finally {
      setClaimLoading(false)
    }
  }
  const chatRef = useRef<HTMLDivElement>(null)

  // Auto-refresh when the claim expires so the UI reflects the new state.
  // Guard with a mounted flag so router.refresh() is never called before the
  // Next.js router has fully initialised (prevents "dispatched before initialization").
  useEffect(() => {
    if (!order.claimExpiresAt) return
    const ms = new Date(order.claimExpiresAt).getTime() - Date.now()
    if (ms <= 0) return
    let mounted = true
    const timer = setTimeout(() => {
      if (mounted) router.refresh()
    }, ms)
    return () => {
      mounted = false
      clearTimeout(timer)
    }
  }, [order.claimExpiresAt, router])

  // Auto-scroll on new messages
  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight
  }, [messages])

  // Pusher real-time subscription for this order's chat channel
  useEffect(() => {
    const pusher = getPusherClient()
    if (!pusher) return
    const channel = pusher.subscribe(PUSHER_CHANNELS.orderChat(order.id))
    channel.bind(PUSHER_EVENTS.newOrderMessage, (data: ChatMessage) => {
      setMessages((prev) => {
        // Deduplicate in case the sender already appended optimistically
        if (prev.some((m) => m.id === data.id)) return prev
        return [...prev, data]
      })
    })
    return () => {
      channel.unbind_all()
      pusher.unsubscribe(PUSHER_CHANNELS.orderChat(order.id))
    }
  }, [order.id])

  const handleStatusUpdate = async (newStatus: string) => {
    setLoading(true)
    setClaimError(null)
    try {
      await updateOrderStatus(order.id, newStatus, adminNote || undefined)
      router.refresh()
    } catch (e: unknown) {
      setClaimError(e instanceof Error ? e.message : 'Failed to update status.')
    } finally {
      setLoading(false)
    }
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim()) return
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: order.id, message }),
    })
    if (res.ok) {
      const newMsg = await res.json()
      setMessages((prev) => [...prev, newMsg])
      setMessage('')
    }
  }

  const inputClass = 'w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors'

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <Link href="/admin/orders" className="text-muted-foreground text-xs hover:text-muted-foreground transition-colors mb-2 inline-block">
            ← Back to orders
          </Link>
          <p className="text-muted-foreground text-xs font-mono mb-1">{order.orderNumber}</p>
          <h2 className="text-2xl font-bold text-foreground capitalize">{order.type} Order</h2>
          <p className="text-muted-foreground text-xs mt-1">{formatDateTime(order.createdAt)}</p>
        </div>
        <OrderStatusBadge status={order.status as OrderStatus} />
      </div>

      {/* Claim banner */}
      {!isTerminal && (
        <div className={`rounded-lg border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
          isLockedByOther
            ? 'bg-[#ef4444]/5 border-[#ef4444]/20'
            : isMyClaim
            ? 'bg-[#F5A623]/5 border-[#F5A623]/20'
            : 'bg-card border-border'
        }`}>
          <div className="flex items-center gap-3">
            <span className={`w-2 h-2 rounded-full shrink-0 ${isLockedByOther ? 'bg-[#ef4444] animate-pulse' : isMyClaim ? 'bg-[#F5A623] animate-pulse' : 'bg-muted-foreground'}`} />
            <div>
              {isLockedByOther ? (
                <>
                  <p className="text-[#ef4444] text-sm font-semibold">Locked — being processed by {order.claimedByName ?? 'another admin'}</p>
                  <p className="text-muted-foreground text-xs">Claim expires {order.claimExpiresAt ? new Date(order.claimExpiresAt).toLocaleTimeString() : '—'}</p>
                </>
              ) : isMyClaim ? (
                <>
                  <p className="text-[#F5A623] text-sm font-semibold">You have claimed this order</p>
                  <p className="text-muted-foreground text-xs">Claim expires {order.claimExpiresAt ? new Date(order.claimExpiresAt).toLocaleTimeString() : '—'} — auto-released if you leave</p>
                </>
              ) : (
                <>
                  <p className="text-foreground text-sm font-semibold">Unclaimed</p>
                  <p className="text-muted-foreground text-xs">Claim this order to process it and prevent duplicate processing</p>
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {claimError && <p className="text-[#ef4444] text-xs">{claimError}</p>}
            {isMyClaim ? (
              <button
                onClick={handleRelease}
                disabled={claimLoading}
                className="px-4 py-2 text-xs font-semibold rounded-md bg-card border border-border text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
              >
                {claimLoading ? 'Releasing...' : 'Release claim'}
              </button>
            ) : isLockedByOther && isSeniorAdmin ? (
              <button
                onClick={handleRelease}
                disabled={claimLoading}
                className="px-4 py-2 text-xs font-semibold rounded-md bg-[#ef444415] border border-[#ef444430] text-[#ef4444] hover:bg-[#ef444425] transition-colors disabled:opacity-50"
              >
                {claimLoading ? 'Overriding...' : 'Override & Release'}
              </button>
            ) : !isLockedByOther ? (
              <button
                onClick={handleClaim}
                disabled={claimLoading}
                className="px-4 py-2 text-xs font-semibold rounded-md bg-[#F5A623] text-[#080808] hover:bg-[#d9921e] transition-colors disabled:opacity-50"
              >
                {claimLoading ? 'Claiming...' : 'Claim order'}
              </button>
            ) : null}
          </div>
        </div>
      )}

      {/* Customer info */}
      <div className="bg-card border border-border rounded-lg p-5">
        <p className="text-muted-foreground text-xs uppercase tracking-wider mb-3">Customer</p>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#F5A623]/10 border border-[#F5A623]/20 flex items-center justify-center text-[#F5A623] font-bold text-sm">
            {(order.userName ?? '?').charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="text-foreground font-medium text-sm">{order.userName ?? 'Unknown'}</p>
            <p className="text-muted-foreground text-xs">{order.userEmail ?? ''}</p>
          </div>
        </div>
      </div>

      {/* Order details */}
      <div className="bg-card border border-border rounded-lg p-5">
        <p className="text-muted-foreground text-xs uppercase tracking-wider mb-4">Order Details</p>
        <div className="space-y-3">
          {[
            { label: 'Asset', value: `${assetSymbol}${assetName ? ` — ${assetName}` : ''} (${order.network ?? '—'})` },
            { label: 'Amount', value: `${Number(order.assetAmount).toFixed(8)} ${assetSymbol}` },
            { label: 'Fiat amount', value: `GHS ${Number(order.fiatAmount).toLocaleString()}` },
            { label: 'Rate', value: `GHS ${Number(order.rate).toLocaleString()}` },
            ...(order.walletAddress ? [{ label: order.type === 'buy' ? 'Customer wallet (send to)' : 'Customer wallet (sent from)', value: order.walletAddress }] : []),
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between text-sm gap-4">
              <span className="text-muted-foreground shrink-0">{label}</span>
              <span className="text-foreground font-medium text-right break-all">{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Payout method (sell orders) */}
      {order.type === 'sell' && userPaymentMethod && (
        <div className="bg-[#22c55e]/5 border border-[#22c55e]/20 rounded-lg p-5">
          <p className="text-[#22c55e] text-xs uppercase tracking-wider mb-3 font-semibold">Send payout to</p>
          <div className="space-y-2">
            {[
              { label: 'Type', value: userPaymentMethod.type.toUpperCase() },
              { label: 'Provider', value: userPaymentMethod.provider ?? '—' },
              { label: 'Account name', value: userPaymentMethod.accountName },
              { label: 'Account number', value: userPaymentMethod.accountNumber },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between text-sm">
                <span className="text-muted-foreground">{label}</span>
                <span className={`font-medium ${label === 'Account number' ? 'text-[#22c55e] text-base tracking-widest font-bold' : 'text-foreground'}`}>{value}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Proof of transfer — sell orders only */}
      {order.type === 'sell' && (order.transactionId || order.paymentProofUrl) && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-4">
          <p className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">Proof of Transfer</p>

          {order.transactionId && (
            <div className="space-y-1">
              <p className="text-muted-foreground text-xs">Transaction / Hash ID</p>
              <div className="flex items-center gap-2 bg-sidebar border border-border rounded-md px-3 py-2">
                <span className="text-[#F5A623] font-mono text-sm break-all flex-1">{order.transactionId}</span>
                <CopyButton value={order.transactionId} />
              </div>
            </div>
          )}

          {order.paymentProofUrl && (
            <div className="space-y-2">
              <p className="text-muted-foreground text-xs">Screenshot / Proof</p>
              <ProofPreview pathname={order.paymentProofUrl} alt="Payment proof" />
            </div>
          )}
        </div>
      )}

      {/* Admin payment account (buy orders) */}
      {order.type === 'buy' && adminAccount && (
        <div className="bg-[#F5A623]/5 border border-[#F5A623]/20 rounded-lg p-5">
          <p className="text-[#F5A623] text-xs uppercase tracking-wider mb-3 font-semibold">Customer pays into</p>
          <div className="space-y-2">
            {[
              { label: 'Type', value: adminAccount.type.toUpperCase() },
              { label: 'Provider', value: adminAccount.provider ?? '—' },
              { label: 'Account name', value: adminAccount.accountName },
              { label: 'Account number', value: adminAccount.accountNumber },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between text-sm">
                <span className="text-muted-foreground">{label}</span>
                <span className="text-foreground font-medium">{value}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payment proof — buy orders (customer paid GHS, uploaded receipt + tx ID) */}
      {order.type === 'buy' && (order.transactionId || order.paymentProofUrl) && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-4">
          <p className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">Payment Proof</p>

          {order.transactionId && (
            <div className="space-y-1">
              <p className="text-muted-foreground text-xs">Transaction / Reference ID</p>
              <div className="flex items-center gap-2 bg-sidebar border border-border rounded-md px-3 py-2">
                <span className="text-[#F5A623] font-mono text-sm break-all flex-1">{order.transactionId}</span>
                <CopyButton value={order.transactionId} />
              </div>
            </div>
          )}

          {order.paymentProofUrl && (
            <div className="space-y-2">
              <p className="text-muted-foreground text-xs">Payment Receipt</p>
              <ProofPreview pathname={order.paymentProofUrl} alt="Payment receipt" />
            </div>
          )}
        </div>
      )}



      {/* Status actions */}
      {nextStatuses.length > 0 && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-4">
          <p className="text-foreground font-semibold text-sm">Update Order Status</p>
          <div>
            <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Admin note (optional)</label>
            <textarea
              className={inputClass + ' resize-none'}
              rows={2}
              placeholder="Add a note visible to the customer..."
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {nextStatuses.map((s) => (
              <button
                key={s.value}
                onClick={() => s.value === 'pending' ? setShowResetDialog(true) : handleStatusUpdate(s.value)}
                disabled={loading}
                className={`px-5 py-2.5 rounded-md text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${s.color}`}
              >
                {loading ? 'Updating...' : s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Support Chat */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <p className="text-foreground font-semibold text-sm">Support Chat</p>
          <p className="text-muted-foreground text-xs">Communicate with the customer about this order.</p>
        </div>
        <div ref={chatRef} className="h-64 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <p className="text-muted-foreground text-xs text-center pt-6">No messages yet.</p>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.senderRole === 'customer' ? 'justify-start' : 'justify-end'}`}>
                <div className={`max-w-[75%] rounded-lg px-3 py-2 text-sm ${
                  msg.senderRole === 'customer'
                    ? 'bg-secondary text-foreground'
                    : 'bg-[#F5A623]/10 text-foreground'
                }`}>
                  {msg.senderRole === 'customer' && (
                    <p className="text-muted-foreground text-xs font-medium mb-0.5">Customer</p>
                  )}
                  {msg.senderRole !== 'customer' && (
                    <p className="text-[#F5A623] text-xs font-medium mb-0.5 capitalize">{msg.senderRole.replace('_', ' ')}</p>
                  )}
                  <p>{msg.message}</p>
                  <p className="text-muted-foreground text-xs mt-1">{formatTime(msg.createdAt)}</p>
                </div>
              </div>
            ))
          )}
        </div>
        <form onSubmit={handleSendMessage} className="flex gap-2 p-4 border-t border-border">
          <input
            type="text"
            placeholder="Reply to customer..."
            className="flex-1 bg-sidebar border border-border text-foreground text-sm rounded-md px-3 py-2 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.shiftKey === false) handleSendMessage(e as any)
            }}
          />
          <button
            type="submit"
            disabled={!message.trim()}
            className="px-4 py-2 bg-[#F5A623] text-[#080808] text-sm font-semibold rounded-md hover:bg-[#d9921e] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Send
          </button>
        </form>
      </div>

      {/* Support tickets linked to this order */}
      {linkedTickets.length > 0 && (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center gap-2">
            <svg className="w-4 h-4 text-[#3b82f6] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M8.625 9.75a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 01.778-.332 48.294 48.294 0 005.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z"/></svg>
            <p className="text-foreground font-semibold text-sm">Support Tickets</p>
            <span className="ml-auto text-xs text-muted-foreground">{linkedTickets.length} ticket{linkedTickets.length !== 1 ? 's' : ''}</span>
          </div>
          <div className="divide-y divide-border">
            {linkedTickets.map(t => {
              const statusColors: Record<string, string> = {
                open: 'text-[#3b82f6] bg-[#3b82f6]/10',
                in_progress: 'text-[#F5A623] bg-[#F5A623]/10',
                resolved: 'text-[#22c55e] bg-[#22c55e]/10',
                closed: 'text-muted-foreground bg-secondary',
              }
              const statusLabels: Record<string, string> = {
                open: 'Open', in_progress: 'In Progress', resolved: 'Resolved', closed: 'Closed',
              }
              const priorityColors: Record<string, string> = {
                low: 'text-muted-foreground', normal: 'text-muted-foreground',
                high: 'text-[#F5A623]', urgent: 'text-[#ef4444]',
              }
              return (
                <div key={t.id} className="px-5 py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-foreground text-sm font-medium truncate">{t.subject}</span>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${statusColors[t.status] ?? 'text-muted-foreground bg-secondary'}`}>
                          {statusLabels[t.status] ?? t.status}
                        </span>
                        <span className={`text-xs capitalize shrink-0 ${priorityColors[t.priority] ?? 'text-muted-foreground'}`}>
                          {t.priority}
                        </span>
                      </div>
                      <p className="text-muted-foreground text-xs mt-0.5">
                        {t.claimedByName
                          ? <span>Handled by <span className="text-foreground">{t.claimedByName}</span></span>
                          : <span>Unclaimed</span>}
                        {' · '}Updated {new Date(t.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/admin/support/${t.id}`}
                    className="shrink-0 text-xs text-[#F5A623] hover:text-[#d9921e] font-medium transition-colors whitespace-nowrap"
                  >
                    View thread →
                  </Link>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Reset history — admin / super_admin only */}
      {isSeniorAdmin && resetLog.length > 0 && (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center gap-2">
            <svg className="w-4 h-4 text-[#ef4444] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
            <p className="text-foreground font-semibold text-sm">Reset History</p>
            <span className="ml-auto text-xs text-muted-foreground">{resetLog.length} reset{resetLog.length !== 1 ? 's' : ''}</span>
          </div>
          <div className="divide-y divide-border">
            {resetLog.map((entry) => {
              const meta = entry.metadata ? JSON.parse(entry.metadata) as Record<string, unknown> : {}
              return (
                <div key={entry.id} className="px-5 py-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#ef4444] shrink-0" />
                      <span className="text-foreground text-sm font-medium">{entry.actorName}</span>
                      <span className="text-muted-foreground text-xs bg-sidebar border border-border px-1.5 py-0.5 rounded">{entry.actorRole}</span>
                    </div>
                    <span className="text-muted-foreground text-xs shrink-0">{new Date(entry.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-muted-foreground text-xs pl-4">
                    Reset from <span className="text-foreground font-medium">{String(meta.from ?? '?')}</span> to <span className="text-[#F5A623] font-medium">pending</span>
                  </p>
                  {meta.reason ? (
                    <p className="text-muted-foreground text-xs pl-4 italic">&ldquo;{String(meta.reason)}&rdquo;</p>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* TOTP confirmation dialog for Reset to Pending */}
      {showResetDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-xl shadow-2xl w-full max-w-sm p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#ef4444]/10 border border-[#ef4444]/20 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5 text-[#ef4444]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" /></svg>
              </div>
              <div>
                <p className="text-foreground font-semibold text-sm">Confirm reset to pending</p>
                <p className="text-muted-foreground text-xs mt-0.5">Order <span className="font-mono">{order.orderNumber}</span> will be moved from <span className="font-medium">{order.status}</span> back to pending. This action is logged.</p>
              </div>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Reason</label>
                <input
                  type="text"
                  placeholder="Why is this being reset? (required)"
                  className="w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-3 py-2.5 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors"
                  value={resetReason}
                  onChange={(e) => setResetReason(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">2FA Code (Authenticator)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  placeholder="000000"
                  className="w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-3 py-2.5 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors font-mono tracking-widest text-center"
                  value={resetTotpCode}
                  onChange={(e) => setResetTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleReset() }}
                />
              </div>
              {resetError && <p className="text-[#ef4444] text-xs">{resetError}</p>}
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => { setShowResetDialog(false); setResetTotpCode(''); setResetReason(''); setResetError(null) }}
                disabled={resetLoading}
                className="flex-1 px-4 py-2.5 text-sm font-semibold rounded-md bg-sidebar border border-border text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleReset}
                disabled={resetLoading || resetTotpCode.length !== 6 || !resetReason.trim()}
                className="flex-1 px-4 py-2.5 text-sm font-semibold rounded-md bg-[#ef4444] text-white hover:bg-[#dc2626] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {resetLoading ? 'Verifying...' : 'Confirm reset'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
