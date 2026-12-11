'use server'

import { db } from '@/lib/db'
import { siteNotices } from '@/lib/db/schema'
import { requireRole } from '@/lib/utils-auth'
import { desc, eq } from 'drizzle-orm'
import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache'
import { randomUUID } from 'crypto'
import type { NoticeType } from '@/lib/db/schema'

// ─── Public ────────────────────────────────────────────────────────────────

const _getActiveNotice = unstable_cache(
  async () => {
    const rows = await db
      .select()
      .from(siteNotices)
      .where(eq(siteNotices.isActive, true))
      .orderBy(desc(siteNotices.createdAt))
      .limit(1)
    return rows[0] ?? null
  },
  ['site-notices-active'],
  { revalidate: 300, tags: ['site-notices'] }, // 5-min
)

/** Returns the single active notice (if any) for display sitewide. */
export async function getActiveNotice() {
  return _getActiveNotice()
}

// ─── Super Admin ───────────────────────────────────────────────────────────

/** Returns all notices (active + inactive) for the admin manager. */
export async function getAllNotices() {
  await requireRole(['super_admin'])
  return db.select().from(siteNotices).orderBy(desc(siteNotices.createdAt))
}

export async function createNotice(data: {
  message: string
  type: NoticeType
  isDismissible: boolean
}) {
  const actor = await requireRole(['super_admin'])
  if (!data.message.trim()) throw new Error('Message is required.')

  // Deactivate all existing notices before creating a new active one
  await db.update(siteNotices).set({ isActive: false, updatedAt: new Date() })

  await db.insert(siteNotices).values({
    id: randomUUID(),
    message: data.message.trim(),
    type: data.type,
    isActive: true,
    isDismissible: data.isDismissible,
    createdBy: actor.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  })

  revalidatePath('/', 'layout')
  revalidatePath('/admin/settings')
  revalidateTag('site-notices', 'seconds')
}

export async function updateNotice(id: string, data: {
  message: string
  type: NoticeType
  isDismissible: boolean
  isActive: boolean
}) {
  await requireRole(['super_admin'])
  if (!data.message.trim()) throw new Error('Message is required.')

  // If activating this notice, deactivate all others first
  if (data.isActive) {
    await db
      .update(siteNotices)
      .set({ isActive: false, updatedAt: new Date() })
  }

  await db
    .update(siteNotices)
    .set({
      message: data.message.trim(),
      type: data.type,
      isDismissible: data.isDismissible,
      isActive: data.isActive,
      updatedAt: new Date(),
    })
    .where(eq(siteNotices.id, id))

  revalidatePath('/', 'layout')
  revalidatePath('/admin/settings')
  revalidateTag('site-notices', 'seconds')
}

export async function deleteNotice(id: string) {
  await requireRole(['super_admin'])
  await db.delete(siteNotices).where(eq(siteNotices.id, id))
  revalidatePath('/', 'layout')
  revalidatePath('/admin/settings')
  revalidateTag('site-notices', 'seconds')
}

export async function toggleNoticeActive(id: string, isActive: boolean) {
  await requireRole(['super_admin'])

  if (isActive) {
    // Deactivate all others first — only one active at a time
    await db.update(siteNotices).set({ isActive: false, updatedAt: new Date() })
  }

  await db
    .update(siteNotices)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(siteNotices.id, id))

  revalidatePath('/', 'layout')
  revalidatePath('/admin/settings')
  revalidateTag('site-notices', 'seconds')
}
