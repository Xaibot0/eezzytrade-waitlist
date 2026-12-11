'use server'

import { getSession } from '@/lib/utils-auth'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { sql } from 'drizzle-orm'

/** Verify a TOTP code for the currently logged-in user */
export async function verifyAdminTotpCode(code: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const result = await auth.api.verifyTOTP({
      headers: await headers(),
      body: { code },
    })
    if (!result) return { ok: false, error: 'Invalid code' }
    return { ok: true }
  } catch {
    return { ok: false, error: 'Invalid or expired code' }
  }
}

/** Update the super_admin email — requires 2FA code to be verified first */
export async function updateAdminEmail(
  newEmail: string,
  totpCode: string,
): Promise<{ ok: boolean; error?: string }> {
  const session = await getSession()
  if (!session?.user) return { ok: false, error: 'Not authenticated' }

  const role = (session.user as { role?: string }).role
  if (!['admin', 'super_admin'].includes(role ?? ''))
    return { ok: false, error: 'Insufficient permissions' }

  // Verify the 2FA code first
  const verify = await verifyAdminTotpCode(totpCode)
  if (!verify.ok) return { ok: false, error: verify.error ?? 'Invalid 2FA code' }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(newEmail.trim())) return { ok: false, error: 'Invalid email address' }

  // Check not already taken
  const existing = await db.execute(
    sql`SELECT id FROM "user" WHERE email = ${newEmail.trim().toLowerCase()} AND id != ${session.user.id}`,
  )
  if ((existing as { rows: unknown[] }).rows?.length > 0)
    return { ok: false, error: 'Email already in use' }

  await db.execute(
    sql`UPDATE "user" SET email = ${newEmail.trim().toLowerCase()}, "updatedAt" = now() WHERE id = ${session.user.id}`,
  )

  return { ok: true }
}
