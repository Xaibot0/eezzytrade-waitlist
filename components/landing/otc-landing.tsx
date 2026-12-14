'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AccessRequestModal } from './access-request-modal'
import { StartTradingModal } from './start-trading-modal'

const NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Blockchair', href: '/blockchair' },
  { label: 'Governance', href: '/governance' },
  { label: 'Privacy', href: '/privacy' },
]

export function OTCLandingPage({ hasNotice = false }: { hasNotice?: boolean }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [accessOpen, setAccessOpen] = useState(false)
  const [tradeOpen, setTradeOpen] = useState(false)

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileOpen])

  return (
    <div className="dark min-h-screen flex flex-col overflow-x-hidden" style={{ background: '#0d0d0d', colorScheme: 'dark' }}>

      {/* ─── NAV ─── */}
      <header className={`fixed inset-x-0 z-50 backdrop-blur-md border-b border-white/[0.06] ${hasNotice ? 'top-[40px]' : 'top-0'}`} style={{ background: 'rgba(13,13,13,0.85)' }}>
        <nav className="max-w-6xl mx-auto px-6 h-[68px] flex items-center justify-between gap-4">

          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-full border border-[#F5A623]/40 flex items-center justify-center">
              <Image src="/eezzy-logo.png" alt="EezzyTrade" width={22} height={22} priority />
            </div>
            <span className="text-foreground font-semibold text-[15px] tracking-tight">EezzyTrade</span>
          </Link>

          {/* Centered nav links — desktop */}
          <div className="hidden md:flex items-center gap-1 absolute left-1/2 -translate-x-1/2">
            {NAV_LINKS.map(({ label, href }) => (
              <Link
                key={href}
                href={href}
                className="relative px-4 py-1.5 text-sm font-light text-muted-foreground hover:text-foreground transition-colors rounded-md"
              >
                {label}
                {href === '/' && (
                  <span className="absolute inset-x-4 -bottom-[1px] h-[2px] bg-[#F5A623] rounded-full" />
                )}
              </Link>
            ))}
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
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeInOut' }}
              className="md:hidden overflow-hidden border-t border-white/[0.05]" style={{ background: '#0d0d0d' }}
            >
              <div className="px-6 pb-6 pt-4 flex flex-col gap-1">
                {NAV_LINKS.map(({ label, href }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className="py-2.5 text-sm font-light text-muted-foreground border-b border-white/[0.05] hover:text-foreground transition-colors"
                  >
                    {label}
                  </Link>
                ))}

              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ─── HERO ─── */}
      <main className="flex-1 flex flex-col">
        <section className="relative min-h-screen overflow-hidden bg-[#FAF9F5]">
          <div className="relative w-full max-w-6xl mx-auto px-6 pt-[120px] min-h-screen flex flex-col lg:flex-row lg:items-end gap-10 lg:gap-6">

          {/* Copy */}
          <div className="relative z-10 flex flex-col items-start gap-6 lg:flex-1 lg:self-center lg:pb-12">

            {/* Display headline */}
            <h1 className="font-bold leading-[1.08] tracking-tight text-balance max-w-2xl"
              style={{ fontSize: 'clamp(2.4rem, 5.5vw, 4.75rem)' }}
            >
              <span className="text-[#161616]">Africa&apos;s First and Only F2F (Face2Face)</span>
              <br />
              <span className="text-[#A8741A]">crypto platform.</span>
            </h1>

            {/* Sub-headline */}
            <p
              className="text-[#55524B] font-light leading-relaxed max-w-md"
              style={{ fontSize: 'clamp(0.95rem, 1.5vw, 1.1rem)' }}
            >
              We have the liquidity you need. Execute large crypto orders
              directly, privately, and at rates that actually move the needle.
            </p>

            {/* CTA buttons — rectangular, exactly like reference */}
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => setTradeOpen(true)}
                aria-haspopup="dialog"
                className="inline-flex items-center h-12 px-8 text-sm font-semibold text-[#0d0d0d] bg-[#F5A623] hover:bg-[#e89e1a] active:scale-[0.97] transition-all duration-150"
                style={{ letterSpacing: '0.01em' }}
              >
                Trade Now (Instant)
              </button>
              <button
                type="button"
                onClick={() => setAccessOpen(true)}
                aria-haspopup="dialog"
                className="inline-flex items-center h-12 px-8 text-sm font-normal text-[#161616] border border-[#161616]/30 hover:border-[#161616]/70 hover:bg-[#161616]/5 transition-all duration-150"
                style={{ letterSpacing: '0.01em' }}
              >
                Join Eezzy
              </button>
            </div>
            <AccessRequestModal open={accessOpen} onClose={() => setAccessOpen(false)} />
            <StartTradingModal open={tradeOpen} onClose={() => setTradeOpen(false)} />

          </div>

          {/* Phone visual — cropped from the source artwork at native resolution so it stays sharp */}
          <div
            role="img"
            aria-label="EezzyTrade app showing the Bitcoin price chart"
            className="relative w-full max-w-[400px] lg:max-w-[480px] mx-auto lg:mx-0 shrink-0 aspect-[520/630] bg-no-repeat"
            style={{
              backgroundImage: 'url(/hero-trade.png)',
              backgroundSize: '230.77% auto',
              backgroundPosition: '97.06% 0',
            }}
          />
          </div>
        </section>

        {/* ─── FOOTER ─── */}
        <footer className="border-t border-white/[0.05] py-8" style={{ background: '#0d0d0d' }}>
          <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Image src="/eezzy-logo.png" alt="EezzyTrade" width={20} height={20} />
              <span className="text-muted-foreground/70 text-xs font-light">
                &copy; {new Date().getFullYear()} EezzyTrade. All rights reserved.
              </span>
            </div>

          </div>
        </footer>
      </main>

    </div>
  )
}
