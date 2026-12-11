import { getUserKycStatus } from '@/app/actions/kyc'
import { KycUploadForm } from '@/components/dashboard/kyc-upload-form'
import { requireAuth } from '@/lib/utils-auth'

const statusConfig = {
  not_submitted: {
    color: 'text-muted-foreground',
    bg: 'bg-secondary border-border',
    icon: null,
    title: 'Verify your identity',
    description: 'Submit your Ghana Card or Passport to unlock full trading access.',
  },
  pending: {
    color: 'text-amber-400',
    bg: 'bg-amber-500/5 border-amber-500/20',
    icon: 'pending',
    title: 'Verification in progress',
    description: 'Your documents are being reviewed. This usually takes up to 24 hours.',
  },
  approved: {
    color: 'text-emerald-500',
    bg: 'bg-emerald-500/5 border-emerald-500/20',
    icon: 'approved',
    title: 'Identity verified',
    description: 'Your account is fully verified. You have full trading access.',
  },
  rejected: {
    color: 'text-[#ef4444]',
    bg: 'bg-[#ef444410] border-[#ef444430]',
    icon: 'rejected',
    title: 'Verification rejected',
    description: 'Your submission was rejected. Please check the note below and resubmit valid documents.',
  },
}

export default async function KycPage() {
  await requireAuth()
  const submission = await getUserKycStatus()
  const status = (submission?.status ?? 'not_submitted') as keyof typeof statusConfig
  const config = statusConfig[status]
  const canSubmit = status === 'not_submitted' || status === 'rejected'

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Identity Verification</h2>
        <p className="text-muted-foreground text-sm mt-1">
          KYC verification is required to trade on EezzyTrade.
        </p>
      </div>

      {/* Status card */}
      <div className={`rounded-xl border p-5 ${config.bg}`}>
        <div className="flex items-start gap-3">
          <div className="mt-0.5">
            {status === 'approved' && (
              <svg className="w-5 h-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
            )}
            {status === 'pending' && (
              <svg className="w-5 h-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            )}
            {status === 'rejected' && (
              <svg className="w-5 h-5 text-[#ef4444]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            )}
            {status === 'not_submitted' && (
              <svg className="w-5 h-5 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg>
            )}
          </div>
          <div>
            <p className={`font-semibold text-sm ${config.color}`}>{config.title}</p>
            <p className="text-muted-foreground text-sm mt-0.5">{config.description}</p>
            {status === 'rejected' && submission?.reviewNote && (
              <p className="text-[#ef4444] text-sm mt-2 font-medium">
                Rejection note: {submission.reviewNote}
              </p>
            )}
            {submission?.submittedAt && (
              <p className="text-muted-foreground text-xs mt-2">
                Submitted {new Date(submission.submittedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Upload form */}
      {canSubmit && (
        <div className="bg-card border border-border rounded-xl p-6">
          <h3 className="text-foreground font-semibold mb-5">Upload your documents</h3>
          <KycUploadForm existingStatus={status} />
        </div>
      )}
    </div>
  )
}
