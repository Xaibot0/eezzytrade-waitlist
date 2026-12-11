'use client'

import Link from 'next/link'
import type { KycStatus } from '@/lib/db/schema'

interface KycGateProps {
  status: KycStatus
  children: React.ReactNode
}

const STATUS_CONFIG = {
  not_submitted: {
    icon: (
      <svg className="w-12 h-12 text-[#f59e0b]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0 3.75h.008v.008H12v-.008z" />
      </svg>
    ),
    title: 'Identity Verification Required',
    description: 'You need to verify your identity before you can trade. This takes less than 2 minutes — just upload a photo of your passport or Ghana Card.',
    cta: 'Verify My Identity',
    href: '/dashboard/kyc',
    badgeBg: 'bg-[#f59e0b]/10',
    badgeBorder: 'border-[#f59e0b]/20',
    badgeText: 'text-[#f59e0b]',
    badge: 'Not Verified',
  },
  pending: {
    icon: (
      <svg className="w-12 h-12 text-[#3b82f6]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    title: 'Verification Under Review',
    description: 'Your documents have been submitted and are being reviewed by our team. You will be notified once your identity is verified — this usually takes under 24 hours.',
    cta: 'View KYC Status',
    href: '/dashboard/kyc',
    badgeBg: 'bg-[#3b82f6]/10',
    badgeBorder: 'border-[#3b82f6]/20',
    badgeText: 'text-[#3b82f6]',
    badge: 'Under Review',
  },
  rejected: {
    icon: (
      <svg className="w-12 h-12 text-[#ef4444]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
      </svg>
    ),
    title: 'Verification Rejected',
    description: 'Your identity verification was not approved. Please review the feedback from our team and resubmit with a clearer image of your document.',
    cta: 'Resubmit Documents',
    href: '/dashboard/kyc',
    badgeBg: 'bg-[#ef4444]/10',
    badgeBorder: 'border-[#ef4444]/20',
    badgeText: 'text-[#ef4444]',
    badge: 'Rejected',
  },
}

export function KycGate({ status, children }: KycGateProps) {
  if (status === 'approved') return <>{children}</>

  const config = STATUS_CONFIG[status]

  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
      {/* Status badge */}
      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border mb-6 ${config.badgeBg} ${config.badgeBorder} ${config.badgeText}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${config.badgeText.replace('text-', 'bg-')}`} />
        {config.badge}
      </span>

      {/* Icon */}
      <div className="mb-5">
        {config.icon}
      </div>

      {/* Text */}
      <h3 className="text-white font-semibold text-lg mb-2">{config.title}</h3>
      <p className="text-muted-foreground text-sm leading-relaxed max-w-sm mb-8">
        {config.description}
      </p>

      {/* CTA */}
      <Link
        href={config.href}
        className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary/90 text-black text-sm font-semibold rounded-lg transition-colors"
      >
        {config.cta}
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
        </svg>
      </Link>
    </div>
  )
}
