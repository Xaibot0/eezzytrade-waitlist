import PusherServer from 'pusher'
import PusherClient from 'pusher-js'

// ─── Server-side Pusher (trigger events from server actions / API routes) ────
export const pusherServer = new PusherServer({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.PUSHER_CLUSTER!,
  useTLS: true,
})

// ─── Client-side Pusher singleton ────────────────────────────────────────────
// NEXT_PUBLIC_ vars are optional — fall back to server vars at build time
// (works because this file is only imported by client components at runtime)
let _pusherClient: PusherClient | null = null

export function getPusherClient(): PusherClient | null {
  if (_pusherClient) return _pusherClient
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER
  if (!key || !cluster) return null
  _pusherClient = new PusherClient(key, { cluster })
  return _pusherClient
}

// ─── Channel + event name constants ──────────────────────────────────────────
export const PUSHER_CHANNELS = {
  adminGroupChat: 'admin-group-chat',
  orderChat: (orderId: string) => `order-chat-${orderId}`,
} as const

export const PUSHER_EVENTS = {
  newGroupMessage: 'new-group-message',
  newOrderMessage: 'new-order-message',
} as const
