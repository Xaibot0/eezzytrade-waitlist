/**
 * Custom sign-in interceptor — sits in front of Better Auth's email sign-in.
 * Enforces:
 *  1. IP-level rate limiting (10 attempts / minute)
 *  2. Per-account lockout after 5 consecutive failures (locked for 15 minutes)
 *
 * On success the counter resets; on repeated failure the account is locked and
 * a clear error message is returned so the UI can display it.
 */
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { pool } from '@/lib/db'
import { rateLimit } from '@/lib/rate-limit'
import { headers } from 'next/headers'
import { sendAccountLockedEmail } from '@/lib/email'
import { redis } from '@/lib/redis'

const MAX_ATTEMPTS    = 5
const LOCK_MS         = 15 * 60 * 1000 // 15 minutes
const LOCK_SEC        = LOCK_MS / 1000

// Attempts are counted in Redis per email. Only wrong passwords on existing
// accounts reach the counter; unknown emails are rejected before it.
const failKey = (email: string) => `signin:fail:${email}`
const lockKey = (email: string) => `signin:lock:${email}`

function lockedResponse(seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / 60))
  return NextResponse.json(
    {
      message: `Account temporarily locked due to too many failed attempts. Try again in ${minutes} minute${minutes !== 1 ? 's' : ''}.`,
    },
    { status: 429 },
  )
}

/** Ensure lockout columns exist — idempotent, runs once per cold start */
let columnsEnsured = false
async function ensureColumns() {
  if (columnsEnsured) return
  try {
    await pool.query(`
      ALTER TABLE "user"
        ADD COLUMN IF NOT EXISTS "failedLoginAttempts" integer NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "lockedUntil" timestamp;
    `)
    columnsEnsured = true
  } catch {
    // Non-fatal — columns may already exist or DB may be read-only during build
    columnsEnsured = true
  }
}

export async function POST(req: NextRequest) {
  await ensureColumns()

  // ── IP rate limit ──────────────────────────────────────────────────────────
  // On Vercel, x-vercel-forwarded-for is set by the infrastructure and cannot
  // be spoofed by a client. Fall back to the LAST entry in x-forwarded-for
  // (Vercel always appends the real IP at the end).
  const hdrs = await headers()
  const xvff  = hdrs.get('x-vercel-forwarded-for')?.trim()
  const xff   = hdrs.get('x-forwarded-for')
  const ip    = xvff ?? xff?.split(',').at(-1)?.trim() ?? 'unknown'
  const ipCheck = await rateLimit(`signin:${ip}`, 10, 60_000)
  if (!ipCheck.success) {
    return NextResponse.json(
      { message: 'Too many requests. Please wait a moment and try again.' },
      { status: 429 },
    )
  }

  // ── Read body ─────────────────────────────────────────────────────────────
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 })
  }

  const email = (typeof body.email === 'string' ? body.email : '').toLowerCase().trim()

  // ── Account lockout check ─────────────────────────────────────────────────
  if (email) {
    const lockTtl = await redis.ttl(lockKey(email)).catch(() => -2)
    if (lockTtl > 0) return lockedResponse(lockTtl)

    const { rows } = await pool.query(
      'SELECT "lockedUntil" FROM "user" WHERE LOWER(email) = $1',
      [email],
    )
    // Unknown address: tell the user directly instead of burning attempts.
    // The IP rate limit above still caps how fast emails can be probed.
    if (rows.length === 0) {
      return NextResponse.json(
        { message: 'No account exists with this email address. Check the spelling or create an account.' },
        { status: 404 },
      )
    }
    const lockedUntil = rows[0]?.lockedUntil
    if (lockedUntil && new Date(lockedUntil) > new Date()) {
      return lockedResponse((new Date(lockedUntil).getTime() - Date.now()) / 1000)
    }
  }

  // ── Forward to Better Auth ────────────────────────────────────────────────
  const authReq = new Request(req.url, {
    method:  'POST',
    headers: req.headers,
    body:    JSON.stringify(body),
  })
  const authResponse = await auth.handler(authReq)

  // ── Update attempt counter based on outcome ───────────────────────────────
  if (email) {
    if (authResponse.status >= 200 && authResponse.status < 300) {
      // Success — clear lockout state
      await redis.del(failKey(email), lockKey(email)).catch(() => {})
      await pool.query(
        'UPDATE "user" SET "failedLoginAttempts" = 0, "lockedUntil" = NULL WHERE LOWER(email) = $1',
        [email],
      ).catch(() => {})
    } else if (authResponse.status === 401 || authResponse.status === 400) {
      // Failure — increment and possibly lock
      const attempts = await redis.incr(failKey(email)).catch(() => 0)
      if (attempts === 1) await redis.expire(failKey(email), LOCK_SEC).catch(() => {})
      const remaining = MAX_ATTEMPTS - attempts

      const { rows } = await pool.query(
        `UPDATE "user" SET "failedLoginAttempts" = $1
          WHERE LOWER(email) = $2
          RETURNING name`,
        [attempts, email],
      ).catch(() => ({ rows: [] as { name: string }[] }))

      if (attempts >= MAX_ATTEMPTS) {
        const lockedUntil = new Date(Date.now() + LOCK_MS)
        await redis.set(lockKey(email), '1', { ex: LOCK_SEC }).catch(() => {})
        await redis.del(failKey(email)).catch(() => {})

        if (rows.length > 0) {
          await pool.query(
            'UPDATE "user" SET "lockedUntil" = $1, "failedLoginAttempts" = 0 WHERE LOWER(email) = $2',
            [lockedUntil, email],
          ).catch(() => {})

          // Send lockout notification email — fire and forget
          sendAccountLockedEmail({
            to: email,
            name: rows[0]?.name ?? 'there',
            lockedUntil,
          }).catch(() => {})
        }

        return NextResponse.json(
          { message: `Account locked due to too many failed attempts. It will automatically unlock in 15 minutes. A notification has been sent to your email.` },
          { status: 429 },
        )
      }

      if (remaining > 0 && remaining <= MAX_ATTEMPTS) {
        // Clone before reading — the body stream can only be consumed once
        const body = await authResponse.clone().json().catch(() => ({}))
        return NextResponse.json(
          { ...body, attemptsRemaining: remaining },
          { status: authResponse.status },
        )
      }
    }
  }

  return authResponse
}
