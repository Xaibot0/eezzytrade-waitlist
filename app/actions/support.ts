'use server'

import { db } from '@/lib/db'
import { supportTickets, supportMessages, notifications, orders, assets, user as userTable } from '@/lib/db/schema'
import { eq, desc, and, or, isNull, lt, sql } from 'drizzle-orm'
import { getUserId, requireRole } from '@/lib/utils-auth'
import { revalidatePath } from 'next/cache'
import { randomUUID } from 'crypto'
import {
  sendSupportReplyEmail,
  sendTicketOpenedEmail,
  sendAdminNewTicketAlert,
  sendTicketStatusEmail,
  sendAdminUserReplyAlert,
} from '@/lib/email'
import { getAdminAlertRecipients, SUPPORT_ALERT_ROLES } from '@/lib/admin-recipients'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'

// Claim expires after 30 minutes of inactivity — auto-releases the ticket
const CLAIM_TTL_MS = 30 * 60 * 1000

// ── User actions ──────────────────────────────────────────────────────────────

export async function createTicket(data: { subject: string; message: string }) {
  const userId = await getUserId()
  const ticketId = randomUUID()

  // Fetch user info for emails and notifications
  const [userRow] = await db
    .select({ name: userTable.name, email: userTable.email })
    .from(userTable)
    .where(eq(userTable.id, userId))
    .limit(1)

  await db.insert(supportTickets).values({
    id: ticketId,
    userId,
    subject: data.subject,
    status: 'open',
    priority: 'normal',
    updatedAt: new Date(),
  })

  await db.insert(supportMessages).values({
    id: randomUUID(),
    ticketId,
    senderId: userId,
    senderRole: 'customer',
    message: data.message,
  })

  // Dashboard notification for user
  await db.insert(notifications).values({
    id: randomUUID(),
    userId,
    title: 'Support ticket opened',
    message: `Your ticket "${data.subject}" has been received. We will get back to you shortly.`,
    type: 'info',
    ticketId,
  })

  // Fire-and-forget emails
  if (userRow?.email && userRow?.name) {
    sendTicketOpenedEmail({
      to: userRow.email,
      userName: userRow.name,
      subject: data.subject,
      ticketId,
      firstMessage: data.message,
    }).catch(() => {})
  }
  getAdminAlertRecipients(SUPPORT_ALERT_ROLES)
    .then(recipients =>
      sendAdminNewTicketAlert({
        recipients,
        userName: userRow?.name ?? 'User',
        userEmail: userRow?.email ?? '',
        subject: data.subject,
        ticketId,
        message: data.message,
      }),
    )
    .catch(err => console.error('[email] new ticket alert failed:', err))

  revalidatePath('/dashboard/support')
  return { ticketId }
}

export async function sendUserMessage(ticketId: string, message: string) {
  const userId = await getUserId()

  const [ticket] = await db
    .select({
      id: supportTickets.id,
      subject: supportTickets.subject,
      status: supportTickets.status,
      userId: supportTickets.userId,
      claimedBy: supportTickets.claimedBy,
      claimExpiresAt: supportTickets.claimExpiresAt,
      userName: userTable.name,
      userEmail: userTable.email,
    })
    .from(supportTickets)
    .leftJoin(userTable, eq(supportTickets.userId, userTable.id))
    .where(and(eq(supportTickets.id, ticketId), eq(supportTickets.userId, userId)))
    .limit(1)

  if (!ticket) throw new Error('Ticket not found')
  if (ticket.status === 'closed') throw new Error('This ticket is closed and cannot receive new messages.')

  await db.insert(supportMessages).values({
    id: randomUUID(),
    ticketId,
    senderId: userId,
    senderRole: 'customer',
    message,
  })

  await db
    .update(supportTickets)
    .set({ updatedAt: new Date(), status: ticket.status === 'resolved' ? 'open' : ticket.status })
    .where(eq(supportTickets.id, ticketId))

  // Route reply alert: if the ticket has an active claim, notify only that admin.
  // If unclaimed or the claim has expired, fall back to the global ADMIN_EMAIL.
  const claimActive = ticket.claimedBy && (!ticket.claimExpiresAt || new Date(ticket.claimExpiresAt) > new Date())
  let alertEmail: string | null = null

  if (claimActive && ticket.claimedBy) {
    const [claimingAdmin] = await db
      .select({ email: userTable.email })
      .from(userTable)
      .where(eq(userTable.id, ticket.claimedBy))
      .limit(1)
    alertEmail = claimingAdmin?.email ?? null
  }

  sendAdminUserReplyAlert({
    userName: ticket.userName ?? 'User',
    userEmail: ticket.userEmail ?? '',
    subject: ticket.subject,
    ticketId,
    message,
    toEmail: alertEmail ?? undefined, // undefined = fall back to ADMIN_EMAIL inside the helper
  }).catch(() => {})

  revalidatePath(`/dashboard/support/${ticketId}`)
}

export async function getUserTickets() {
  const userId = await getUserId()
  return db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.userId, userId))
    .orderBy(desc(supportTickets.updatedAt))
}

export async function getTicketWithMessages(ticketId: string) {
  const userId = await getUserId()
  const [ticket] = await db
    .select()
    .from(supportTickets)
    .where(and(eq(supportTickets.id, ticketId), eq(supportTickets.userId, userId)))
    .limit(1)

  if (!ticket) return null

  const messages = await db
    .select()
    .from(supportMessages)
    .where(eq(supportMessages.ticketId, ticketId))
    .orderBy(supportMessages.createdAt)

  await db
    .update(supportMessages)
    .set({ isRead: true })
    .where(and(eq(supportMessages.ticketId, ticketId), eq(supportMessages.senderRole, 'support')))

  return { ticket, messages }
}

// ── Admin actions ─────────────────────────────────────────────────────────────

async function getAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')
  return session.user
}

export async function getAllTickets() {
  await getAdminSession()

  return db
    .select({
      id: supportTickets.id,
      userId: supportTickets.userId,
      subject: supportTickets.subject,
      status: supportTickets.status,
      priority: supportTickets.priority,
      claimedBy: supportTickets.claimedBy,
      claimedByName: supportTickets.claimedByName,
      claimedAt: supportTickets.claimedAt,
      claimExpiresAt: supportTickets.claimExpiresAt,
      closedBy: supportTickets.closedBy,
      closedByName: supportTickets.closedByName,
      closedAt: supportTickets.closedAt,
      createdAt: supportTickets.createdAt,
      updatedAt: supportTickets.updatedAt,
      userName: userTable.name,
      userEmail: userTable.email,
    })
    .from(supportTickets)
    .leftJoin(userTable, eq(supportTickets.userId, userTable.id))
    .orderBy(desc(supportTickets.updatedAt))
}

export async function getAdminTicketWithMessages(ticketId: string) {
  await getAdminSession()

  const [ticket] = await db
    .select({
      id: supportTickets.id,
      userId: supportTickets.userId,
      subject: supportTickets.subject,
      status: supportTickets.status,
      priority: supportTickets.priority,
      orderId: supportTickets.orderId,
      claimedBy: supportTickets.claimedBy,
      claimedByName: supportTickets.claimedByName,
      claimedAt: supportTickets.claimedAt,
      claimExpiresAt: supportTickets.claimExpiresAt,
      closedBy: supportTickets.closedBy,
      closedByName: supportTickets.closedByName,
      closedAt: supportTickets.closedAt,
      createdAt: supportTickets.createdAt,
      updatedAt: supportTickets.updatedAt,
      userName: userTable.name,
      userEmail: userTable.email,
    })
    .from(supportTickets)
    .leftJoin(userTable, eq(supportTickets.userId, userTable.id))
    .where(eq(supportTickets.id, ticketId))
    .limit(1)

  if (!ticket) return null

  // If a linked order exists, fetch its snapshot so the support admin can
  // see payment status without needing to navigate to the orders section.
  let linkedOrder: {
    id: string; orderNumber: string; type: string; status: string
    assetSymbol: string | null; assetAmount: string; fiatAmount: string; currency: string
    claimedByName: string | null; completedAt: Date | null; createdAt: Date
  } | null = null

  if (ticket.orderId) {
    const [o] = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        type: orders.type,
        status: orders.status,
        assetSymbol: assets.symbol,
        assetAmount: orders.assetAmount,
        fiatAmount: orders.fiatAmount,
        currency: orders.currency,
        claimedByName: orders.claimedByName,
        completedAt: orders.completedAt,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .leftJoin(assets, eq(orders.assetId, assets.id))
      .where(eq(orders.id, ticket.orderId))
      .limit(1)
    linkedOrder = o ?? null
  }

  const messages = await db
    .select()
    .from(supportMessages)
    .where(eq(supportMessages.ticketId, ticketId))
    .orderBy(supportMessages.createdAt)

  await db
    .update(supportMessages)
    .set({ isRead: true })
    .where(and(eq(supportMessages.ticketId, ticketId), eq(supportMessages.senderRole, 'customer')))

  return { ticket, messages, linkedOrder }
}

/**
 * Link an order to a ticket by order number.
 * Validates that the order belongs to the same user as the ticket.
 * Only the claiming admin (or an unclaimed ticket) can link.
 */
export async function linkOrderToTicket(ticketId: string, orderNumber: string) {
  const admin = await getAdminSession()

  const [ticket] = await db
    .select({ userId: supportTickets.userId, status: supportTickets.status, claimedBy: supportTickets.claimedBy, claimedByName: supportTickets.claimedByName })
    .from(supportTickets)
    .where(eq(supportTickets.id, ticketId))
    .limit(1)

  if (!ticket) throw new Error('Ticket not found.')
  if (ticket.status === 'closed') throw new Error('Cannot link an order to a closed ticket.')
  if (ticket.claimedBy && ticket.claimedBy !== admin.id) {
    throw new Error(`This ticket is claimed by ${ticket.claimedByName ?? 'another admin'}.`)
  }

  // Find the order by order number — must belong to the same user as the ticket
  const [order] = await db
    .select({ id: orders.id, userId: orders.userId, orderNumber: orders.orderNumber })
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber.trim().toUpperCase()))
    .limit(1)

  if (!order) throw new Error(`Order "${orderNumber}" not found.`)
  if (order.userId !== ticket.userId) throw new Error('This order does not belong to the same user as this ticket.')

  await db
    .update(supportTickets)
    .set({ orderId: order.id, updatedAt: new Date() })
    .where(eq(supportTickets.id, ticketId))

  revalidatePath(`/admin/support/${ticketId}`)
  revalidatePath(`/admin/orders/${order.id}`)
  return { ok: true }
}

/**
 * Remove the order link from a ticket.
 * Only the claiming admin (or an unclaimed ticket) can unlink.
 */
export async function unlinkOrderFromTicket(ticketId: string) {
  const admin = await getAdminSession()

  const [ticket] = await db
    .select({ orderId: supportTickets.orderId, status: supportTickets.status, claimedBy: supportTickets.claimedBy, claimedByName: supportTickets.claimedByName })
    .from(supportTickets)
    .where(eq(supportTickets.id, ticketId))
    .limit(1)

  if (!ticket) throw new Error('Ticket not found.')
  if (ticket.status === 'closed') throw new Error('Cannot unlink from a closed ticket.')
  if (ticket.claimedBy && ticket.claimedBy !== admin.id) {
    throw new Error(`This ticket is claimed by ${ticket.claimedByName ?? 'another admin'}.`)
  }

  const prevOrderId = ticket.orderId

  await db
    .update(supportTickets)
    .set({ orderId: null, updatedAt: new Date() })
    .where(eq(supportTickets.id, ticketId))

  revalidatePath(`/admin/support/${ticketId}`)
  if (prevOrderId) revalidatePath(`/admin/orders/${prevOrderId}`)
  return { ok: true }
}

/**
 * Atomically claim a ticket.
 *
 * Uses a WHERE guard so two concurrent requests cannot both succeed:
 *   UPDATE ... WHERE id = ? AND (claimedBy IS NULL OR claimExpiresAt < NOW())
 *
 * Drizzle does not expose rowCount directly, so we re-fetch to verify the claim
 * was written by this admin — if another admin's name is there, we lost the race.
 */
export async function claimTicket(ticketId: string) {
  const admin = await getAdminSession()
  const now = new Date()
  const expiresAt = new Date(now.getTime() + CLAIM_TTL_MS)

  // Atomic: only succeeds if ticket is unclaimed or claim has expired
  await db
    .update(supportTickets)
    .set({
      claimedBy: admin.id,
      claimedByName: admin.name ?? admin.email,
      claimedAt: now,
      claimExpiresAt: expiresAt,
      updatedAt: now,
    })
    .where(
      and(
        eq(supportTickets.id, ticketId),
        // Not closed
        sql`${supportTickets.status} != 'closed'`,
        // Unclaimed OR claim has expired
        or(
          isNull(supportTickets.claimedBy),
          lt(supportTickets.claimExpiresAt, now),
          // Also allow the same admin to re-claim (refreshes TTL)
          eq(supportTickets.claimedBy, admin.id),
        ),
      ),
    )

  // Verify we actually own the claim
  const [updated] = await db
    .select({ claimedBy: supportTickets.claimedBy, claimedByName: supportTickets.claimedByName })
    .from(supportTickets)
    .where(eq(supportTickets.id, ticketId))
    .limit(1)

  if (!updated) throw new Error('Ticket not found.')
  if (updated.claimedBy !== admin.id) {
    throw new Error(`This ticket was just claimed by ${updated.claimedByName ?? 'another admin'}.`)
  }

  revalidatePath(`/admin/support/${ticketId}`)
  revalidatePath('/admin/support')
  return { ok: true }
}

/**
 * Refresh the claim TTL — called on every admin reply to keep the claim alive.
 * Only works if this admin already owns the claim.
 */
export async function refreshClaim(ticketId: string) {
  const admin = await getAdminSession()
  const expiresAt = new Date(Date.now() + CLAIM_TTL_MS)

  await db
    .update(supportTickets)
    .set({ claimExpiresAt: expiresAt, updatedAt: new Date() })
    .where(
      and(
        eq(supportTickets.id, ticketId),
        eq(supportTickets.claimedBy, admin.id),
      ),
    )
}

/**
 * Release a claim — called when admin navigates away or manually releases.
 * Only the claiming admin (or a super_admin) can release.
 */
export async function releaseClaim(ticketId: string) {
  const admin = await getAdminSession()

  const [ticket] = await db
    .select({ claimedBy: supportTickets.claimedBy })
    .from(supportTickets)
    .where(eq(supportTickets.id, ticketId))
    .limit(1)

  if (!ticket) throw new Error('Ticket not found.')

  const isSuperAdmin = (admin as { role?: string }).role === 'super_admin'
  if (ticket.claimedBy !== admin.id && !isSuperAdmin) {
    throw new Error('You can only release your own claim.')
  }

  await db
    .update(supportTickets)
    .set({ claimedBy: null, claimedByName: null, claimedAt: null, claimExpiresAt: null, updatedAt: new Date() })
    .where(eq(supportTickets.id, ticketId))

  revalidatePath(`/admin/support/${ticketId}`)
  revalidatePath('/admin/support')
}

export async function adminReplyToTicket(ticketId: string, message: string) {
  const admin = await getAdminSession()

  const [ticket] = await db
    .select({
      id: supportTickets.id,
      userId: supportTickets.userId,
      subject: supportTickets.subject,
      status: supportTickets.status,
      claimedBy: supportTickets.claimedBy,
      claimedByName: supportTickets.claimedByName,
      userName: userTable.name,
      userEmail: userTable.email,
    })
    .from(supportTickets)
    .leftJoin(userTable, eq(supportTickets.userId, userTable.id))
    .where(eq(supportTickets.id, ticketId))
    .limit(1)

  if (!ticket) throw new Error('Ticket not found')
  if (ticket.status === 'closed') throw new Error('This ticket is closed.')

  // Enforce claim ownership — only the claiming admin can reply
  if (ticket.claimedBy && ticket.claimedBy !== admin.id) {
    throw new Error(`This ticket is claimed by ${ticket.claimedByName ?? 'another admin'}. You cannot reply.`)
  }

  await db.insert(supportMessages).values({
    id: randomUUID(),
    ticketId,
    senderId: admin.id,
    senderRole: 'support',
    message,
  })

  // Reply refreshes the claim TTL and moves to in_progress
  const expiresAt = new Date(Date.now() + CLAIM_TTL_MS)
  await db
    .update(supportTickets)
    .set({
      updatedAt: new Date(),
      status: 'in_progress',
      claimExpiresAt: expiresAt,
    })
    .where(eq(supportTickets.id, ticketId))

  // Dashboard notification for user
  await db.insert(notifications).values({
    id: randomUUID(),
    userId: ticket.userId,
    title: 'Support reply received',
    message: `Our support team has replied to your ticket: "${ticket.subject}".`,
    type: 'info',
    ticketId,
  })

  // Email user
  if (ticket.userEmail && ticket.userName) {
    sendSupportReplyEmail({
      to: ticket.userEmail,
      userName: ticket.userName,
      subject: ticket.subject,
      message,
      ticketId,
    }).catch(() => {})
  }

  revalidatePath(`/admin/support/${ticketId}`)
  revalidatePath('/admin/support')
  revalidatePath(`/dashboard/support/${ticketId}`)
}

/**
 * Update ticket status.
 *
 * Rules:
 * - A closed ticket CANNOT be re-opened under any circumstances.
 * - Closing records who closed it and when (immutable audit trail).
 * - Only the claiming admin (or unclaimed) can change status.
 */
export async function updateTicketStatus(ticketId: string, newStatus: string) {
  const admin = await getAdminSession()

  const [ticket] = await db
    .select({
      status: supportTickets.status,
      subject: supportTickets.subject,
      userId: supportTickets.userId,
      claimedBy: supportTickets.claimedBy,
      claimedByName: supportTickets.claimedByName,
      userName: userTable.name,
      userEmail: userTable.email,
    })
    .from(supportTickets)
    .leftJoin(userTable, eq(supportTickets.userId, userTable.id))
    .where(eq(supportTickets.id, ticketId))
    .limit(1)

  if (!ticket) throw new Error('Ticket not found.')

  // HARD RULE: closed tickets cannot be reopened
  if (ticket.status === 'closed') {
    throw new Error('This ticket is closed and cannot be changed.')
  }

  // Only the claiming admin (or unclaimed ticket) can change status
  if (ticket.claimedBy && ticket.claimedBy !== admin.id) {
    throw new Error(`This ticket is claimed by ${ticket.claimedByName ?? 'another admin'}.`)
  }

  const now = new Date()
  const isClosing = newStatus === 'closed'

  await db
    .update(supportTickets)
    .set({
      status: newStatus,
      updatedAt: now,
      // Record immutable close info
      ...(isClosing ? {
        closedBy: admin.id,
        closedByName: admin.name ?? admin.email,
        closedAt: now,
        // Release claim on close — ticket is done
        claimedBy: null,
        claimedByName: null,
        claimedAt: null,
        claimExpiresAt: null,
      } : {}),
    })
    .where(eq(supportTickets.id, ticketId))

  // Notification labels per status
  const notifMap: Record<string, { title: string; message: string; type: string }> = {
    in_progress: { title: 'Ticket in progress', message: `Your ticket "${ticket.subject}" is being worked on by our support team.`, type: 'info' },
    resolved:    { title: 'Ticket resolved',    message: `Your ticket "${ticket.subject}" has been marked as resolved.`, type: 'success' },
    closed:      { title: 'Ticket closed',      message: `Your ticket "${ticket.subject}" has been closed.`, type: 'info' },
  }
  const notif = notifMap[newStatus]
  if (notif && ticket.userId) {
    await db.insert(notifications).values({
      id: randomUUID(),
      userId: ticket.userId,
      title: notif.title,
      message: notif.message,
      type: notif.type,
      ticketId,
    })
  }

  // Email user on meaningful status changes
  if (['in_progress', 'resolved', 'closed'].includes(newStatus) && ticket.userEmail && ticket.userName) {
    sendTicketStatusEmail({
      to: ticket.userEmail,
      userName: ticket.userName,
      subject: ticket.subject,
      ticketId,
      newStatus,
    }).catch(() => {})
  }

  revalidatePath(`/admin/support/${ticketId}`)
  revalidatePath('/admin/support')
  revalidatePath(`/dashboard/support/${ticketId}`)
}

export async function updateTicketPriority(ticketId: string, priority: string) {
  const admin = await getAdminSession()

  const [ticket] = await db
    .select({ claimedBy: supportTickets.claimedBy, claimedByName: supportTickets.claimedByName, status: supportTickets.status })
    .from(supportTickets)
    .where(eq(supportTickets.id, ticketId))
    .limit(1)

  if (!ticket) throw new Error('Ticket not found.')
  if (ticket.status === 'closed') throw new Error('Cannot change priority on a closed ticket.')
  if (ticket.claimedBy && ticket.claimedBy !== admin.id) {
    throw new Error(`This ticket is claimed by ${ticket.claimedByName ?? 'another admin'}.`)
  }

  await db
    .update(supportTickets)
    .set({ priority, updatedAt: new Date() })
    .where(eq(supportTickets.id, ticketId))

  revalidatePath(`/admin/support/${ticketId}`)
}
