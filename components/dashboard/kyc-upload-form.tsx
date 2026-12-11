'use client'

import { useState, useRef } from 'react'
import { submitKyc } from '@/app/actions/kyc'
import { useRouter } from 'next/navigation'

type DocumentType = 'passport' | 'ghana_card'

interface AnalysisResult {
  isIdDocument: boolean | null
  documentType: string | null
  isAiGenerated: boolean
  isDeepfake: boolean
  isTampered: boolean
  confidence: 'high' | 'medium' | 'low'
  verdict: 'pass' | 'fail' | 'review'
  flags: string[]
  summary: string
}

interface UploadedFile {
  file: File
  preview: string
  pathname?: string
  uploading: boolean
  analysing: boolean
  analysis?: AnalysisResult
  error?: string
}

async function uploadFile(file: File, side: 'front' | 'back'): Promise<string> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('side', side)
  const res = await fetch('/api/upload-kyc', { method: 'POST', body: formData })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? 'Upload failed')
  return data.pathname as string
}

async function analyseFile(file: File): Promise<AnalysisResult> {
  const formData = new FormData()
  formData.append('file', file)
  const res = await fetch('/api/kyc-analyze', { method: 'POST', body: formData })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? 'Analysis failed')
  return data as AnalysisResult
}

export function KycUploadForm({ existingStatus }: { existingStatus?: string }) {
  const router = useRouter()
  const [docType, setDocType] = useState<DocumentType>('ghana_card')
  const [front, setFront] = useState<UploadedFile | null>(null)
  const [back, setBack] = useState<UploadedFile | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const frontRef = useRef<HTMLInputElement>(null)
  const backRef = useRef<HTMLInputElement>(null)

  const handleFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    side: 'front' | 'back'
  ) => {
    const file = e.target.files?.[0]
    if (!file) return
    const preview = URL.createObjectURL(file)
    const setter = side === 'front' ? setFront : setBack

    // Start uploading
    setter({ file, preview, uploading: true, analysing: false })

    try {
      // Run upload and analysis in parallel
      const [pathname, analysis] = await Promise.all([
        uploadFile(file, side),
        analyseFile(file),
      ])
      setter({ file, preview, pathname, uploading: false, analysing: false, analysis })
    } catch (err) {
      setter({
        file,
        preview,
        uploading: false,
        analysing: false,
        error: err instanceof Error ? err.message : 'Failed',
      })
    }
  }

  // Block submission if any uploaded doc fails the AI check
  const analysisBlocking = (state: UploadedFile | null): boolean => {
    if (!state?.analysis) return false
    return state.analysis.verdict === 'fail'
  }

  const handleSubmit = async () => {
    setError('')
    if (!front?.pathname) return setError('Please upload the front of your document.')
    if (docType === 'ghana_card' && !back?.pathname) return setError('Please upload the back of your Ghana Card.')

    // Hard block on failed analysis
    if (analysisBlocking(front)) return setError('Front document failed AI verification. Please upload a valid ID document.')
    if (analysisBlocking(back)) return setError('Back document failed AI verification. Please upload a valid ID document.')

    setSubmitting(true)
    try {
      await submitKyc({
        documentType: docType,
        frontImagePath: front.pathname,
        backImagePath: back?.pathname,
      })
      setDone(true)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  const isResubmit = existingStatus === 'rejected'
  const isAnyUploading = front?.uploading || back?.uploading

  if (done) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
        <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
          <svg className="w-7 h-7 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
        </div>
        <h3 className="text-foreground font-semibold text-lg">Documents submitted</h3>
        <p className="text-muted-foreground text-sm max-w-xs">Your KYC documents are under review. We&apos;ll notify you once verified, usually within 24 hours.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {isResubmit && (
        <div className="bg-[#ef444410] border border-[#ef444430] rounded-lg px-4 py-3 text-sm text-[#ef4444]">
          Your previous submission was rejected. Please upload valid documents and resubmit.
        </div>
      )}

      {/* Document type */}
      <div>
        <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-3">Document type</label>
        <div className="flex gap-3">
          {(['ghana_card', 'passport'] as DocumentType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => { setDocType(type); setBack(null) }}
              className={`flex-1 py-3 px-4 rounded-lg border text-sm font-medium transition-all ${
                docType === type
                  ? 'border-[#F5A623] bg-[#F5A623]/10 text-[#F5A623]'
                  : 'border-border text-muted-foreground hover:border-border hover:text-foreground'
              }`}
            >
              {type === 'ghana_card' ? 'Ghana Card' : 'Passport'}
            </button>
          ))}
        </div>
      </div>

      {/* Front upload */}
      <UploadZone
        label={docType === 'ghana_card' ? 'Ghana Card — Front' : 'Passport — Photo page'}
        state={front}
        inputRef={frontRef}
        onChange={(e) => handleFile(e, 'front')}
      />

      {/* Back upload — only for Ghana Card */}
      {docType === 'ghana_card' && (
        <UploadZone
          label="Ghana Card — Back"
          state={back}
          inputRef={backRef}
          onChange={(e) => handleFile(e, 'back')}
        />
      )}

      {error && (
        <p className="text-[#ef4444] text-sm">{error}</p>
      )}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={submitting || isAnyUploading}
        className="w-full py-3 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {submitting ? (
          <span className="flex items-center justify-center gap-2">
            <span className="w-4 h-4 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
            Submitting...
          </span>
        ) : isResubmit ? 'Resubmit documents' : 'Submit for verification'}
      </button>
    </div>
  )
}

// ─── Analysis Result Badge ─────────────────────────────────────────────────

function AnalysisBadge({ analysis }: { analysis: AnalysisResult }) {
  const verdictConfig = {
    pass: {
      bg: 'bg-emerald-500/10 border-emerald-500/20',
      icon: (
        <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
        </svg>
      ),
      label: 'text-emerald-500',
      dot: 'bg-emerald-500',
    },
    review: {
      bg: 'bg-amber-500/10 border-amber-500/20',
      icon: (
        <svg className="w-4 h-4 text-amber-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
        </svg>
      ),
      label: 'text-amber-400',
      dot: 'bg-amber-400',
    },
    fail: {
      bg: 'bg-[#ef444410] border-[#ef444430]',
      icon: (
        <svg className="w-4 h-4 text-[#ef4444] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      ),
      label: 'text-[#ef4444]',
      dot: 'bg-[#ef4444]',
    },
  }

  const cfg = verdictConfig[analysis.verdict]

  return (
    <div className={`mt-3 rounded-lg border p-3 space-y-2 ${cfg.bg}`}>
      {/* Header row */}
      <div className="flex items-start gap-2">
        {cfg.icon}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs font-semibold uppercase tracking-wider ${cfg.label}`}>
              {analysis.verdict === 'pass' ? 'Passed AI check' : analysis.verdict === 'fail' ? 'Failed AI check' : 'Needs review'}
            </span>
            <span className="text-muted-foreground text-xs">
              {analysis.documentType
                ? analysis.documentType
                : analysis.isIdDocument === false
                ? 'Not an ID document'
                : 'Document type unknown'}
            </span>
            <span className="text-muted-foreground text-xs">· {analysis.confidence} confidence</span>
          </div>
          <p className="text-muted-foreground text-xs mt-0.5 leading-relaxed">{analysis.summary}</p>
        </div>
      </div>

      {/* Flags */}
      {analysis.flags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pl-6">
          {analysis.flags.map((flag, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-[#ef444415] text-[#ef4444] border border-[#ef444430]"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
              {flag}
            </span>
          ))}
        </div>
      )}

      {/* Deepfake / AI signals */}
      {(analysis.isAiGenerated || analysis.isDeepfake || analysis.isTampered) && (
        <div className="flex flex-wrap gap-1.5 pl-6">
          {analysis.isAiGenerated && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#ef444415] text-[#ef4444] border border-[#ef444430]">AI-generated</span>
          )}
          {analysis.isDeepfake && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#ef444415] text-[#ef4444] border border-[#ef444430]">Deepfake detected</span>
          )}
          {analysis.isTampered && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#ef444415] text-[#ef4444] border border-[#ef444430]">Tampering detected</span>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Upload Zone ───────────────────────────────────────────────────────────

function UploadZone({
  label,
  state,
  inputRef,
  onChange,
}: {
  label: string
  state: UploadedFile | null
  inputRef: React.RefObject<HTMLInputElement | null>
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}) {
  return (
    <div>
      <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-2">{label}</label>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={`w-full border-2 border-dashed rounded-lg transition-all ${
          state?.analysis?.verdict === 'fail'
            ? 'border-[#ef4444]/40 bg-[#ef444408]'
            : state?.analysis?.verdict === 'review'
            ? 'border-amber-500/40 bg-amber-500/5'
            : state?.pathname
            ? 'border-emerald-500/40 bg-emerald-500/5'
            : 'border-border hover:border-[#F5A623]/40 bg-sidebar'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept="image/jpeg,image/png,image/webp,image/heic"
          onChange={onChange}
        />
        {state ? (
          <div className="relative p-3">
            <img
              src={state.preview}
              alt="Document preview"
              className="w-full max-h-48 object-contain rounded-md"
            />
            {/* Loading overlay — uploading or analysing */}
            {state.uploading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 rounded-lg gap-2">
                <span className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span className="text-white text-xs">Uploading &amp; analysing...</span>
              </div>
            )}
            {state.error && (
              <p className="text-[#ef4444] text-xs mt-2">{state.error}</p>
            )}
            {state.pathname && !state.uploading && (
              <div className="flex items-center gap-1.5 mt-2 justify-center">
                <svg className="w-3.5 h-3.5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                <span className="text-emerald-500 text-xs">Uploaded</span>
              </div>
            )}
            <p className="text-muted-foreground text-xs mt-1 text-center">Click to replace</p>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-10 gap-2 px-4">
            <svg className="w-8 h-8 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
            </svg>
            <p className="text-muted-foreground text-sm">Click to upload</p>
            <p className="text-muted-foreground text-xs">JPG, PNG, WEBP — max 10MB</p>
          </div>
        )}
      </button>

      {/* Show analysis result below the upload zone */}
      {state?.analysis && !state.uploading && (
        <AnalysisBadge analysis={state.analysis} />
      )}
    </div>
  )
}
