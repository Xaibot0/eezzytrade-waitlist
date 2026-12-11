'use client'

import { useState } from 'react'
import type { SiteNotice } from '@/lib/db/schema'

const styles = {
  info: {
    bar: 'bg-[#1a2a3a] border-b border-[#1e4a6e]',
    icon: 'text-[#3b9ede]',
    text: 'text-[#a8d4f0]',
    close: 'text-[#5a9abf] hover:text-[#a8d4f0]',
    dot: 'bg-[#3b9ede]',
  },
  warning: {
    bar: 'bg-[#2a1f0a] border-b border-[#6b4a0a]',
    icon: 'text-[#F5A623]',
    text: 'text-[#f5c96a]',
    close: 'text-[#c47c10] hover:text-[#f5c96a]',
    dot: 'bg-[#F5A623]',
  },
  success: {
    bar: 'bg-[#0a2a15] border-b border-[#0a6b2a]',
    icon: 'text-[#22c55e]',
    text: 'text-[#6ee79a]',
    close: 'text-[#15803d] hover:text-[#6ee79a]',
    dot: 'bg-[#22c55e]',
  },
  critical: {
    bar: 'bg-[#2a0a0a] border-b border-[#6b0a0a]',
    icon: 'text-[#ef4444]',
    text: 'text-[#fca5a5]',
    close: 'text-[#b91c1c] hover:text-[#fca5a5]',
    dot: 'bg-[#ef4444]',
  },
}

const icons = {
  info: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
    </svg>
  ),
  warning: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
    </svg>
  ),
  success: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  critical: (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
    </svg>
  ),
}

export function SitewideNoticeBanner({ notice }: { notice: SiteNotice }) {
  const [dismissed, setDismissed] = useState(false)
  const type = (notice.type as keyof typeof styles) ?? 'info'
  const s = styles[type] ?? styles.info

  if (dismissed) return null

  return (
    <div className={`w-full px-4 py-2.5 ${s.bar}`}>
      <div className="max-w-6xl mx-auto flex items-center gap-3">
        {/* Pulsing dot */}
        <span className="relative flex shrink-0">
          <span className={`animate-ping absolute inline-flex h-2 w-2 rounded-full opacity-60 ${s.dot}`} />
          <span className={`relative inline-flex h-2 w-2 rounded-full ${s.dot}`} />
        </span>

        {/* Icon */}
        <span className={s.icon}>{icons[type]}</span>

        {/* Message */}
        <p className={`flex-1 text-xs sm:text-sm font-mono leading-relaxed ${s.text}`}>
          {notice.message}
        </p>

        {/* Dismiss */}
        {notice.isDismissible && (
          <button
            onClick={() => setDismissed(true)}
            className={`shrink-0 p-1 rounded transition-colors ${s.close}`}
            aria-label="Dismiss notice"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}
