'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { signIn, signUp } from '@/lib/auth-client'

interface AuthFormProps {
  mode: 'sign-in' | 'sign-up'
}

type AccountType = 'individual' | 'business'

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null)
  const [accountType, setAccountType] = useState<AccountType>('individual')
  const [form, setForm] = useState({ name: '', email: '', password: '', businessName: '' })
  const [businessSignedUp, setBusinessSignedUp] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setAttemptsRemaining(null)
    setLoading(true)

    try {
      if (mode === 'sign-up') {
        if (accountType === 'business' && !form.businessName.trim()) {
          throw new Error('Business name is required')
        }
        const res = await signUp.email({
          name: form.name,
          email: form.email,
          password: form.password,
          // @ts-expect-error — Better Auth additionalFields
          accountType,
          businessName: accountType === 'business' ? form.businessName.trim() : undefined,
        })
        if (res.error) throw new Error(res.error.message ?? 'Registration failed')
        // Business accounts: show onboarding notice instead of redirecting
        if (accountType === 'business') {
          setBusinessSignedUp(true)
          return
        }
        // Individual accounts: verify email first, then 2FA setup
        router.push(`/verify-email?email=${encodeURIComponent(form.email)}`)
        return
      } else {
        const res = await signIn.email({
          email: form.email,
          password: form.password,
          fetchOptions: {
            onError(ctx) {
              // ctx.error.body is already parsed by Better Auth — no need to re-read the stream
              const body = ctx.error as unknown as { attemptsRemaining?: number }
              if (typeof body?.attemptsRemaining === 'number' && body.attemptsRemaining > 0) {
                setAttemptsRemaining(body.attemptsRemaining)
              } else {
                setAttemptsRemaining(null)
              }
            },
          },
        })
        if (res.error) {
        const msg = res.error.message ?? ''
        // Never expose internal stream errors to the user
        if (msg.includes('body stream') || msg.includes('already read')) {
          throw new Error('Invalid email or password.')
        }
        throw new Error(msg || 'Sign in failed')
      }
      }
      router.push('/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  // Business sign-up success screen
  if (businessSignedUp) {
    return (
      <div className="space-y-6 text-center py-4">
        {/* Icon */}
        <div className="flex justify-center">
          <div className="w-16 h-16 rounded-full bg-[#F5A623]/10 border border-[#F5A623]/20 flex items-center justify-center">
            <svg className="w-8 h-8 text-[#F5A623]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 9v.906a2.25 2.25 0 01-1.183 1.981l-6.478 3.488M2.25 9v.906a2.25 2.25 0 001.183 1.981l6.478 3.488m8.839 2.51l-4.66-2.51m0 0l-1.023-.55a2.25 2.25 0 00-2.134 0l-1.022.55m0 0l-4.661 2.51m16.5 1.615a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V8.844a2.25 2.25 0 011.183-1.98l7.5-4.04a2.25 2.25 0 012.134 0l7.5 4.04a2.25 2.25 0 011.183 1.98V19.5z" />
            </svg>
          </div>
        </div>

        {/* Message */}
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-foreground">Account created!</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Welcome, <span className="text-foreground font-medium">{form.businessName}</span>. Your business account is ready.
          </p>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Look out for a <span className="text-[#F5A623] font-medium">business onboarding email</span> at{' '}
            <span className="text-foreground">{form.email}</span> — it contains next steps and additional details we need to activate your account.
          </p>
        </div>

        {/* Notice box */}
        <div className="bg-[#F5A623]/5 border border-[#F5A623]/20 rounded-lg px-4 py-3 text-left">
          <p className="text-[#F5A623] text-xs font-medium mb-1">What happens next?</p>
          <ul className="text-muted-foreground text-xs space-y-1 leading-relaxed">
            <li>1. Check your inbox for the onboarding email</li>
            <li>2. Complete the business verification form in the email</li>
            <li>3. Our team will review and activate your account</li>
          </ul>
        </div>

        {/* CTA */}
        <button
          type="button"
          onClick={() => router.push('/dashboard')}
          className="w-full bg-[#F5A623] text-[#080808] font-semibold py-3 rounded-md hover:bg-[#d9921e] transition-all duration-200"
        >
          Go to dashboard
        </button>
      </div>
    )
  }

  const inputClass =
    'w-full bg-card border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Account type toggle — sign-up only */}
      {mode === 'sign-up' && (
        <div>
          <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Account type</label>
          <div className="grid grid-cols-2 gap-2">
            {(['individual', 'business'] as AccountType[]).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setAccountType(type)}
                className={`flex flex-col items-center gap-1.5 py-3 px-4 rounded-md border text-sm font-medium transition-all ${
                  accountType === type
                    ? 'border-[#F5A623] bg-[#F5A62315] text-[#F5A623]'
                    : 'border-border bg-card text-muted-foreground hover:border-border hover:text-muted-foreground'
                }`}
              >
                {type === 'individual' ? (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
                  </svg>
                )}
                <span className="capitalize">{type}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Full name */}
      {mode === 'sign-up' && (
        <div>
          <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">
            {accountType === 'business' ? 'Contact name' : 'Full name'}
          </label>
          <input
            type="text"
            required
            placeholder={accountType === 'business' ? 'Jane Doe' : 'John Doe'}
            className={inputClass}
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
        </div>
      )}

      {/* Business name — only for business accounts */}
      {mode === 'sign-up' && accountType === 'business' && (
        <div>
          <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Business name</label>
          <input
            type="text"
            required
            placeholder="Acme Ltd."
            className={inputClass}
            value={form.businessName}
            onChange={(e) => setForm((f) => ({ ...f, businessName: e.target.value }))}
          />
        </div>
      )}

      {/* Email */}
      <div>
        <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Email</label>
        <input
          type="email"
          required
          placeholder="you@example.com"
          className={inputClass}
          value={form.email}
          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
        />
      </div>

      {/* Password */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-xs text-muted-foreground uppercase tracking-wider">Password</label>
          {mode === 'sign-in' && (
            <Link href="/forgot-password" className="text-xs text-[#F5A623] hover:text-[#f5a623cc] transition-colors">
              Forgot password?
            </Link>
          )}
        </div>
        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            placeholder="••••••••"
            className={`${inputClass} pr-11`}
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            tabIndex={-1}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
          >
            {showPassword ? (
              <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.774 3.162 10.066 7.498a10.522 10.522 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.243 4.243L9.88 9.88" />
              </svg>
            ) : (
              <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className={`border rounded-md px-4 py-3 space-y-1 ${
          error.includes('locked') || error.includes('locked due')
            ? 'bg-[#ef444415] border-[#ef444430]'
            : attemptsRemaining !== null && attemptsRemaining <= 2
              ? 'bg-amber-500/10 border-amber-500/30'
              : 'bg-[#ef444415] border-[#ef444430]'
        }`}>
          <p className={`text-sm font-medium ${
            error.includes('locked')
              ? 'text-[#ef4444]'
              : attemptsRemaining !== null && attemptsRemaining <= 2
                ? 'text-amber-400'
                : 'text-[#ef4444]'
          }`}>{error}</p>
          {attemptsRemaining !== null && !error.includes('locked') && (
            <p className="text-xs text-muted-foreground">
              {attemptsRemaining === 1
                ? 'Warning: 1 attempt remaining before your account is locked for 15 minutes.'
                : `${attemptsRemaining} attempts remaining before your account is temporarily locked.`}
            </p>
          )}
          {error.includes('locked') && (
            <p className="text-xs text-muted-foreground mt-1">
              Check your email for details, or{' '}
              <a href="/forgot-password" className="text-[#F5A623] hover:underline">reset your password</a>.
            </p>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-[#F5A623] text-[#080808] font-semibold py-3 rounded-md hover:bg-[#d9921e] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <span className="w-4 h-4 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
            {mode === 'sign-up' ? 'Creating account...' : 'Signing in...'}
          </span>
        ) : mode === 'sign-up' ? (
          'Create account'
        ) : (
          'Sign in'
        )}
      </button>
    </form>
  )
}
