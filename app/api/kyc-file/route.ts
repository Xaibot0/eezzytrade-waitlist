import { type NextRequest, NextResponse } from 'next/server'
import { get } from '@vercel/blob'
import { requireAdminAuth, getSession } from '@/lib/utils-auth'

export async function GET(request: NextRequest) {
  // Allow both the KYC owner and admin roles to fetch the image
  const session = await getSession()
  if (!session?.user) return new NextResponse('Unauthorized', { status: 401 })

  const pathname = request.nextUrl.searchParams.get('pathname')
  if (!pathname) return new NextResponse('Missing pathname', { status: 400 })

  // Only allow kyc/ paths
  if (!pathname.startsWith('kyc/')) return new NextResponse('Forbidden', { status: 403 })

  const role = (session.user as { role?: string }).role ?? ''
  const isAdmin = ['kyc_validator', 'admin', 'super_admin'].includes(role)
  // Extract userId from path: kyc/<userId>/...
  const pathUserId = pathname.split('/')[1]
  if (!isAdmin && session.user.id !== pathUserId) {
    return new NextResponse('Forbidden', { status: 403 })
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
  } catch {
    return new NextResponse('Failed to serve file', { status: 500 })
  }
}
