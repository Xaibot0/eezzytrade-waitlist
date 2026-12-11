'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { signIn, authClient } from '@/lib/auth-client'

export function AdminAuthForm() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ email: '', password: '' })
  const [step, setStep] = useState<'password' | 'totp'>('password')
  const [totpCode, setTotpCode] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (step === 'password') {
        const res = await signIn.email({
          email: form.email,
          password: form.password,
        })

        if (res.error) {
          // Better Auth signals 2FA is required via a specific error code
          if (res.error.code === 'TWO_FACTOR_REQUIRED' || res.error.message?.toLowerCase().includes('two factor')) {
            setStep('totp')
            return
          }
          throw new Error(res.error.message ?? 'Sign in failed')
        }

        router.push('/admin')
        router.refresh()
      } else {
        // TOTP verification step
        const res = await authClient.twoFactor.verifyTotp({ code: totpCode.trim() })
        if (res.error) throw new Error(res.error.message ?? 'Invalid code')
        router.push('/admin')
        router.refresh()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid credentials')
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'w-full bg-background border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground/70 focus:outline-none focus:border-[#F5A623] transition-colors'

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {step === 'password' ? (
        <>
          <div>
            <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-widest">Admin email</label>
            <input
              type="email"
              required
              autoComplete="username"
              placeholder="admin@eezzytrade.com"
              className={inputClass}
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </div>
          <div>
            <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-widest">Password</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className={inputClass}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
          </div>
        </>
      ) : (
        <div>
          <div className="flex items-center gap-3 mb-5 p-3 bg-[#F5A623]/10 border border-[#F5A623]/20 rounded-lg">
            <svg className="w-5 h-5 text-[#F5A623] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 8.25h3m-3 3h3m-3 3h3" />
            </svg>
            <div>
              <p className="text-foreground text-sm font-medium">Two-factor authentication required</p>
              <p className="text-muted-foreground text-xs mt-0.5">Open your authenticator app and enter the 6-digit code.</p>
            </div>
          </div>
          <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-widest">Authenticator code</label>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            required
            autoFocus
            placeholder="000000"
            className={`${inputClass} tracking-[0.4em] text-center text-lg font-mono`}
            value={totpCode}
            onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <button
            type="button"
            onClick={() => { setStep('password'); setError(''); setTotpCode('') }}
            className="mt-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            Back to sign in
          </button>
        </div>
      )}

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-md px-4 py-3">
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={loading || (step === 'totp' && totpCode.length < 6)}
        className="w-full bg-[#F5A623] text-[#080808] font-bold py-3 rounded-md hover:bg-[#d9921e] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm tracking-wide"
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <span className="w-4 h-4 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
            Authenticating...
          </span>
        ) : step === 'totp' ? (
          'Verify code'
        ) : (
          'Access Admin Panel'
        )}
      </button>
    </form>
  )
}
