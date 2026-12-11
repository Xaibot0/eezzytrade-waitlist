export const runtime = 'nodejs'

import { put } from '@vercel/blob'
import { type NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/utils-auth'

export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get('file') as File
    const side = formData.get('side') as string // 'front' | 'back'

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic']
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: 'Only JPG, PNG, WEBP, or HEIC images are allowed' }, { status: 400 })
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: 'File must be under 10MB' }, { status: 400 })
    }

    const ext = file.name.split('.').pop() ?? 'jpg'
    const pathname = `kyc/${session.user.id}/${side}-${Date.now()}.${ext}`

    const blob = await put(pathname, file, { access: 'private' })

    return NextResponse.json({ pathname: blob.pathname })
  } catch (error) {
    console.error('[KYC upload]', error)
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
  }
}
