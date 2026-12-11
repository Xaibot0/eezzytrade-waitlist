'use client'

import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { authClient } from '@/lib/auth-client'

interface Props {
  twoFactorEnabled: boolean
}

type Step = 'idle' | 'password' | 'qr' | 'verify' | 'backup' | 'disable-confirm'

export function TwoFactorSettings({ twoFactorEnabled: initialEnabled }: Props) {
  const [enabled, setEnabled] = useState(initialEnabled)
  const [step, setStep] = useState<Step>('idle')
  const [password, setPassword] = useState('')
  const [totpURI, setTotpURI] = useState('')
  const [backupCodes, setBackupCodes] = useState<string[]>([])
  const [verifyCode, setVerifyCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const inputClass = 'w-full bg-card border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors font-mono'

  const reset = () => {
    setStep('idle')
    setPassword('')
    setTotpURI('')
    setBackupCodes([])
    setVerifyCode('')
    setError('')
  }

  /* ── ENABLE flow ── */
  const handleEnable = async () => {
    if (!password) return setError('Enter your password to continue')
    setLoading(true)
    setError('')
    try {
      const { data, error } = await authClient.twoFactor.enable({ password })
      if (error || !data) {
        setError(error?.message ?? 'Incorrect password')
      } else {
        setTotpURI(data.totpURI)
        setBackupCodes(data.backupCodes)
        setStep('qr')
        setPassword('')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyEnable = async () => {
    if (verifyCode.length < 6) return setError('Enter the 6-digit code from your app')
    setLoading(true)
    setError('')
    try {
      const { error } = await authClient.twoFactor.verifyTotp({ code: verifyCode })
      if (error) {
        setError('Invalid code — check your app and try again')
      } else {
        setStep('backup')
        setEnabled(true)
      }
    } finally {
      setLoading(false)
    }
  }

  /* ── DISABLE flow ── */
  const handleDisable = async () => {
    if (!password) return setError('Enter your password to confirm')
    setLoading(true)
    setError('')
    try {
      const { error } = await authClient.twoFactor.disable({ password })
      if (error) {
        setError(error.message ?? 'Incorrect password')
      } else {
        setEnabled(false)
        reset()
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="flex items-start justify-between mb-5">
        <div>
          <p className="text-foreground font-semibold text-sm">Authenticator App (2FA)</p>
          <p className="text-muted-foreground text-xs mt-0.5">
            {enabled
              ? 'Two-factor authentication is active on your account.'
              : 'Add an extra layer of security with an authenticator app.'}
          </p>
        </div>
        <span className={`text-xs px-2.5 py-1 rounded-full border font-mono ${enabled
          ? 'text-[#22c55e] bg-[#22c55e]/10 border-[#22c55e]/20'
          : 'text-muted-foreground bg-card border-border'}`}>
          {enabled ? 'Enabled' : 'Disabled'}
        </span>
      </div>

      {/* ── IDLE state ── */}
      {step === 'idle' && (
        <button
          onClick={() => { setError(''); setStep(enabled ? 'disable-confirm' : 'password') }}
          className={`text-sm px-4 py-2 rounded-md border transition-colors font-mono ${enabled
            ? 'text-[#ef4444] border-[#ef4444]/20 hover:bg-[#ef4444]/5'
            : 'text-[#F5A623] border-[#F5A623]/30 hover:bg-[#F5A623]/5'}`}
        >
          {enabled ? 'Disable 2FA' : 'Set up 2FA'}
        </button>
      )}

      {/* ── PASSWORD step (enable) ── */}
      {step === 'password' && (
        <div className="space-y-3">
          <p className="text-muted-foreground text-xs">Confirm your account password to begin setup.</p>
          <input
            type="password"
            placeholder="Your password"
            className={inputClass}
            value={password}
            onChange={e => { setPassword(e.target.value); setError('') }}
            onKeyDown={e => e.key === 'Enter' && handleEnable()}
            autoFocus
          />
          {error && <p className="text-[#ef4444] text-xs">{error}</p>}
          <div className="flex gap-2">
            <button onClick={handleEnable} disabled={loading}
              className="flex-1 py-2.5 bg-[#F5A623] text-[#080808] text-sm font-semibold rounded-md hover:bg-[#e89e1a] transition-colors disabled:opacity-50">
              {loading ? 'Confirming...' : 'Continue'}
            </button>
            <button onClick={reset} className="px-4 py-2.5 text-sm text-muted-foreground border border-border rounded-md hover:text-foreground transition-colors">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ── QR CODE step ── */}
      {step === 'qr' && (
        <div className="space-y-5">
          <div>
            <p className="text-muted-foreground text-xs mb-1">1. Open Google Authenticator, Authy, or any TOTP app.</p>
            <p className="text-muted-foreground text-xs">2. Tap <span className="text-foreground">Add account</span> and scan the QR code below.</p>
          </div>
          <div className="flex justify-center">
            <div className="bg-white p-4 rounded-xl inline-block">
              <QRCodeSVG value={totpURI} size={180} />
            </div>
          </div>
          <div>
            <p className="text-muted-foreground text-xs mb-3">3. Enter the 6-digit code shown in your app to confirm setup.</p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              className={inputClass + ' text-center text-2xl tracking-[0.5em]'}
              value={verifyCode}
              onChange={e => { setVerifyCode(e.target.value.replace(/\D/g, '')); setError('') }}
              onKeyDown={e => e.key === 'Enter' && handleVerifyEnable()}
              autoFocus
            />
          </div>
          {error && <p className="text-[#ef4444] text-xs">{error}</p>}
          <div className="flex gap-2">
            <button onClick={handleVerifyEnable} disabled={loading || verifyCode.length < 6}
              className="flex-1 py-2.5 bg-[#F5A623] text-[#080808] text-sm font-semibold rounded-md hover:bg-[#e89e1a] transition-colors disabled:opacity-50">
              {loading ? 'Verifying...' : 'Activate 2FA'}
            </button>
            <button onClick={reset} className="px-4 py-2.5 text-sm text-muted-foreground border border-border rounded-md hover:text-foreground transition-colors">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ── BACKUP CODES step ── */}
      {step === 'backup' && (
        <div className="space-y-4">
          <div className="flex items-start gap-2 p-3 bg-[#F5A623]/5 border border-[#F5A623]/15 rounded-md">
            <svg className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
            <p className="text-[#F5A623] text-xs leading-relaxed">
              Save these backup codes somewhere safe. Each code can only be used once to recover your account if you lose access to your authenticator app.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {backupCodes.map((c, i) => (
              <code key={i} className="bg-sidebar border border-border rounded px-3 py-2 text-sm text-muted-foreground font-mono text-center tracking-widest">
                {c}
              </code>
            ))}
          </div>
          <button onClick={reset}
            className="w-full py-2.5 bg-[#F5A623] text-[#080808] text-sm font-semibold rounded-md hover:bg-[#e89e1a] transition-colors">
            Done — I&apos;ve saved my backup codes
          </button>
        </div>
      )}

      {/* ── DISABLE CONFIRM step ── */}
      {step === 'disable-confirm' && (
        <div className="space-y-3">
          <p className="text-muted-foreground text-xs">Enter your password to disable two-factor authentication.</p>
          <input
            type="password"
            placeholder="Your password"
            className={inputClass}
            value={password}
            onChange={e => { setPassword(e.target.value); setError('') }}
            onKeyDown={e => e.key === 'Enter' && handleDisable()}
            autoFocus
          />
          {error && <p className="text-[#ef4444] text-xs">{error}</p>}
          <div className="flex gap-2">
            <button onClick={handleDisable} disabled={loading}
              className="flex-1 py-2.5 bg-[#ef4444] text-foreground text-sm font-semibold rounded-md hover:bg-[#dc2626] transition-colors disabled:opacity-50">
              {loading ? 'Disabling...' : 'Disable 2FA'}
            </button>
            <button onClick={reset} className="px-4 py-2.5 text-sm text-muted-foreground border border-border rounded-md hover:text-foreground transition-colors">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
