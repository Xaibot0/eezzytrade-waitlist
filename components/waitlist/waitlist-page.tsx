'use client'

import { useState, useEffect, type FormEvent } from 'react'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { joinWaitlist } from '@/app/actions/waitlist'
import { LaunchDateModal } from '@/components/waitlist/launch-date-modal'
import { ReferralPopup } from '@/components/waitlist/referral-popup'
import { CheckCircle2, Loader2, ArrowRight } from 'lucide-react'

// Marks this browser as already having joined so a returning visit can be
// detected and prompted to invite friends, without requiring an account.
const MEMBER_STORAGE_KEY = 'eezzy-waitlist-member'

export function WaitlistPage() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [result, setResult] = useState<{ message: string; position?: number } | null>(null)
  const [showLaunchModal, setShowLaunchModal] = useState(false)
  const [showReferralPopup, setShowReferralPopup] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    // Returning visitor who already joined on this browser — greet them
    // with the referral prompt instead of the signup form flow.
    if (typeof window !== 'undefined' && window.localStorage.getItem(MEMBER_STORAGE_KEY)) {
      setShowReferralPopup(true)
    }
  }, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setStatus('loading')
    setErrorMessage('')

    const res = await joinWaitlist(fullName, email)
    if (res.success) {
      window.localStorage.setItem(MEMBER_STORAGE_KEY, '1')
      // Hold the success card until the launch-date prompt is dismissed, so
      // the popup appears immediately after a successful signup.
      setResult({ message: res.message, position: res.position })
      setShowLaunchModal(true)
      setStatus('idle')
    } else {
      setErrorMessage(res.message)
      setStatus('error')
    }
  }

  return (
    <main className="relative min-h-dvh overflow-hidden bg-background">
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, color-mix(in oklab, var(--primary) 12%, transparent), transparent 55%)',
        }}
      />

      <div className="relative z-10 flex min-h-dvh flex-col items-center px-6 py-16 sm:py-20">
        <div
          className="flex flex-col items-center transition-all duration-700"
          style={{ opacity: mounted ? 1 : 0, transform: mounted ? 'translateY(0)' : 'translateY(12px)' }}
        >
          <Image src="/eezzy-logo.png" alt="EezzyTrade" width={64} height={64} priority className="select-none" />
          <p className="mt-4 text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            EezzyTrade
          </p>
          <span className="mt-3 inline-flex items-center rounded-full border border-primary/30 bg-primary/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
            OTC Desk
          </span>
        </div>

        <div className="mt-10 w-full max-w-lg flex-1">
          {result ? (
            <SuccessCard message={result.message} position={result.position} />
          ) : (
            <>
              <div
                className="text-center transition-all delay-100 duration-700"
                style={{ opacity: mounted ? 1 : 0, transform: mounted ? 'translateY(0)' : 'translateY(12px)' }}
              >
                <h1 className="text-balance text-3xl font-bold leading-tight text-foreground sm:text-4xl">
                  Trading made eezzy is almost here
                </h1>
                <p className="mx-auto mt-3 max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">
                  Join the waitlist to get early access when EezzyTrade opens its doors. No spam, just one email
                  the moment we launch.
                </p>
              </div>

              <form
                onSubmit={handleSubmit}
                className="mt-8 flex flex-col gap-3 transition-all delay-200 duration-700"
                style={{ opacity: mounted ? 1 : 0, transform: mounted ? 'translateY(0)' : 'translateY(12px)' }}
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:gap-3">
                  <input
                    type="text"
                    required
                    minLength={2}
                    placeholder="Full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                    className="h-11 flex-1 rounded-lg border border-border bg-card px-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-ring focus:ring-3 focus:ring-ring/20"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    className="h-11 flex-1 rounded-lg border border-border bg-card px-3.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-ring focus:ring-3 focus:ring-ring/20"
                  />
                </div>

                {status === 'error' && (
                  <p role="alert" className="text-sm text-destructive">
                    {errorMessage}
                  </p>
                )}

                <Button type="submit" size="lg" disabled={status === 'loading'} className="h-11 w-full gap-2 text-sm font-semibold">
                  {status === 'loading' ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                      Joining...
                    </>
                  ) : (
                    <>
                      Join the waitlist
                      <ArrowRight className="size-4" aria-hidden />
                    </>
                  )}
                </Button>
              </form>
            </>
          )}
        </div>

        <p
          className="mt-10 text-center text-xs text-muted-foreground transition-all delay-500 duration-700"
          style={{ opacity: mounted ? 1 : 0 }}
        >
          &copy; {new Date().getFullYear()} EezzyTrade. All rights reserved.
        </p>
      </div>

      <LaunchDateModal open={showLaunchModal} onClose={() => setShowLaunchModal(false)} />
      <ReferralPopup open={showReferralPopup} onClose={() => setShowReferralPopup(false)} />
    </main>
  )
}

function SuccessCard({ message, position }: { message: string; position?: number }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const frame = requestAnimationFrame(() => setVisible(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <div
      className="flex flex-col items-center rounded-2xl border border-border bg-card px-6 py-10 text-center transition-all duration-500"
      style={{ opacity: visible ? 1 : 0, transform: visible ? 'scale(1)' : 'scale(0.94)' }}
    >
      <div
        className="flex size-16 items-center justify-center rounded-full bg-primary/10 transition-all delay-150 duration-500"
        style={{ opacity: visible ? 1 : 0, transform: visible ? 'scale(1)' : 'scale(0.5)' }}
      >
        <CheckCircle2 className="size-8 text-primary" aria-hidden />
      </div>

      <h2 className="mt-5 text-2xl font-bold text-foreground">You&apos;re on the list!</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{message}</p>

      {typeof position === 'number' && (
        <div className="mt-6 flex flex-col items-center rounded-lg border border-primary/30 bg-primary/5 px-6 py-4">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Your position</span>
          <span className="mt-1 font-mono text-3xl font-bold text-primary">#{position}</span>
        </div>
      )}

      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
        We&apos;ll email you the moment EezzyTrade goes live. Keep an eye on your inbox.
      </p>
    </div>
  )
}
