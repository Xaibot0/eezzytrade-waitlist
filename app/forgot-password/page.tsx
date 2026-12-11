'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'

export default function ForgotPasswordPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    setLoading(true)
    setError('')
    try {
      await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: 'forget-password',
      })
      router.push(`/reset-password?email=${encodeURIComponent(email.trim())}`)
    } catch {
      setError('Failed to send reset code. Please check the email and try again.')
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground/70 focus:outline-none focus:border-[#F5A623] transition-colors'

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
              Reset your<br />
              <span className="text-[#F5A623]">password.</span>
            </h2>
            <p className="text-white/60 text-sm leading-relaxed max-w-xs font-light">
              Enter the email address on your account and we will send you a 6-digit code to reset your password.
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

          <div>
            <h1 className="text-2xl font-bold text-foreground">Forgot password?</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Enter your email and we will send you a reset code.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground uppercase tracking-wider">Email address</label>
              <input
                type="email"
                placeholder="you@example.com"
                className={inputClass}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>

            {error && (
              <p className="text-red-500 text-sm">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading || !email.trim()}
              className="w-full py-3 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
                  Sending code...
                </span>
              ) : 'Send reset code'}
            </button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            Remember your password?{' '}
            <Link href="/sign-in" className="text-[#F5A623] hover:text-[#f5a623cc] transition-colors">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
