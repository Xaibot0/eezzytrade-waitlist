import Link from 'next/link'

type KycStatus = 'not_submitted' | 'pending' | 'approved' | 'rejected'

export function KycBanner({ status }: { status: KycStatus }) {
  if (status === 'approved') return null

  const config = {
    not_submitted: {
      bg: 'bg-[#F5A623]/10 border-[#F5A623]/20',
      text: 'text-[#F5A623]',
      sub: 'text-[#F5A623]/70',
      icon: (
        <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
        </svg>
      ),
      message: 'Complete KYC to unlock full trading access.',
      cta: 'Verify now',
    },
    pending: {
      bg: 'bg-amber-500/10 border-amber-500/20',
      text: 'text-amber-400',
      sub: 'text-amber-400/70',
      icon: (
        <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      message: 'KYC verification is in progress — usually within 24 hours.',
      cta: 'View status',
    },
    rejected: {
      bg: 'bg-[#ef444410] border-[#ef444430]',
      text: 'text-[#ef4444]',
      sub: 'text-[#ef4444]/70',
      icon: (
        <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
        </svg>
      ),
      message: 'Your KYC was rejected. Please resubmit valid documents.',
      cta: 'Resubmit',
    },
  }

  const c = config[status]

  return (
    <div className={`flex items-start justify-between gap-3 px-4 py-3 rounded-lg border mb-6 ${c.bg}`}>
      <div className="flex items-start gap-2">
        <span className={c.text}>{c.icon}</span>
        <p className={`text-sm font-medium ${c.text}`}>{c.message}</p>
      </div>
      <Link
        href="/dashboard/kyc"
        className={`text-xs font-semibold shrink-0 underline underline-offset-2 ${c.text}`}
      >
        {c.cta}
      </Link>
    </div>
  )
}
