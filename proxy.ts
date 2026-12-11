import { NextRequest, NextResponse } from 'next/server'
import { rateLimit } from '@/lib/rate-limit'

// Routes and their limits (requests per window)
const LIMITS: { pattern: RegExp; limit: number; windowMs: number }[] = [
  // Sign-up: 10 attempts per 15 minutes per IP
  { pattern: /^\/api\/auth\/sign-up/, limit: 10, windowMs: 15 * 60_000 },
  // Sign-in: 15 attempts per 10 minutes per IP
  { pattern: /^\/api\/auth\/sign-in/, limit: 15, windowMs: 10 * 60_000 },
  // Password reset / forgot: 5 per 15 minutes per IP
  { pattern: /^\/api\/auth\/forget-password/, limit: 5, windowMs: 15 * 60_000 },
  // All other auth endpoints: 60 per minute per IP
  { pattern: /^\/api\/auth\//, limit: 60, windowMs: 60_000 },
  // General API: 120 per minute per IP
  { pattern: /^\/api\//, limit: 120, windowMs: 60_000 },
]

function getIp(req: NextRequest): string {
  return (
    req.headers.get('x-vercel-forwarded-for')?.trim() ??
    req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ??
    '127.0.0.1'
  )
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Inject x-pathname into every request so server components can read the current path
  const requestHeaders = new Headers(req.headers)
  requestHeaders.set('x-pathname', pathname)
  const res = NextResponse.next({ request: { headers: requestHeaders } })

  // Rate limiting applies to API routes only
  if (pathname.startsWith('/api/')) {
    const ip = getIp(req)
    for (const rule of LIMITS) {
      if (rule.pattern.test(pathname)) {
        const key = `${ip}:${pathname}`
        const result = await rateLimit(key, rule.limit, rule.windowMs)

        if (!result.success) {
          return NextResponse.json(
            { error: 'Too many requests. Please try again later.' },
            {
              status: 429,
              headers: {
                'X-RateLimit-Limit': String(rule.limit),
                'X-RateLimit-Remaining': '0',
                'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
                'Retry-After': String(Math.ceil((result.resetAt - Date.now()) / 1000)),
              },
            },
          )
        }

        res.headers.set('X-RateLimit-Limit', String(rule.limit))
        res.headers.set('X-RateLimit-Remaining', String(result.remaining))
        res.headers.set('X-RateLimit-Reset', String(Math.ceil(result.resetAt / 1000)))
        return res
      }
    }
  }

  return res
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
