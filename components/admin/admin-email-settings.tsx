'use client'

import { useState } from 'react'
import { updateAdminEmail } from '@/app/actions/admin-settings'

interface Props {
  currentEmail: string
  twoFactorEnabled: boolean
}

type Step = 'idle' | 'new-email' | 'totp' | 'done'

export function AdminEmailSettings({ currentEmail, twoFactorEnabled }: Props) {
  const [step, setStep] = useState<Step>('idle')
  const [newEmail, setNewEmail] = useState('')
  const [totpCode, setTotpCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const inputClass =
    'w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors'

  const reset = () => {
    setStep('idle')
    setNewEmail('')
    setTotpCode('')
    setError('')
  }

  const handleProceedToTotp = () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(newEmail.trim())) return setError('Enter a valid email address')
    setError('')
    setStep('totp')
  }

  const handleSubmit = async () => {
    if (totpCode.length < 6) return setError('Enter the 6-digit code from your authenticator app')
    setLoading(true)
    setError('')
    try {
      const result = await updateAdminEmail(newEmail.trim(), totpCode)
      if (!result.ok) {
        setError(result.error ?? 'Something went wrong')
      } else {
        setStep('done')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex items-start justify-between mb-5">
        <div>
          <p className="text-foreground font-semibold text-sm">Login Email</p>
          <p className="text-muted-foreground text-xs mt-0.5">
            The email address used to sign in to the admin portal.
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-border text-muted-foreground">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
          </svg>
          2FA required
        </div>
      </div>

      {/* Current email display */}
      <div className="flex items-center gap-3 p-3 bg-sidebar border border-border rounded-md mb-4">
        <svg className="w-4 h-4 text-muted-foreground shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
        </svg>
        <span className="text-foreground text-sm font-mono">{step === 'done' ? newEmail : currentEmail}</span>
        {step === 'done' && (
          <span className="ml-auto text-xs text-emerald-500">Updated</span>
        )}
      </div>

      {/* 2FA not enabled warning */}
      {!twoFactorEnabled && step === 'idle' && (
        <div className="flex items-start gap-2 p-3 bg-amber-500/5 border border-amber-500/20 rounded-md mb-4">
          <svg className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <p className="text-amber-500 text-xs leading-relaxed">
            You must enable <span className="font-semibold">2FA</span> before you can change your admin email. Enable it in the Authenticator App section below.
          </p>
        </div>
      )}

      {/* Step: idle */}
      {step === 'idle' && (
        <button
          disabled={!twoFactorEnabled}
          onClick={() => setStep('new-email')}
          className="text-sm px-4 py-2 rounded-md border border-[#F5A623]/30 text-[#F5A623] hover:bg-[#F5A623]/5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Change email
        </button>
      )}

      {/* Step: new email */}
      {step === 'new-email' && (
        <div className="space-y-3">
          <p className="text-muted-foreground text-xs">Enter the new email address for this admin account.</p>
          <input
            type="email"
            placeholder="new@email.com"
            className={inputClass}
            value={newEmail}
            onChange={(e) => { setNewEmail(e.target.value); setError('') }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleProceedToTotp() }}
            autoFocus
          />
          {error && <p className="text-red-500 text-xs">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={handleProceedToTotp}
              className="flex-1 py-2.5 bg-[#F5A623] text-[#080808] text-sm font-semibold rounded-md hover:bg-[#e89e1a] transition-colors"
            >
              Continue
            </button>
            <button onClick={reset} className="px-4 py-2.5 text-sm text-muted-foreground border border-border rounded-md hover:text-foreground transition-colors">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Step: TOTP verification */}
      {step === 'totp' && (
        <div className="space-y-3">
          <div className="flex items-start gap-2 p-3 bg-[#F5A623]/5 border border-[#F5A623]/15 rounded-md">
            <svg className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
            </svg>
            <div>
              <p className="text-[#F5A623] text-xs font-medium">2FA verification required</p>
              <p className="text-muted-foreground text-xs mt-0.5">
                Enter the 6-digit code from your authenticator app to confirm changing your email to{' '}
                <span className="text-foreground font-mono">{newEmail}</span>.
              </p>
            </div>
          </div>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            className={`${inputClass} text-center text-xl tracking-[0.4em] font-mono`}
            value={totpCode}
            onChange={(e) => { setTotpCode(e.target.value.replace(/\D/g, '')); setError('') }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleSubmit() }}
            autoFocus
          />
          {error && <p className="text-red-500 text-xs">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={handleSubmit}
              disabled={loading || totpCode.length < 6}
              className="flex-1 py-2.5 bg-[#F5A623] text-[#080808] text-sm font-semibold rounded-md hover:bg-[#e89e1a] transition-colors disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Confirm email change'}
            </button>
            <button onClick={reset} className="px-4 py-2.5 text-sm text-muted-foreground border border-border rounded-md hover:text-foreground transition-colors">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Step: done */}
      {step === 'done' && (
        <div className="flex items-center gap-2 text-emerald-500 text-sm mt-2">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
          Email updated successfully. Sign out and sign back in for the change to take effect.
        </div>
      )}
    </div>
  )
}
