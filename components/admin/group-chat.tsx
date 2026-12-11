'use client'

import { useState, useEffect, useRef } from 'react'
import { getAdminGroupMessages, sendAdminGroupMessage } from '@/app/actions/admin-group-chat'
import type { AdminGroupChat } from '@/lib/db/schema'
import { getPusherClient, PUSHER_CHANNELS, PUSHER_EVENTS } from '@/lib/pusher'

const ROLE_COLORS: Record<string, { dot: string; badge: string }> = {
  super_admin:          { dot: 'bg-[#F5A623]',  badge: 'text-[#F5A623] bg-[#F5A623]/10' },
  admin:                { dot: 'bg-[#3b82f6]',  badge: 'text-[#3b82f6] bg-[#3b82f6]/10' },
  payments_admin:       { dot: 'bg-[#f97316]',  badge: 'text-[#f97316] bg-[#f97316]/10' },
  support:              { dot: 'bg-[#22c55e]',  badge: 'text-[#22c55e] bg-[#22c55e]/10' },
  kyc_validator:        { dot: 'bg-[#a855f7]',  badge: 'text-[#a855f7] bg-[#a855f7]/10' },
  reconciliation_admin: { dot: 'bg-[#06b6d4]',  badge: 'text-[#06b6d4] bg-[#06b6d4]/10' },
}

const ROLE_LABELS: Record<string, string> = {
  super_admin:          'Super Admin',
  admin:                'Admin',
  payments_admin:       'Payments',
  support:              'Support',
  kyc_validator:        'KYC',
  reconciliation_admin: 'Recon',
}

function formatTime(d: Date | string) {
  const date = new Date(d)
  const now = new Date()
  const isToday = date.toDateString() === now.toDateString()
  if (isToday) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function isNewDay(a: Date | string, b: Date | string) {
  return new Date(a).toDateString() !== new Date(b).toDateString()
}

function DayDivider({ date }: { date: Date | string }) {
  const d = new Date(date)
  const now = new Date()
  const isToday = d.toDateString() === now.toDateString()
  const label = isToday
    ? 'Today'
    : d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })
  return (
    <div className="flex items-center gap-3 my-3">
      <div className="flex-1 h-px bg-secondary" />
      <span className="text-[10px] text-muted-foreground/50 uppercase tracking-widest font-medium px-2">{label}</span>
      <div className="flex-1 h-px bg-secondary" />
    </div>
  )
}

export function AdminGroupChatPanel({
  currentUserId,
  currentUserName,
  currentUserRole,
  onClose,
  onUnreadChange,
}: {
  currentUserId: string
  currentUserName: string
  currentUserRole: string
  onClose: () => void
  onUnreadChange?: (count: number) => void
}) {
  const [messages, setMessages] = useState<AdminGroupChat[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const lastSeenRef = useRef<string | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  // Initial load
  useEffect(() => {
    getAdminGroupMessages(80)
      .then((rows) => {
        setMessages(rows)
        if (rows.length > 0) lastSeenRef.current = rows[rows.length - 1].id
        onUnreadChange?.(0)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [onUnreadChange])

  // Pusher real-time subscription — replaces polling entirely
  useEffect(() => {
    const pusher = getPusherClient()
    if (!pusher) return
    const channel = pusher.subscribe(PUSHER_CHANNELS.adminGroupChat)
    channel.bind(PUSHER_EVENTS.newGroupMessage, (data: AdminGroupChat) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === data.id)) return prev
        return [...prev, data]
      })
      // If this message is from someone else, notify the trigger button
      if (data.senderId !== currentUserId) {
        onUnreadChange?.(1)
      }
    })
    return () => {
      channel.unbind_all()
      pusher.unsubscribe(PUSHER_CHANNELS.adminGroupChat)
    }
  }, [currentUserId, onUnreadChange])

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Focus input on open
  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 80)
  }, [])

  const handleSend = async () => {
    const trimmed = input.trim()
    if (!trimmed || sending) return
    setSending(true)
    setInput('')
    try {
      const row = await sendAdminGroupMessage(trimmed)
      setMessages(prev => [...prev, row as AdminGroupChat])
    } catch {
      setInput(trimmed)
    } finally {
      setSending(false)
      inputRef.current?.focus()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div
      ref={panelRef}
      className="fixed bottom-6 right-6 z-50 w-[360px] flex flex-col bg-sidebar border border-border rounded-2xl shadow-2xl shadow-black/60 overflow-hidden"
      style={{ height: '500px' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0 bg-card">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <div className="w-8 h-8 rounded-xl bg-[#F5A623]/10 border border-[#F5A623]/20 flex items-center justify-center">
              <ChatBubbleIcon className="w-4 h-4 text-[#F5A623]" />
            </div>
            {/* Online dot */}
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22c55e] border-2 border-border" />
          </div>
          <div>
            <p className="text-foreground text-[13px] font-semibold leading-none">Team Chat</p>
            <p className="text-muted-foreground text-[10px] mt-0.5">Admin group</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
        >
          <XIcon className="w-4 h-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-0.5 scrollbar-none">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="flex gap-1.5">
              {[0, 1, 2].map(i => (
                <div key={i} className="w-1.5 h-1.5 rounded-full bg-muted animate-pulse" style={{ animationDelay: `${i * 150}ms` }} />
              ))}
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2">
            <div className="w-10 h-10 rounded-2xl bg-[#F5A623]/10 border border-[#F5A623]/20 flex items-center justify-center">
              <ChatBubbleIcon className="w-5 h-5 text-[#F5A623]" />
            </div>
            <p className="text-muted-foreground/70 text-xs text-center">No messages yet.<br />Start the conversation.</p>
          </div>
        ) : (
          messages.map((msg, i) => {
            const isOwn = msg.senderId === currentUserId
            const prev = messages[i - 1]
            const showDay = !prev || isNewDay(prev.createdAt, msg.createdAt)
            const showHeader = !prev || prev.senderId !== msg.senderId || showDay
            const colors = ROLE_COLORS[msg.senderRole] ?? ROLE_COLORS.admin

            return (
              <div key={msg.id}>
                {showDay && <DayDivider date={msg.createdAt} />}
                <div className={`flex gap-2.5 ${isOwn ? 'flex-row-reverse' : 'flex-row'} ${showHeader ? 'mt-3' : 'mt-0.5'}`}>
                  {/* Avatar — only show on first message in a group */}
                  {showHeader ? (
                    <div className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-[11px] font-bold border ${isOwn ? 'bg-[#F5A623]/15 border-[#F5A623]/25 text-[#F5A623]' : `${colors.badge} border-transparent`}`}>
                      {msg.senderName.charAt(0).toUpperCase()}
                    </div>
                  ) : (
                    <div className="w-7 shrink-0" />
                  )}

                  <div className={`flex flex-col max-w-[75%] ${isOwn ? 'items-end' : 'items-start'}`}>
                    {showHeader && (
                      <div className={`flex items-center gap-1.5 mb-1 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
                        <span className="text-muted-foreground text-[11px] font-medium">{isOwn ? 'You' : msg.senderName}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${colors.badge}`}>
                          {ROLE_LABELS[msg.senderRole] ?? msg.senderRole}
                        </span>
                      </div>
                    )}
                    <div
                      className={`px-3 py-2 rounded-xl text-[13px] leading-relaxed break-words ${
                        isOwn
                          ? 'bg-[#F5A623]/15 text-foreground border border-[#F5A623]/15 rounded-tr-sm'
                          : 'bg-secondary text-muted-foreground border border-border rounded-tl-sm'
                      }`}
                    >
                      {msg.message}
                    </div>
                    <span className="text-muted-foreground/50 text-[10px] mt-0.5 px-0.5">{formatTime(msg.createdAt)}</span>
                  </div>
                </div>
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-border px-3 py-3 shrink-0 bg-sidebar">
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message the team..."
            rows={1}
            className="flex-1 bg-card border border-border rounded-xl px-3 py-2.5 text-[13px] text-foreground placeholder-[#3a3a3a] resize-none focus:outline-none focus:border-[#F5A623]/40 transition-colors leading-relaxed"
            style={{ maxHeight: '96px', overflowY: 'auto' }}
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!input.trim() || sending}
            className="w-9 h-9 rounded-xl bg-[#F5A623] flex items-center justify-center shrink-0 hover:bg-[#d9921e] disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150"
          >
            <SendIcon className="w-4 h-4 text-[#080808]" />
          </button>
        </div>
        <p className="text-muted-foreground/50 text-[10px] mt-1.5 px-0.5">Enter to send · Shift+Enter for new line</p>
      </div>
    </div>
  )
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function ChatBubbleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 01-.825-.242m9.345-8.334a2.126 2.126 0 00-.476-.095 48.64 48.64 0 00-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0011.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
    </svg>
  )
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  )
}

function SendIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
    </svg>
  )
}
