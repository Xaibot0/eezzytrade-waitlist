'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

const NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Governance', href: '/governance' },
  { label: 'Privacy', href: '/privacy' },
]

interface Props {
  children: React.ReactNode
}

export function LegalLayout({ children }: Props) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileOpen])

  return (
    <div className="min-h-screen bg-sidebar flex flex-col overflow-x-hidden">

      {/* ── NAV ── */}
      <header className="fixed inset-x-0 top-0 z-50 bg-sidebar/90 backdrop-blur-md border-b border-white/[0.06]">
        <nav className="max-w-6xl mx-auto px-6 h-[68px] flex items-center justify-between gap-4">

          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-full border border-[#F5A623]/40 flex items-center justify-center">
              <Image src="/eezzy-logo.png" alt="EezzyTrade" width={22} height={22} priority />
            </div>
            <span className="text-foreground font-semibold text-[15px] tracking-tight">EezzyTrade</span>
          </Link>

          {/* Centered page links — desktop */}
          <div className="hidden md:flex items-center gap-1 absolute left-1/2 -translate-x-1/2">
            {NAV_LINKS.map(({ label, href }) => {
              const active = pathname === href
              return (
                <Link
                  key={href}
                  href={href}
                  className={[
                    'relative px-4 py-1.5 text-sm font-medium transition-colors rounded-md',
                    active ? 'text-foreground' : 'text-muted-foreground hover:text-muted-foreground',
                  ].join(' ')}
                >
                  {label}
                  {active && (
                    <span className="absolute inset-x-4 -bottom-[1px] h-[2px] bg-[#F5A623] rounded-full" />
                  )}
                </Link>
              )
            })}
          </div>

          {/* Mobile hamburger */}
          <button
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="md:hidden w-9 h-9 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          >
            {mobileOpen ? (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
              </svg>
            )}
          </button>
        </nav>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-white/[0.06] bg-sidebar px-6 pb-6 pt-4 flex flex-col gap-1">
            {NAV_LINKS.map(({ label, href }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={[
                  'py-2.5 text-sm font-medium border-b border-white/[0.05]',
                  pathname === href ? 'text-foreground' : 'text-muted-foreground',
                ].join(' ')}
              >
                {label}
              </Link>
            ))}

          </div>
        )}
      </header>

      {/* ── PAGE CONTENT ── */}
      <main className="flex-1 pt-[68px]">
        {children}
      </main>

      {/* ── FOOTER ── */}
      <footer className="border-t border-white/[0.06] py-10 mt-20">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-2.5">
            <Image src="/eezzy-logo.png" alt="EezzyTrade" width={20} height={20} />
            <span className="text-muted-foreground/70 text-sm">
              &copy; {new Date().getFullYear()} EezzyTrade. All rights reserved.
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground/70">
            <Link href="/about" className="hover:text-muted-foreground transition-colors">About</Link>
            <Link href="/governance" className="hover:text-muted-foreground transition-colors">Governance</Link>
            <Link href="/privacy" className="hover:text-muted-foreground transition-colors">Privacy Policy</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
