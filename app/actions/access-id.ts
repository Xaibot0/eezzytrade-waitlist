'use server'

import { cookies, headers } from 'next/headers'
import { rateLimit } from '@/lib/rate-limit'
import { ACCESS_ID_COOKIE, accessIdExists, normalizeAccessId } from '@/lib/access-id'

export async function verifyAccessId(input: unknown): Promise<{ success: boolean; message: string }> {
  const accessId = normalizeAccessId(input)
  if (!accessId) {
    return { success: false, message: 'That does not look like a valid Access ID. Copy it from your confirmation email.' }
  }

  const hdrs = await headers()
  const xvff = hdrs.get('x-vercel-forwarded-for')?.trim()
  const xff = hdrs.get('x-forwarded-for')
  const ip = xvff ?? xff?.split(',').at(-1)?.trim() ?? 'unknown'
  const limit = await rateLimit(`access-id:${ip}`, 8, 10 * 60_000)
  if (!limit.success) {
    return { success: false, message: 'Too many attempts. Please wait a few minutes and try again.' }
  }

  let exists = false
  try {
    exists = await accessIdExists(accessId)
  } catch (error) {
    console.error('Access ID verification failed:', error instanceof Error ? error.message : error)
    return { success: false, message: 'We could not check your Access ID right now. Please try again.' }
  }
  if (!exists) {
    return { success: false, message: 'We could not find that Access ID. Check your confirmation email and try again.' }
  }

  ;(await cookies()).set(ACCESS_ID_COOKIE, accessId, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return { success: true, message: 'Access ID verified.' }
}
