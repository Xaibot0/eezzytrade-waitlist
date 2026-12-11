'use client'

import { useState } from 'react'
import { reviewKyc } from '@/app/actions/kyc'

type Submission = {
  id: string
  userId: string
  userName: string | null
  userEmail: string | null
  documentType: string
  frontImagePath: string
  backImagePath: string | null
  status: string
  submittedAt: Date
  reviewNote: string | null
  reviewedAt: Date | null
}

function DocImage({ pathname, label }: { pathname: string; label: string }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <div>
      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1.5">{label}</p>
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="block w-full rounded-lg overflow-hidden border border-border hover:border-[#F5A623]/40 transition-colors"
      >
        <img
          src={`/api/kyc-file?pathname=${encodeURIComponent(pathname)}`}
          alt={label}
          className="w-full max-h-52 object-contain bg-background"
        />
      </button>
      {expanded && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setExpanded(false)}
        >
          <img
            src={`/api/kyc-file?pathname=${encodeURIComponent(pathname)}`}
            alt={label}
            className="max-w-full max-h-full rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  )
}

function ReviewCard({ sub, onDone }: { sub: Submission; onDone: () => void }) {
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState<'approve' | 'reject' | null>(null)
  const [error, setError] = useState('')

  const handle = async (decision: 'approved' | 'rejected') => {
    if (decision === 'rejected' && !note.trim()) {
      return setError('Please provide a rejection note so the user knows what to fix.')
    }
    setError('')
    setLoading(decision === 'approved' ? 'approve' : 'reject')
    try {
      await reviewKyc({ submissionId: sub.id, decision, note: note.trim() || undefined })
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review')
      setLoading(null)
    }
  }

  const docLabel = sub.documentType === 'ghana_card' ? 'Ghana Card' : 'Passport'

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-foreground font-semibold text-sm">{sub.userName ?? 'Unknown'}</p>
          <p className="text-muted-foreground text-xs">{sub.userEmail}</p>
        </div>
        <div className="text-right shrink-0">
          <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
            sub.status === 'pending' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
            sub.status === 'approved' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' :
            'bg-[#ef444415] text-[#ef4444] border border-[#ef444430]'
          }`}>{sub.status}</span>
          <p className="text-muted-foreground text-xs mt-1">{docLabel}</p>
        </div>
      </div>

      {/* Images */}
      <div className={`grid gap-3 ${sub.backImagePath ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <DocImage pathname={sub.frontImagePath} label={sub.documentType === 'ghana_card' ? 'Front' : 'Photo page'} />
        {sub.backImagePath && <DocImage pathname={sub.backImagePath} label="Back" />}
      </div>

      <p className="text-muted-foreground text-xs">
        Submitted {new Date(sub.submittedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
      </p>

      {/* Review actions — only for pending */}
      {sub.status === 'pending' && (
        <div className="space-y-3 pt-2 border-t border-border">
          <div>
            <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-1.5">
              Note <span className="text-muted-foreground normal-case">(required for rejection)</span>
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Document blurry, wrong document type..."
              className="w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-3 py-2.5 placeholder:text-muted-foreground/70 focus:outline-none focus:border-[#F5A623] resize-none transition-colors"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          {error && <p className="text-[#ef4444] text-xs">{error}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!!loading}
              onClick={() => handle('rejected')}
              className="flex-1 py-2.5 border border-[#ef444430] text-[#ef4444] rounded-md text-sm font-medium hover:bg-[#ef444410] transition-colors disabled:opacity-50"
            >
              {loading === 'reject' ? (
                <span className="flex items-center justify-center gap-1.5">
                  <span className="w-3.5 h-3.5 border-2 border-[#ef4444] border-t-transparent rounded-full animate-spin" />
                  Rejecting...
                </span>
              ) : 'Reject'}
            </button>
            <button
              type="button"
              disabled={!!loading}
              onClick={() => handle('approved')}
              className="flex-1 py-2.5 bg-emerald-500 text-foreground rounded-md text-sm font-medium hover:bg-emerald-600 transition-colors disabled:opacity-50"
            >
              {loading === 'approve' ? (
                <span className="flex items-center justify-center gap-1.5">
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Approving...
                </span>
              ) : 'Approve'}
            </button>
          </div>
        </div>
      )}

      {/* Reviewed state */}
      {sub.status !== 'pending' && sub.reviewNote && (
        <div className="pt-2 border-t border-border">
          <p className="text-muted-foreground text-xs">Review note: <span className="text-muted-foreground">{sub.reviewNote}</span></p>
        </div>
      )}
    </div>
  )
}

export function KycReviewer({
  submissions: initial,
  stats,
}: {
  submissions: Submission[]
  stats: { total: number; pending: number; approved: number; rejected: number }
}) {
  const [submissions, setSubmissions] = useState(initial)
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending')

  const filtered = filter === 'all' ? submissions : submissions.filter(s => s.status === filter)

  const handleDone = (id: string) => {
    // Optimistically remove from pending view
    setSubmissions(prev => prev.filter(s => s.id !== id))
  }

  const statCards = [
    { label: 'Pending', value: stats.pending, color: 'text-amber-400', border: 'border-amber-500/20', bg: 'bg-amber-500/5' },
    { label: 'Approved', value: stats.approved, color: 'text-emerald-500', border: 'border-emerald-500/20', bg: 'bg-emerald-500/5' },
    { label: 'Rejected', value: stats.rejected, color: 'text-[#ef4444]', border: 'border-[#ef444430]', bg: 'bg-[#ef444410]' },
    { label: 'Total', value: stats.total, color: 'text-foreground', border: 'border-border', bg: 'bg-card' },
  ]

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map(({ label, value, color, border, bg }) => (
          <div key={label} className={`rounded-xl border p-4 ${bg} ${border}`}>
            <p className="text-muted-foreground text-xs uppercase tracking-wider">{label}</p>
            <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 bg-card border border-border rounded-lg p-1 w-fit">
        {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all capitalize ${
              filter === f ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-muted-foreground'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Submission grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center mb-3">
            <svg className="w-6 h-6 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
            </svg>
          </div>
          <p className="text-muted-foreground text-sm">No {filter === 'all' ? '' : filter} submissions</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((sub) => (
            <ReviewCard
              key={sub.id}
              sub={sub as Submission}
              onDone={() => handleDone(sub.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
