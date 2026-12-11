'use client'

import { useState } from 'react'
import { authClient } from '@/lib/auth-client'

type Step = 'idle' | 'verify-2fa' | 'update-password' | 'done'

interface Props {
  twoFactorEnabled: boolean
}

export function PasswordUpdateSettings({ twoFactorEnabled }: Props) {
  const [step, setStep] = useState<Step>('idle')
  const [totpCode, setTotpCode] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const inputClass = 'w-full bg-card border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors'

  const reset = () => {
    setStep('idle')
    setTotpCode('')
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setError('')
  }

  const handleVerify2FA = async () => {
    if (totpCode.length < 6) return setError('Enter the 6-digit code from your authenticator app')
    setLoading(true)
    setError('')
    try {
      const { error } = await authClient.twoFactor.verifyTotp({ code: totpCode })
      if (error) {
        setError('Invalid code — check your app and try again')
      } else {
        setTotpCode('')
        setStep('update-password')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleUpdatePassword = async () => {
    if (!currentPassword) return setError('Enter your current password')
    if (newPassword.length < 8) return setError('New password must be at least 8 characters')
    if (newPassword !== confirmPassword) return setError('Passwords do not match')
    if (newPassword === currentPassword) return setError('New password must be different from your current password')
    setLoading(true)
    setError('')
    try {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      })
      if (error) {
        setError(error.message ?? 'Incorrect current password')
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
          <p className="text-foreground font-semibold text-sm">Password</p>
          <p className="text-muted-foreground text-xs mt-0.5">
            {twoFactorEnabled
              ? '2FA verification required before updating your password.'
              : 'Update your account password.'}
          </p>
        </div>
        {twoFactorEnabled && step === 'idle' && (
          <span className="text-xs px-2.5 py-1 rounded-full border text-[#22c55e] bg-[#22c55e]/10 border-[#22c55e]/20 font-mono">
            2FA protected
          </span>
        )}
      </div>

      {/* IDLE */}
      {step === 'idle' && (
        <button
          onClick={() => { setError(''); setStep(twoFactorEnabled ? 'verify-2fa' : 'update-password') }}
          className="text-sm px-4 py-2 rounded-md border text-[#F5A623] border-[#F5A623]/30 hover:bg-[#F5A623]/5 transition-colors"
        >
          Change password
        </button>
      )}

      {/* VERIFY 2FA */}
      {step === 'verify-2fa' && (
        <div className="space-y-4">
          <div className="flex items-start gap-2 p-3 bg-[#F5A623]/5 border border-[#F5A623]/15 rounded-md">
            <svg className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
            </svg>
            <p className="text-[#F5A623] text-xs leading-relaxed">
              Enter the 6-digit code from your authenticator app to verify your identity before changing your password.
            </p>
          </div>
          <div>
            <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-1.5">
              Authenticator code
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              className={inputClass + ' text-center text-2xl tracking-[0.5em] font-mono'}
              value={totpCode}
              onChange={e => { setTotpCode(e.target.value.replace(/\D/g, '')); setError('') }}
              onKeyDown={e => e.key === 'Enter' && !e.nativeEvent.isComposing && handleVerify2FA()}
              autoFocus
            />
          </div>
          {error && <p className="text-[#ef4444] text-xs">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={handleVerify2FA}
              disabled={loading || totpCode.length < 6}
              className="flex-1 py-2.5 bg-[#F5A623] text-[#080808] text-sm font-semibold rounded-md hover:bg-[#e89e1a] transition-colors disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify'}
            </button>
            <button
              onClick={reset}
              className="px-4 py-2.5 text-sm text-muted-foreground border border-border rounded-md hover:text-foreground transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* UPDATE PASSWORD */}
      {step === 'update-password' && (
        <div className="space-y-4">
          {twoFactorEnabled && (
            <div className="flex items-center gap-2 text-[#22c55e] text-xs mb-1">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              Identity verified
            </div>
          )}
          <div>
            <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-1.5">Current password</label>
            <input
              type="password"
              placeholder="••••••••"
              className={inputClass}
              value={currentPassword}
              onChange={e => { setCurrentPassword(e.target.value); setError('') }}
              autoFocus
            />
          </div>
          <div>
            <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-1.5">New password</label>
            <input
              type="password"
              placeholder="••••••••"
              className={inputClass}
              value={newPassword}
              onChange={e => { setNewPassword(e.target.value); setError('') }}
            />
            <p className="text-muted-foreground text-xs mt-1">Minimum 8 characters.</p>
          </div>
          <div>
            <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-1.5">Confirm new password</label>
            <input
              type="password"
              placeholder="••••••••"
              className={inputClass}
              value={confirmPassword}
              onChange={e => { setConfirmPassword(e.target.value); setError('') }}
              onKeyDown={e => e.key === 'Enter' && !e.nativeEvent.isComposing && handleUpdatePassword()}
            />
          </div>
          {error && <p className="text-[#ef4444] text-xs">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={handleUpdatePassword}
              disabled={loading || !currentPassword || !newPassword || !confirmPassword}
              className="flex-1 py-2.5 bg-[#F5A623] text-[#080808] text-sm font-semibold rounded-md hover:bg-[#e89e1a] transition-colors disabled:opacity-50"
            >
              {loading ? 'Updating...' : 'Update password'}
            </button>
            <button
              onClick={reset}
              className="px-4 py-2.5 text-sm text-muted-foreground border border-border rounded-md hover:text-foreground transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* DONE */}
      {step === 'done' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-4 bg-[#22c55e]/5 border border-[#22c55e]/20 rounded-md">
            <div className="w-8 h-8 rounded-full bg-[#22c55e]/10 border border-[#22c55e]/20 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4 text-[#22c55e]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <p className="text-foreground text-sm font-medium">Password updated</p>
              <p className="text-muted-foreground text-xs mt-0.5">All other sessions have been signed out.</p>
            </div>
          </div>
          <button
            onClick={reset}
            className="text-sm px-4 py-2 rounded-md border text-muted-foreground border-border hover:text-foreground transition-colors"
          >
            Done
          </button>
        </div>
      )}
    </div>
  )
}
