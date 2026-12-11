'use client'

/**
 * InactivityGuard — auto signs out users after 15 minutes of inactivity.
 * Shows a warning modal at 13 minutes with a 2-minute countdown.
 * Any user interaction (mouse, key, scroll, touch) resets the timer.
 */

import { useEffect, useRef, useState, useCallback } from 'react'

const INACTIVE_MS     = 15 * 60 * 1000 // 15 minutes
const WARNING_MS      = 13 * 60 * 1000 // show warning at 13 minutes
const EVENTS          = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'] as const

export function InactivityGuard() {
  const warningTimerRef    = useRef<ReturnType<typeof setTimeout> | null>(null)
  const logoutTimerRef     = useRef<ReturnType<typeof setTimeout> | null>(null)
  const countdownRef       = useRef<ReturnType<typeof setInterval> | null>(null)
  const [showWarning, setShowWarning]   = useState(false)
  const [countdown, setCountdown]       = useState(120) // seconds remaining

  const clearTimers = useCallback(() => {
    if (warningTimerRef.current)  clearTimeout(warningTimerRef.current)
    if (logoutTimerRef.current)   clearTimeout(logoutTimerRef.current)
    if (countdownRef.current)     clearInterval(countdownRef.current)
  }, [])

  const signOut = useCallback(async () => {
    clearTimers()
    setShowWarning(false)
    try {
      await fetch('/api/auth/sign-out', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
    } catch {}
    document.cookie = 'better-auth.session_token=; Max-Age=0; path=/'
    document.cookie = '__Secure-better-auth.session_token=; Max-Age=0; path=/'
    window.location.href = '/sign-in?reason=inactivity'
  }, [clearTimers])

  const startTimers = useCallback(() => {
    clearTimers()
    setShowWarning(false)

    warningTimerRef.current = setTimeout(() => {
      setShowWarning(true)
      setCountdown(120)

      // Countdown tick
      countdownRef.current = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            clearInterval(countdownRef.current!)
            return 0
          }
          return prev - 1
        })
      }, 1_000)

      // Auto sign out after 2 more minutes
      logoutTimerRef.current = setTimeout(() => {
        signOut()
      }, 2 * 60 * 1000)
    }, WARNING_MS)
  }, [clearTimers, signOut])

  const handleActivity = useCallback(() => {
    if (showWarning) return // don't reset once warning is visible
    startTimers()
  }, [showWarning, startTimers])

  useEffect(() => {
    startTimers()
    EVENTS.forEach(e => window.addEventListener(e, handleActivity, { passive: true }))
    return () => {
      clearTimers()
      EVENTS.forEach(e => window.removeEventListener(e, handleActivity))
    }
  }, [startTimers, handleActivity, clearTimers])

  const handleStaySignedIn = () => {
    clearTimers()
    setShowWarning(false)
    startTimers()
  }

  if (!showWarning) return null

  const mins = Math.floor(countdown / 60)
  const secs = countdown % 60

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="inactivity-title"
      aria-describedby="inactivity-desc"
    >
      <div className="bg-card border border-border rounded-xl shadow-2xl w-full max-w-sm mx-4 p-6 space-y-5">
        {/* Icon */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
          </div>
          <div>
            <p id="inactivity-title" className="text-foreground font-semibold text-sm">Session expiring soon</p>
            <p className="text-muted-foreground text-xs mt-0.5">You&apos;ve been inactive</p>
          </div>
        </div>

        {/* Countdown */}
        <div className="bg-sidebar border border-border rounded-lg p-4 text-center">
          <p className="text-4xl font-mono font-bold text-[#F5A623] tabular-nums">
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </p>
          <p id="inactivity-desc" className="text-muted-foreground text-xs mt-1.5">
            You will be signed out automatically
          </p>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handleStaySignedIn}
            className="flex-1 py-2.5 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors"
          >
            Stay signed in
          </button>
          <button
            onClick={signOut}
            className="flex-1 py-2.5 bg-sidebar border border-border text-muted-foreground rounded-md text-sm hover:text-foreground hover:border-foreground/20 transition-colors"
          >
            Sign out now
          </button>
        </div>
      </div>
    </div>
  )
}
