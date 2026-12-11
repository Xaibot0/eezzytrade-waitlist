'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { authClient } from '@/lib/auth-client'

function ResetPasswordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const emailParam = searchParams.get('email') ?? ''

  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)

  const inputClass =
    'w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground/70 focus:outline-none focus:border-[#F5A623] transition-colors'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!otp.trim() || otp.length !== 6) {
      setError('Enter the 6-digit code sent to your email.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setLoading(true)
    try {
      await authClient.emailOtp.resetPassword({
        email: emailParam,
        otp: otp.trim(),
        password,
      })
      setSuccess(true)
      setTimeout(() => router.push('/sign-in'), 2000)
    } catch {
      setError('Invalid or expired code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    setResending(true)
    setResent(false)
    setError('')
    try {
      await authClient.emailOtp.sendVerificationOtp({
        email: emailParam,
        type: 'forget-password',
      })
      setResent(true)
    } catch {
      setError('Failed to resend code. Please try again.')
    } finally {
      setResending(false)
    }
  }

  if (!emailParam) {
    return (
      <div className="h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-muted-foreground text-sm">No email address provided.</p>
          <Link href="/forgot-password" className="text-[#F5A623] text-sm hover:text-[#f5a623cc] transition-colors">
            Go back
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen bg-background flex overflow-hidden">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden lg:sticky lg:top-0 lg:h-screen">
        <Image src="/trading-bg.png" alt="Trading desk" fill className="object-cover object-center" priority />
        <div className="absolute inset-0 bg-gradient-to-br from-black/80 via-black/60 to-black/40" />
        <div className="absolute bottom-0 left-0 w-96 h-64 bg-[#F5A623]/10 blur-3xl rounded-full" />
        <div className="relative z-10 flex flex-col justify-between h-full p-12 w-full">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full border border-[#F5A623]/50 flex items-center justify-center">
              <Image src="/eezzy-logo.png" alt="EezzyTrade" width={20} height={20} />
            </div>
            <span className="text-white font-semibold text-[15px] tracking-tight">EezzyTrade</span>
          </Link>
          <div className="space-y-5">
            <p className="text-[#F5A623] text-xs uppercase tracking-[0.25em] font-medium">Account Recovery</p>
            <h2 className="text-4xl font-bold text-white leading-tight tracking-tight">
              Create a new<br />
              <span className="text-[#F5A623]">password.</span>
            </h2>
            <p className="text-white/60 text-sm leading-relaxed max-w-xs font-light">
              Enter the 6-digit code sent to your email along with your new password.
            </p>
          </div>
          <p className="text-white/30 text-xs">© {new Date().getFullYear()} EezzyTrade. All rights reserved.</p>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 self-stretch flex flex-col items-center justify-center overflow-y-auto p-6 bg-background">
        <div className="w-full max-w-sm space-y-8 bg-card border border-border rounded-2xl p-8 shadow-sm">
          <div className="lg:hidden flex justify-center">
            <Link href="/" className="flex items-center gap-3">
              <Image src="/eezzy-logo.png" alt="EezzyTrade" width={32} height={32} />
              <span className="text-foreground font-semibold text-lg">EezzyTrade</span>
            </Link>
          </div>

          {success ? (
            <div className="text-center space-y-3 py-4">
              <div className="w-12 h-12 rounded-full bg-[#22c55e]/10 border border-[#22c55e]/30 flex items-center justify-center mx-auto">
                <svg className="w-6 h-6 text-[#22c55e]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <p className="text-foreground font-semibold">Password reset successfully</p>
              <p className="text-muted-foreground text-sm">Redirecting you to sign in...</p>
            </div>
          ) : (
            <>
              <div>
                <h1 className="text-2xl font-bold text-foreground">Set new password</h1>
                <p className="text-muted-foreground text-sm mt-1">
                  Code sent to <span className="text-foreground">{emailParam}</span>
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground uppercase tracking-wider">6-digit code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="000000"
                    className={`${inputClass} tracking-[0.4em] text-center text-lg font-semibold`}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    autoFocus
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground uppercase tracking-wider">New password</label>
                  <input
                    type="password"
                    placeholder="Minimum 8 characters"
                    className={inputClass}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground uppercase tracking-wider">Confirm password</label>
                  <input
                    type="password"
                    placeholder="Repeat your new password"
                    className={inputClass}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>

                {error && <p className="text-red-500 text-sm">{error}</p>}

                <button
                  type="submit"
                  disabled={loading || !otp || !password || !confirmPassword}
                  className="w-full py-3 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="w-4 h-4 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
                      Resetting...
                    </span>
                  ) : 'Reset password'}
                </button>
              </form>

              <div className="text-center space-y-2">
                <p className="text-sm text-muted-foreground">
                  {"Didn't receive the code? "}
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resending}
                    className="text-[#F5A623] hover:text-[#f5a623cc] transition-colors disabled:opacity-50"
                  >
                    {resending ? 'Sending...' : 'Resend'}
                  </button>
                </p>
                {resent && <p className="text-[#22c55e] text-xs">Code resent successfully.</p>}
                <p className="text-sm text-muted-foreground">
                  <Link href="/forgot-password" className="text-[#F5A623] hover:text-[#f5a623cc] transition-colors">
                    Use a different email
                  </Link>
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={
      <div className="h-screen bg-background flex items-center justify-center">
        <span className="w-6 h-6 border-2 border-[#F5A623] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <ResetPasswordForm />
    </Suspense>
  )
}
