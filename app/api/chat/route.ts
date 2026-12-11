import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { chatMessages, orders } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { headers } from 'next/headers'
import { pusherServer, PUSHER_CHANNELS, PUSHER_EVENTS } from '@/lib/pusher'

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { orderId, message } = await req.json()
  if (!orderId || !message?.trim()) return NextResponse.json({ error: 'Invalid' }, { status: 400 })

  const role = (session.user as { role?: string }).role ?? 'customer'

  // Validate order access
  if (role === 'customer') {
    const [order] = await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.userId, session.user.id))).limit(1)
    if (!order) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const msg = {
    id: randomUUID(),
    orderId,
    senderId: session.user.id,
    senderRole: role,
    message: message.trim(),
    isRead: false,
    createdAt: new Date(),
  }

  await db.insert(chatMessages).values(msg)

  // Trigger real-time event — fire-and-forget, don't block the response
  pusherServer
    .trigger(PUSHER_CHANNELS.orderChat(orderId), PUSHER_EVENTS.newOrderMessage, msg)
    .catch(() => {/* non-fatal */})

  return NextResponse.json(msg)
}
