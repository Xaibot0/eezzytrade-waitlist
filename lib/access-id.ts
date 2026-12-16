import 'server-only'
import { cookies } from 'next/headers'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { accessRequests } from '@/lib/db/schema'

export const ACCESS_ID_COOKIE = 'eezzy_access_id'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function normalizeAccessId(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const candidate = value.trim().toLowerCase()
  return UUID_PATTERN.test(candidate) ? candidate : null
}

export async function accessIdExists(accessId: string): Promise<boolean> {
  const rows = await db
    .select({ id: accessRequests.id })
    .from(accessRequests)
    .where(eq(accessRequests.id, accessId))
    .limit(1)
  return rows.length > 0
}

export async function hasVerifiedAccessId(): Promise<boolean> {
  const stored = (await cookies()).get(ACCESS_ID_COOKIE)?.value
  const accessId = normalizeAccessId(stored)
  if (!accessId) return false
  try {
    return await accessIdExists(accessId)
  } catch (error) {
    console.error('Access ID lookup failed:', error instanceof Error ? error.message : error)
    return false
  }
}
