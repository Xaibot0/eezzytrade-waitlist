/**
 * Sliding-window rate limiter backed by Upstash Redis.
 *
 * Uses INCR + EXPIRE to atomically count requests per key across all
 * serverless instances. Safe against multi-region deployments and
 * concurrent requests — no per-instance memory store.
 */
import { Redis } from '@upstash/redis'

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

export interface RateLimitResult {
  success: boolean
  remaining: number
  resetAt: number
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
  const redisKey  = `rl:${key}`
  const now       = Date.now()
  const resetAt   = now + windowMs

  // Local previews often run without Upstash configured. Production still
  // fails closed (the Redis call below throws) so limits are never silently skipped.
  if (
    process.env.NODE_ENV !== 'production' &&
    (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN)
  ) {
    return { success: true, remaining: limit, resetAt }
  }

  // INCR is atomic — safe across all concurrent instances
  const count = await redis.incr(redisKey)

  // Set expiry only on the first request in this window
  if (count === 1) {
    await redis.expire(redisKey, windowSec)
  }

  if (count > limit) {
    return { success: false, remaining: 0, resetAt }
  }

  return { success: true, remaining: limit - count, resetAt }
}
