'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'

export function LandingHero() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.opacity = '0'
    el.style.transform = 'translateY(24px)'
    const t = setTimeout(() => {
      el.style.transition = 'opacity 0.9s cubic-bezier(0.4,0,0.2,1), transform 0.9s cubic-bezier(0.4,0,0.2,1)'
      el.style.opacity = '1'
      el.style.transform = 'translateY(0)'
    }, 400)
    return () => clearTimeout(t)
  }, [])

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16">
      {/* Subtle background grid */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
          backgroundSize: '80px 80px',
        }}
      />
      {/* Gold glow */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full opacity-[0.04] pointer-events-none"
        style={{ background: 'radial-gradient(circle, #F5A623 0%, transparent 70%)' }}
      />

      <div ref={ref} className="relative z-10 text-center px-6 max-w-4xl mx-auto">
        <div className="inline-flex items-center gap-2 border border-border rounded-full px-4 py-1.5 mb-8">
          <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e] animate-pulse" />
          <span className="text-muted-foreground text-xs tracking-wide">Live OTC Trading</span>
        </div>

        <h1 className="text-5xl md:text-7xl font-bold text-foreground leading-[1.05] tracking-tight text-balance">
          Buy &amp; sell crypto<br />
          the <span className="text-[#F5A623]">eezzy</span> way.
        </h1>

        <p className="mt-6 text-muted-foreground text-lg md:text-xl leading-relaxed max-w-xl mx-auto text-pretty">
          Manual OTC exchange with real human support. Lock your rate, pay, and receive crypto — fast and secure.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/sign-up"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#F5A623] text-[#080808] font-semibold px-8 py-3.5 rounded-md hover:bg-[#d9921e] transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
          >
            Start trading
          </Link>
          <Link
            href="/sign-in"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 border border-border text-foreground px-8 py-3.5 rounded-md hover:border-border hover:bg-card transition-all duration-200"
          >
            Sign in
          </Link>
        </div>

        {/* Stats row */}
        <div className="mt-20 grid grid-cols-3 gap-8 max-w-lg mx-auto border-t border-border pt-10">
          {[
            { value: '10K+', label: 'Users' },
            { value: '99.9%', label: 'Uptime' },
            { value: '< 30min', label: 'Settlement' },
          ].map((s) => (
            <div key={s.label} className="text-center">
              <p className="text-2xl font-bold text-foreground">{s.value}</p>
              <p className="text-muted-foreground text-xs mt-1 uppercase tracking-widest">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
