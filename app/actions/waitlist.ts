'use server'

import { db } from '@/lib/db'
import { waitlist } from '@/lib/db/schema'
import { rateLimit } from '@/lib/rate-limit'
import { sendWaitlistAdminAlert } from '@/lib/email'
import { count, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { randomUUID } from 'crypto'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface JoinWaitlistResult {
  success: boolean
  message: string
  position?: number
}

export async function joinWaitlist(fullName: string, email: string): Promise<JoinWaitlistResult> {
  const name = fullName.trim()
  const normalizedEmail = email.trim().toLowerCase()

  if (name.length < 2) {
    return { success: false, message: 'Please enter your full name.' }
  }
  if (!EMAIL_RE.test(normalizedEmail)) {
    return { success: false, message: 'Please enter a valid email address.' }
  }

  // IP-level rate limit — same pattern as sign-in: x-vercel-forwarded-for is
  // infra-set on Vercel and cannot be spoofed by the client.
  const hdrs = await headers()
  const xvff = hdrs.get('x-vercel-forwarded-for')?.trim()
  const xff = hdrs.get('x-forwarded-for')
  const ip = xvff ?? xff?.split(',').at(-1)?.trim() ?? 'unknown'
  const ipCheck = await rateLimit(`waitlist:${ip}`, 5, 60_000)
  if (!ipCheck.success) {
    return { success: false, message: 'Too many requests. Please wait a moment and try again.' }
  }

  const [existing] = await db.select({ id: waitlist.id }).from(waitlist).where(eq(waitlist.email, normalizedEmail)).limit(1)
  if (existing) {
    const [{ value: total }] = await db.select({ value: count() }).from(waitlist)
    return { success: true, message: "You're already on the list!", position: total }
  }

  await db.insert(waitlist).values({
    id: randomUUID(),
    fullName: name,
    email: normalizedEmail,
  })

  const [{ value: total }] = await db.select({ value: count() }).from(waitlist)

  // Fire-and-forget notification to the CEO's inbox for every new signup.
  sendWaitlistAdminAlert({ fullName: name, email: normalizedEmail, position: total }).catch(() => {})

  return { success: true, message: 'You have joined the waitlist.', position: total }
}
