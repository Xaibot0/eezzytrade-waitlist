/**
 * Fixed-window rate limiter shared across all serverless instances.
 *
 * Uses Upstash Redis when KV_REST_API_URL / KV_REST_API_TOKEN are set,
 * otherwise falls back to an atomic counter in the Neon `rate_limits` table.
 * Neither path relies on per-instance memory, so limits hold across regions.
 */
import { Redis } from '@upstash/redis'
import { pool } from '@/lib/db'

export interface RateLimitResult {
  success: boolean
  remaining: number
  resetAt: number
}

const hasRedis = Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN)

const redis = hasRedis
  ? new Redis({ url: process.env.KV_REST_API_URL!, token: process.env.KV_REST_API_TOKEN! })
  : null

async function incrementInRedis(key: string, windowSec: number) {
  const count = await redis!.incr(key)
  if (count === 1) await redis!.expire(key, windowSec)
  return count
}

// Single upsert so concurrent requests can't race: the row lock serializes
// increments, and an expired window resets to 1 in the same statement.
async function incrementInPostgres(key: string, windowSec: number) {
  const { rows } = await pool.query<{ count: number }>(
    `INSERT INTO rate_limits ("key", "count", "expiresAt")
     VALUES ($1, 1, now() + make_interval(secs => $2))
     ON CONFLICT ("key") DO UPDATE SET
       "count" = CASE WHEN rate_limits."expiresAt" <= now() THEN 1 ELSE rate_limits."count" + 1 END,
       "expiresAt" = CASE WHEN rate_limits."expiresAt" <= now() THEN EXCLUDED."expiresAt" ELSE rate_limits."expiresAt" END
     RETURNING "count"`,
    [key, windowSec],
  )
  return rows[0].count
}

/**
 * @param key      Unique identifier — typically IP + route, e.g. "1.2.3.4:/api/auth/sign-in"
 * @param limit    Max requests allowed in the window
 * @param windowMs Window duration in milliseconds (default 60s)
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowMs = 60_000,
): Promise<RateLimitResult> {
  const windowSec = Math.ceil(windowMs / 1000)
  const storeKey = `rl:${key}`
  const resetAt = Date.now() + windowMs

  const count = redis
    ? await incrementInRedis(storeKey, windowSec)
    : await incrementInPostgres(storeKey, windowSec)

  if (count > limit) {
    return { success: false, remaining: 0, resetAt }
  }

  return { success: true, remaining: limit - count, resetAt }
}
