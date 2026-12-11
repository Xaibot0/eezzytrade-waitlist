'use server'

import { randomUUID } from 'crypto'
import { desc } from 'drizzle-orm'
import { db } from '@/lib/db'
import { adminGroupChat } from '@/lib/db/schema'
import { requireRole } from '@/lib/utils-auth'
import { pusherServer, PUSHER_CHANNELS, PUSHER_EVENTS } from '@/lib/pusher'

const ALL_ADMIN_ROLES = ['support', 'kyc_validator', 'reconciliation_admin', 'payments_admin', 'admin', 'super_admin'] as const

export async function getAdminGroupMessages(limit = 80) {
  await requireRole([...ALL_ADMIN_ROLES])
  return db
    .select()
    .from(adminGroupChat)
    .orderBy(desc(adminGroupChat.createdAt))
    .limit(limit)
    .then(rows => rows.reverse()) // oldest first for display
}

export async function sendAdminGroupMessage(message: string) {
  const sender = await requireRole([...ALL_ADMIN_ROLES])
  const trimmed = message.trim()
  if (!trimmed || trimmed.length > 2000) throw new Error('Invalid message')

  const row = {
    id: randomUUID(),
    senderId: sender.id,
    senderName: (sender as { name?: string }).name ?? 'Admin',
    senderRole: (sender as { role?: string }).role ?? 'admin',
    message: trimmed,
    createdAt: new Date(),
  }
  await db.insert(adminGroupChat).values(row)

  // Trigger real-time event to all subscribed admins — fire-and-forget
  pusherServer
    .trigger(PUSHER_CHANNELS.adminGroupChat, PUSHER_EVENTS.newGroupMessage, row)
    .catch(() => {/* non-fatal */})

  return row
}
