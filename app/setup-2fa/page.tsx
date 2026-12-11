'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import QRCode from 'qrcode'
import { authClient } from '@/lib/auth-client'

type Step = 'scan' | 'verify' | 'backup'

export default function Setup2FAPage() {
  const router = useRouter()
  const [step, setStep] = useState<Step>('scan')
  const [password, setPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [totpURI, setTotpURI] = useState('')
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [backupCodes, setBackupCodes] = useState<string[]>([])
  const [code, setCode] = useState(['', '', '', '', '', ''])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  // Generate QR code whenever totpURI changes
  useEffect(() => {
    if (!totpURI) return
    QRCode.toDataURL(totpURI, {
      width: 200,
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    }).then(setQrDataUrl).catch(() => {})
  }, [totpURI])

  // Step 1 — enable 2FA with password, get TOTP URI
  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError('')
    setLoading(true)
    try {
      const { data, error } = await authClient.twoFactor.enable({ password })
      if (error) throw new Error(error.message ?? 'Failed to enable 2FA')
      setTotpURI(data?.totpURI ?? '')
      setBackupCodes(data?.backupCodes ?? [])
      setStep('verify')
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Incorrect password')
    } finally {
      setLoading(false)
    }
  }

  // OTP input handlers
  const handleChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return
    const next = [...code]
    next[index] = value.slice(-1)
    setCode(next)
    setError('')
    if (value && index < 5) inputs.current[index + 1]?.focus()
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      inputs.current[index - 1]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (pasted.length === 6) {
      setCode(pasted.split(''))
      inputs.current[5]?.focus()
    }
  }

  // Step 2 — verify TOTP code to activate 2FA
  const handleVerify = async () => {
    const fullCode = code.join('')
    if (fullCode.length < 6) return setError('Enter all 6 digits')
    setLoading(true)
    setError('')
    try {
      const { error } = await authClient.twoFactor.verifyTotp({ code: fullCode })
      if (error) {
        setError('Invalid code. Try again.')
        setCode(['', '', '', '', '', ''])
        inputs.current[0]?.focus()
      } else {
        setStep('backup')
      }
    } finally {
      setLoading(false)
    }
  }

  // Step 3 — copy backup codes then go to dashboard
  const handleCopyBackup = () => {
    navigator.clipboard.writeText(backupCodes.join('\n'))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const stepNum = step === 'scan' ? 1 : step === 'verify' ? 2 : 3

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2.5 mb-10">
          <Image src="/eezzy-logo.png" alt="EezzyTrade" width={32} height={32} />
          <span className="text-foreground font-semibold text-base tracking-tight font-mono">EezzyTrade</span>
        </div>

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                n < stepNum
                  ? 'bg-[#22c55e] text-foreground'
                  : n === stepNum
                  ? 'bg-[#F5A623] text-[#080808]'
                  : 'bg-secondary text-muted-foreground'
              }`}>
                {n < stepNum ? (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                ) : n}
              </div>
              {n < 3 && <div className={`w-8 h-px ${n < stepNum ? 'bg-[#22c55e]' : 'bg-secondary'}`} />}
            </div>
          ))}
        </div>

        {/* Card */}
        <div className="bg-sidebar border border-border rounded-2xl p-8">

          {/* ─── Step 1: Password + intro ─── */}
          {step === 'scan' && (
            <form onSubmit={handleEnable} className="space-y-6">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-xl bg-[#F5A623]/10 border border-[#F5A623]/20 flex items-center justify-center mx-auto">
                  <svg className="w-6 h-6 text-[#F5A623]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                  </svg>
                </div>
                <h1 className="text-foreground font-bold text-xl">Secure your account</h1>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  Set up Google Authenticator or any TOTP app to protect your account with two-factor authentication.
                </p>
              </div>

              {/* Info steps */}
              <div className="space-y-2.5">
                {[
                  'Download Google Authenticator or Authy on your phone',
                  'Scan the QR code shown on the next screen',
                  'Enter the 6-digit code from your app to confirm',
                ].map((text, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <span className="shrink-0 w-5 h-5 rounded-full bg-[#F5A623]/10 border border-[#F5A623]/20 text-[#F5A623] text-xs font-bold flex items-center justify-center mt-0.5">
                      {i + 1}
                    </span>
                    <p className="text-muted-foreground text-sm leading-relaxed">{text}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-muted-foreground uppercase tracking-wider">Confirm your password</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-card border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors"
                />
                {passwordError && <p className="text-[#ef4444] text-xs">{passwordError}</p>}
              </div>

              <button
                type="submit"
                disabled={!password || loading}
                className="w-full h-11 bg-[#F5A623] text-[#080808] font-semibold text-sm rounded-lg hover:bg-[#e89e1a] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
                    Setting up...
                  </span>
                ) : 'Continue'}
              </button>
            </form>
          )}

          {/* ─── Step 2: QR Code + OTP verify ─── */}
          {step === 'verify' && (
            <div className="space-y-6">
              <div className="text-center space-y-1">
                <h1 className="text-foreground font-bold text-xl">Scan this QR code</h1>
                <p className="text-muted-foreground text-sm">Open your authenticator app and scan the code below.</p>
              </div>

              {/* QR Code */}
              <div className="flex justify-center">
                <div className="p-3 bg-white rounded-xl">
                  {qrDataUrl
                    ? <img src={qrDataUrl} alt="2FA QR Code" width={176} height={176} className="rounded-lg" />
                    : <div className="w-44 h-44 bg-[#f5f5f5] rounded-lg animate-pulse" />
                  }
                </div>
              </div>

              {/* Manual entry fallback */}
              {totpURI && (
                <details className="group">
                  <summary className="text-muted-foreground text-xs text-center cursor-pointer hover:text-muted-foreground transition-colors list-none flex items-center justify-center gap-1">
                    <svg className="w-3.5 h-3.5 group-open:rotate-90 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                    Can&apos;t scan? Enter the key manually
                  </summary>
                  <div className="mt-2 bg-card border border-border rounded-lg px-3 py-2">
                    <p className="text-[#F5A623] font-mono text-xs break-all">
                      {totpURI.match(/secret=([^&]+)/)?.[1] ?? totpURI}
                    </p>
                  </div>
                </details>
              )}

              <div className="space-y-3">
                <p className="text-muted-foreground text-xs text-center">Enter the 6-digit code from your authenticator app</p>
                <div className="flex gap-2.5 justify-center" onPaste={handlePaste}>
                  {code.map((digit, i) => (
                    <input
                      key={i}
                      ref={el => { inputs.current[i] = el }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={e => handleChange(i, e.target.value)}
                      onKeyDown={e => handleKeyDown(i, e)}
                      className={`w-11 h-14 text-center text-xl font-bold rounded-lg border bg-card text-foreground transition-all duration-150 focus:outline-none
                        ${error ? 'border-[#ef4444]' : digit ? 'border-[#F5A623] bg-[#F5A623]/5' : 'border-border focus:border-[#F5A623]'}`}
                      autoFocus={i === 0}
                    />
                  ))}
                </div>
                {error && <p className="text-[#ef4444] text-xs text-center">{error}</p>}
              </div>

              <button
                onClick={handleVerify}
                disabled={code.join('').length < 6 || loading}
                className="w-full h-11 bg-[#F5A623] text-[#080808] font-semibold text-sm rounded-lg hover:bg-[#e89e1a] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
                    Verifying...
                  </span>
                ) : 'Verify & activate'}
              </button>
            </div>
          )}

          {/* ─── Step 3: Backup codes ─── */}
          {step === 'backup' && (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-xl bg-[#22c55e]/10 border border-[#22c55e]/20 flex items-center justify-center mx-auto">
                  <svg className="w-6 h-6 text-[#22c55e]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                  </svg>
                </div>
                <h1 className="text-foreground font-bold text-xl">2FA is active!</h1>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  Save these backup codes somewhere safe. Each code can only be used once to regain access if you lose your authenticator.
                </p>
              </div>

              {/* Backup codes grid */}
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="grid grid-cols-2 gap-2">
                  {backupCodes.map((c, i) => (
                    <div key={i} className="font-mono text-sm text-[#F5A623] bg-sidebar border border-border rounded-md px-3 py-2 text-center tracking-widest">
                      {c}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCopyBackup}
                  className="flex-1 h-10 bg-secondary border border-border text-foreground text-sm font-medium rounded-lg hover:bg-accent transition-colors flex items-center justify-center gap-2"
                >
                  {copied ? (
                    <>
                      <svg className="w-4 h-4 text-[#22c55e]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                      Copied
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                      Copy all
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => { router.push('/dashboard'); router.refresh() }}
                  className="flex-1 h-10 bg-[#F5A623] text-[#080808] font-semibold text-sm rounded-lg hover:bg-[#e89e1a] transition-colors"
                >
                  Go to dashboard
                </button>
              </div>

              <p className="text-muted-foreground/70 text-xs text-center leading-relaxed">
                These codes will not be shown again. Store them in a password manager or printed copy.
              </p>
            </div>
          )}
        </div>

        {/* Skip for now */}
        {(step === 'scan') && (
          <div className="text-center mt-5">
            <button
              type="button"
              onClick={() => { router.push('/dashboard'); router.refresh() }}
              className="text-muted-foreground/70 text-xs hover:text-muted-foreground transition-colors underline underline-offset-2"
            >
              Skip for now (not recommended)
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
