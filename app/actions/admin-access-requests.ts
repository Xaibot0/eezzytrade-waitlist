'use server'

import { db } from '@/lib/db'
import { accessRequests } from '@/lib/db/schema'
import { requireRole } from '@/lib/utils-auth'
import { desc } from 'drizzle-orm'

export async function getAccessRequests() {
  await requireRole(['admin', 'super_admin'])
  return db
    .select({
      id: accessRequests.id,
      email: accessRequests.email,
      phone: accessRequests.phone,
      preferSignal: accessRequests.preferSignal,
      source: accessRequests.source,
      createdAt: accessRequests.createdAt,
    })
    .from(accessRequests)
    .orderBy(desc(accessRequests.createdAt))
}
