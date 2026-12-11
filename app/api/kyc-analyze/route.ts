export const runtime = 'nodejs'

import { generateText } from 'ai'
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

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: 'File too large' }, { status: 400 })
    }

    // Convert file to base64
    const arrayBuffer = await file.arrayBuffer()
    const base64 = Buffer.from(arrayBuffer).toString('base64')
    const mimeType = file.type as 'image/jpeg' | 'image/png' | 'image/webp'

    const { text } = await generateText({
      model: 'google/gemini-2.5-flash',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              image: base64,
              mediaType: mimeType,
            },
            {
              type: 'text',
              text: `You are a document authenticity verification AI for a KYC (Know Your Customer) system.

Analyse this image and return a JSON object with exactly these fields:

{
  "isIdDocument": boolean,          // true if this is a government-issued ID (passport, national ID card, driver's licence, etc.)
  "documentType": string | null,    // detected document type e.g. "Ghana Card", "Passport", "Driver's Licence", or null if not an ID
  "isAiGenerated": boolean,         // true if you detect signs of AI-generation or AI-enhancement (GAN artifacts, unnatural smoothing, etc.)
  "isDeepfake": boolean,            // true if you detect signs of face manipulation/deepfake (face swap, morphing, unnatural blending)
  "isTampered": boolean,            // true if the document appears edited, cloned-stamped, or otherwise manipulated
  "confidence": "high" | "medium" | "low",  // overall confidence in your assessment
  "verdict": "pass" | "fail" | "review",    // pass = looks genuine, fail = clear manipulation/not an ID, review = uncertain
  "flags": string[],                // list of specific concerns found, empty array if none
  "summary": string                 // one sentence plain-English summary of the finding
}

Be conservative: if the image looks like a genuine physical document photo, verdict should be "pass".
Only flag "fail" for clear, obvious manipulation or if the image is plainly not an ID document.
Use "review" for uncertain cases.
Return only valid JSON — no markdown, no explanation, just the JSON object.`,
            },
          ],
        },
      ],
    })

    // Parse the AI response
    let analysis
    try {
      analysis = JSON.parse(text.trim())
    } catch {
      // If JSON parse fails, return a safe fallback
      return NextResponse.json({
        isIdDocument: null,
        documentType: null,
        isAiGenerated: false,
        isDeepfake: false,
        isTampered: false,
        confidence: 'low',
        verdict: 'review',
        flags: [],
        summary: 'Analysis could not be completed. Please ensure the image is clear.',
      })
    }

    return NextResponse.json(analysis)
  } catch (error) {
    console.error('[KYC analyze]', error)
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 })
  }
}
