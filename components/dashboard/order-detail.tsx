'use client'

import { useState, useEffect, useRef } from 'react'
import { OrderStatusBadge } from '@/components/ui/order-status-badge'
import type { Order, AdminPaymentAccount, UserPaymentMethod, ChatMessage, OrderStatus } from '@/lib/db/schema'
import { getPusherClient, PUSHER_CHANNELS, PUSHER_EVENTS } from '@/lib/pusher'

interface Props {
  order: Order
  adminAccount: AdminPaymentAccount | null
  userMethod: UserPaymentMethod | null
  messages: ChatMessage[]
  assetSymbol: string
  assetName: string
}

export function OrderDetail({ order, adminAccount, userMethod, messages: initialMessages, assetSymbol, assetName }: Props) {
  const [txId, setTxId] = useState('')
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState(initialMessages)
  const chatRef = useRef<HTMLDivElement>(null)

  // Auto-scroll on new messages
  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight
  }, [messages])

  // Pusher real-time subscription for this order's chat
  useEffect(() => {
    const pusher = getPusherClient()
    if (!pusher) return
    const channel = pusher.subscribe(PUSHER_CHANNELS.orderChat(order.id))
    channel.bind(PUSHER_EVENTS.newOrderMessage, (data: ChatMessage) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === data.id)) return prev
        return [...prev, data]
      })
    })
    return () => {
      channel.unbind_all()
      pusher.unsubscribe(PUSHER_CHANNELS.orderChat(order.id))
    }
  }, [order.id])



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

  const inputClass = 'w-full bg-card border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors'

  return (
    <div className="max-w-2xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-muted-foreground text-xs font-mono mb-1">{order.orderNumber}</p>
          <h2 className="text-2xl font-bold text-foreground capitalize">{order.type} Order</h2>
          <p className="text-muted-foreground text-xs mt-1">{new Date(order.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
        </div>
        <OrderStatusBadge status={order.status as OrderStatus} />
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
            ...(order.walletAddress ? [{ label: 'Wallet', value: order.walletAddress }] : []),
            ...(order.transactionId ? [{ label: 'Transaction ID', value: order.transactionId }] : []),
            ...(order.adminNote ? [{ label: 'Admin note', value: order.adminNote }] : []),
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between text-sm gap-4">
              <span className="text-muted-foreground shrink-0">{label}</span>
              <span className="text-foreground font-medium text-right break-all">{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Buy: show admin payment account */}
      {order.type === 'buy' && adminAccount && (
        <div className="bg-[#F5A623]/5 border border-[#F5A623]/20 rounded-lg p-5">
          <p className="text-[#F5A623] text-xs uppercase tracking-wider mb-3 font-semibold">Pay into this account</p>
          <div className="space-y-2">
            {[
              { label: 'Type', value: adminAccount.type.toUpperCase() },
              { label: 'Provider', value: adminAccount.provider ?? '—' },
              { label: 'Account name', value: adminAccount.accountName },
              { label: 'Account number', value: adminAccount.accountNumber },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between text-sm">
                <span className="text-muted-foreground">{label}</span>
                <span className={`font-medium ${label === 'Account number' ? 'text-[#F5A623] text-base tracking-widest font-bold' : 'text-foreground'}`}>{value}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sell: show user payout method */}
      {order.type === 'sell' && userMethod && (
        <div className="bg-[#22c55e]/5 border border-[#22c55e]/20 rounded-lg p-5">
          <p className="text-[#22c55e] text-xs uppercase tracking-wider mb-3 font-semibold">Your payout account</p>
          <div className="space-y-2">
            {[
              { label: 'Type', value: userMethod.type.toUpperCase() },
              { label: 'Provider', value: userMethod.provider ?? '—' },
              { label: 'Account name', value: userMethod.accountName },
              { label: 'Account number', value: userMethod.accountNumber },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between text-sm">
                <span className="text-muted-foreground">{label}</span>
                <span className="text-foreground font-medium">{value}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Blockchair transaction search (buy orders only) */}
      {order.type === 'buy' && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <img src="https://blockchair.com/favicon.ico" alt="Blockchair" className="w-4 h-4 rounded-sm" />
            <p className="text-foreground font-semibold text-sm">Verify your transaction</p>
          </div>
          <p className="text-muted-foreground text-xs leading-relaxed">
            In collaboration with Blockchair, search your transaction using a wallet address, transaction hash, or block number — across any chain or network.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Wallet address or transaction hash..."
              className={inputClass}
              value={txId}
              onChange={(e) => setTxId(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && txId.trim()) {
                  window.open(`https://blockchair.com/search?q=${encodeURIComponent(txId.trim())}`, '_blank')
                }
              }}
            />
            <button
              type="button"
              onClick={() => {
                if (txId.trim()) window.open(`https://blockchair.com/search?q=${encodeURIComponent(txId.trim())}`, '_blank')
              }}
              className="px-4 py-3 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors shrink-0"
            >
              Search
            </button>
          </div>
          <p className="text-muted-foreground/60 text-xs">Powered by <a href="https://blockchair.com" target="_blank" rel="noopener noreferrer" className="underline hover:text-muted-foreground">blockchair.com</a></p>
        </div>
      )}

      {/* Chat */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <p className="text-foreground font-semibold text-sm">Support Chat</p>
          <p className="text-muted-foreground text-xs">Order #{order.orderNumber}</p>
        </div>
        <div ref={chatRef} className="h-56 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <p className="text-muted-foreground text-xs text-center pt-4">No messages yet. Ask us anything about this order.</p>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.senderRole === 'customer' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[75%] rounded-lg px-3 py-2 text-sm ${
                  msg.senderRole === 'customer'
                    ? 'bg-[#F5A623]/10 text-foreground'
                    : 'bg-secondary text-foreground'
                }`}>
                  {msg.senderRole !== 'customer' && (
                    <p className="text-[#F5A623] text-xs font-medium mb-0.5 capitalize">{msg.senderRole}</p>
                  )}
                  <p>{msg.message}</p>
                  <p className="text-muted-foreground text-xs mt-1">{new Date(msg.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
            ))
          )}
        </div>
        <form onSubmit={handleSendMessage} className="flex gap-2 p-4 border-t border-border">
          <input
            type="text"
            placeholder="Type a message..."
            className="flex-1 bg-secondary border border-border text-foreground text-sm rounded-md px-3 py-2 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleSendMessage(e as any) }}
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
    </div>
  )
}
