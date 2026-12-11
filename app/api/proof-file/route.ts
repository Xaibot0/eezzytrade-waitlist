import { type NextRequest, NextResponse } from 'next/server'
import { get } from '@vercel/blob'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { db } from '@/lib/db'
import { orders } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

const ADMIN_ROLES = ['admin', 'super_admin', 'payments_admin']

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return new NextResponse('Unauthorized', { status: 401 })

  const pathname = request.nextUrl.searchParams.get('pathname')
  if (!pathname) return new NextResponse('Missing pathname', { status: 400 })

  // Only allow proofs/ paths
  if (!pathname.startsWith('proofs/')) return new NextResponse('Forbidden', { status: 403 })

  const role = (session.user as { role?: string }).role ?? ''
  const isAdmin = ADMIN_ROLES.includes(role)

  if (!isAdmin) {
    // Verify the proof belongs to an order owned by this user
    const [order] = await db
      .select({ userId: orders.userId })
      .from(orders)
      .where(eq(orders.paymentProofUrl, pathname))
      .limit(1)

    if (!order || order.userId !== session.user.id) {
      return new NextResponse('Forbidden', { status: 403 })
    }
  }

  try {
    const result = await get(pathname, {
      access: 'private',
      ifNoneMatch: request.headers.get('if-none-match') ?? undefined,
    })

    if (!result) return new NextResponse('Not found', { status: 404 })

    if (result.statusCode === 304) {
      return new NextResponse(null, {
        status: 304,
        headers: { ETag: result.blob.etag, 'Cache-Control': 'private, no-cache' },
      })
    }

    return new NextResponse(result.stream, {
      headers: {
        'Content-Type': result.blob.contentType,
        ETag: result.blob.etag,
        'Cache-Control': 'private, no-cache',
      },
    })
  } catch (error) {
    console.error('Error serving proof:', error)
    return new NextResponse('Failed to serve file', { status: 500 })
  }
}
