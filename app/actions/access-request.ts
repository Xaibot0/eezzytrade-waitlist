'use server'

import { db } from '@/lib/db'
import { accessRequests } from '@/lib/db/schema'
import { rateLimit } from '@/lib/rate-limit'
import { sendAccessRequestAdminAlert, sendLeadConfirmationEmail, type LeadFlow } from '@/lib/email'
import { headers } from 'next/headers'
import { randomUUID } from 'crypto'
import { toLeadSource } from '@/lib/lead-sources'
import { validateEmail, validateName, validatePhone } from '@/lib/lead-validation'

export interface AccessRequestResult {
  success: boolean
  message: string
}

export async function requestPlatformAccess(input: {
  email: unknown
  phone: unknown
  preferSignal: unknown
  source?: unknown
  flow?: unknown
  name?: unknown
  tradeValueUsdt?: unknown
}): Promise<AccessRequestResult> {
  if (typeof input.email !== 'string' || typeof input.phone !== 'string') {
    return { success: false, message: 'Please fill in your email and phone number.' }
  }

  const emailCheck = validateEmail(input.email)
  if (!emailCheck.ok) return { success: false, message: emailCheck.message }
  const phoneCheck = validatePhone(input.phone)
  if (!phoneCheck.ok) return { success: false, message: phoneCheck.message }

  const email = emailCheck.value
  const phone = phoneCheck.value
  const preferSignal = input.preferSignal === true
  const source = toLeadSource(input.source)
  const flow: LeadFlow = input.flow === 'trade-now' ? 'trade-now' : 'join'

  let name: string | null = null
  if (flow === 'trade-now' || (typeof input.name === 'string' && input.name.trim())) {
    const nameCheck = validateName(typeof input.name === 'string' ? input.name : '')
    if (!nameCheck.ok) return { success: false, message: nameCheck.message }
    name = nameCheck.value
  }
  const tradeValueUsdt =
    typeof input.tradeValueUsdt === 'number' &&
    Number.isFinite(input.tradeValueUsdt) &&
    input.tradeValueUsdt > 0 &&
    input.tradeValueUsdt <= 1_000_000_000
      ? input.tradeValueUsdt
      : null

  // x-vercel-forwarded-for is set by Vercel's edge and cannot be spoofed by the client.
  const hdrs = await headers()
  const xvff = hdrs.get('x-vercel-forwarded-for')?.trim()
  const xff = hdrs.get('x-forwarded-for')
  const ip = xvff ?? xff?.split(',').at(-1)?.trim() ?? 'unknown'
  const ipCheck = await rateLimit(`access-request:${ip}`, 5, 60_000)
  if (!ipCheck.success) {
    return { success: false, message: 'Too many requests. Please wait a moment and try again.' }
  }

  const accessId = randomUUID()
  const inserted = await db
    .insert(accessRequests)
    .values({ id: accessId, email, phone, preferSignal, source })
    .onConflictDoNothing({ target: accessRequests.email })
    .returning({ id: accessRequests.id })

  if (inserted.length === 0) {
    return { success: true, message: "We already have your request. Our team will reach out to you shortly." }
  }

  const emailResults = await Promise.allSettled([
    sendAccessRequestAdminAlert({ accessId, flow, email, phone, preferSignal, name, tradeValueUsdt, source }),
    sendLeadConfirmationEmail({ accessId, flow, to: email, name, tradeValueUsdt }),
  ])
  for (const result of emailResults) {
    if (result.status === 'rejected') console.error('Lead email failed:', result.reason)
  }

  return {
    success: true,
    message: preferSignal
      ? "Request received. Our team will reach out to you on Signal shortly."
      : "Request received. Our team will reach out to you shortly.",
  }
}
