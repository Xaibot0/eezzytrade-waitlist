'use client'

import { useState, useRef, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { authClient } from '@/lib/auth-client'
import Image from 'next/image'
import Link from 'next/link'

function VerifyEmailForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const email = searchParams.get('email') ?? ''

  const [otp, setOtp] = useState<string[]>(Array(6).fill(''))
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState('')
  const [resendSuccess, setResendSuccess] = useState(false)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    inputRefs.current[0]?.focus()
  }, [])

  const handleChange = (index: number, value: string) => {
    // Only allow single digit
    const digit = value.replace(/\D/g, '').slice(-1)
    const newOtp = [...otp]
    newOtp[index] = digit
    setOtp(newOtp)
    setError('')

    // Auto-advance to next input
    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }

    // Auto-submit when all 6 digits filled
    if (digit && index === 5) {
      const code = newOtp.join('')
      if (code.length === 6) handleVerify(code)
    }
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
    if (e.key === 'ArrowLeft' && index > 0) inputRefs.current[index - 1]?.focus()
    if (e.key === 'ArrowRight' && index < 5) inputRefs.current[index + 1]?.focus()
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    const newOtp = Array(6).fill('')
    pasted.split('').forEach((char, i) => { newOtp[i] = char })
    setOtp(newOtp)
    inputRefs.current[Math.min(pasted.length, 5)]?.focus()
    if (pasted.length === 6) handleVerify(pasted)
  }

  const handleVerify = async (code?: string) => {
    const finalCode = code ?? otp.join('')
    if (finalCode.length < 6) { setError('Please enter all 6 digits'); return }
    if (!email) { setError('Email is missing. Please sign up again.'); return }

    setLoading(true)
    setError('')
    try {
      const res = await authClient.emailOtp.verifyEmail({ email, otp: finalCode })
      if (res.error) throw new Error(res.error.message ?? 'Invalid code')
      router.push('/setup-2fa')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired code')
      setOtp(Array(6).fill(''))
      inputRefs.current[0]?.focus()
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (!email) return
    setResending(true)
    setError('')
    setResendSuccess(false)
    try {
      await authClient.emailOtp.sendVerificationOtp({ email, type: 'email-verification' })
      setResendSuccess(true)
      setOtp(Array(6).fill(''))
      inputRefs.current[0]?.focus()
    } catch {
      setError('Failed to resend code. Please try again.')
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="w-full max-w-sm space-y-8">
      {/* Mobile logo */}
      <div className="lg:hidden flex justify-center">
        <Link href="/" className="flex items-center gap-3">
          <Image src="/eezzy-logo.png" alt="EezzyTrade" width={36} height={36} />
          <span className="text-foreground font-semibold text-lg">EezzyTrade</span>
        </Link>
      </div>

      {/* Header */}
      <div>
        <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mb-4">
          <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-foreground">Check your email</h1>
        <p className="text-muted-foreground text-sm mt-1 leading-relaxed">
          We sent a 6-digit code to{' '}
          {email
            ? <span className="text-foreground font-medium">{email}</span>
            : 'your email address'
          }
        </p>
      </div>

      {/* OTP inputs */}
      <div className="space-y-4">
        <label className="block text-xs text-muted-foreground uppercase tracking-wider">
          Verification code
        </label>
        <div className="flex gap-3" onPaste={handlePaste}>
          {otp.map((digit, i) => (
            <input
              key={i}
              ref={(el) => { inputRefs.current[i] = el }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className={`w-full aspect-square text-center text-xl font-bold bg-card border rounded-lg text-foreground focus:outline-none transition-all ${
                error
                  ? 'border-destructive focus:border-destructive'
                  : 'border-border focus:border-primary'
              }`}
            />
          ))}
        </div>

        {error && (
          <div className="bg-destructive/10 border border-destructive/20 rounded-md px-4 py-3">
            <p className="text-destructive text-sm">{error}</p>
          </div>
        )}

        {resendSuccess && (
          <div className="bg-green-500/10 border border-green-500/20 rounded-md px-4 py-3">
            <p className="text-green-600 dark:text-green-400 text-sm">New code sent — check your inbox.</p>
          </div>
        )}
      </div>

      {/* Verify button */}
      <button
        type="button"
        onClick={() => handleVerify()}
        disabled={loading || otp.join('').length < 6}
        className="w-full bg-primary text-primary-foreground font-semibold py-3 rounded-md hover:bg-primary/90 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <span className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
            Verifying...
          </span>
        ) : (
          'Verify email'
        )}
      </button>

      {/* Resend */}
      <p className="text-center text-sm text-muted-foreground">
        Didn&apos;t receive it?{' '}
        <button
          type="button"
          onClick={handleResend}
          disabled={resending}
          className="text-primary hover:text-primary/80 transition-colors font-medium disabled:opacity-50"
        >
          {resending ? 'Sending...' : 'Resend code'}
        </button>
      </p>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen bg-background flex">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 border-r border-border">
        <Link href="/" className="flex items-center gap-3">
          <Image src="/eezzy-logo.png" alt="EezzyTrade" width={36} height={36} />
          <span className="text-foreground font-semibold text-lg tracking-tight">EezzyTrade</span>
        </Link>
        <div className="space-y-4">
          <p className="text-muted-foreground text-sm uppercase tracking-widest font-medium">Account security</p>
          <h2 className="text-4xl font-bold text-foreground leading-tight">
            One step<br />to go.
          </h2>
          <p className="text-muted-foreground text-base leading-relaxed max-w-sm">
            Verifying your email keeps your account secure and ensures you receive important trade notifications.
          </p>
        </div>
        <p className="text-muted-foreground text-xs">© {new Date().getFullYear()} EezzyTrade. All rights reserved.</p>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        <Suspense fallback={<div className="text-muted-foreground text-sm">Loading...</div>}>
          <VerifyEmailForm />
        </Suspense>
      </div>
    </div>
  )
}
