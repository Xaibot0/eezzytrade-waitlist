'use server'

import { db } from '@/lib/db'
import { accessRequests } from '@/lib/db/schema'
import { rateLimit } from '@/lib/rate-limit'
import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { validateEmail, validatePhone } from '@/lib/lead-validation'

export async function checkReturningLead(input: { field: unknown; value: unknown }): Promise<{ known: boolean }> {
  if ((input.field !== 'email' && input.field !== 'phone') || typeof input.value !== 'string') {
    return { known: false }
  }

  const check = input.field === 'email' ? validateEmail(input.value) : validatePhone(input.value)
  if (!check.ok) return { known: false }
  const value = check.value

  // Rate-limited so the lookup can't be used to bulk-test which emails or numbers are on file.
  const hdrs = await headers()
  const xvff = hdrs.get('x-vercel-forwarded-for')?.trim()
  const xff = hdrs.get('x-forwarded-for')
  const ip = xvff ?? xff?.split(',').at(-1)?.trim() ?? 'unknown'
  const limit = await rateLimit(`returning-lead:${ip}`, 10, 60_000)
  if (!limit.success) return { known: false }

  const column = input.field === 'email' ? accessRequests.email : accessRequests.phone
  const rows = await db.select({ id: accessRequests.id }).from(accessRequests).where(eq(column, value)).limit(1)
  return { known: rows.length > 0 }
}
