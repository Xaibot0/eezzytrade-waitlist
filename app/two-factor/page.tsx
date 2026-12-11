'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { authClient } from '@/lib/auth-client'

export default function TwoFactorPage() {
  const router = useRouter()
  const [code, setCode] = useState(['', '', '', '', '', ''])
  const [backupCode, setBackupCode] = useState('')
  const [useBackup, setUseBackup] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const inputs = useRef<(HTMLInputElement | null)[]>([])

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

  const handleVerify = async () => {
    setLoading(true)
    setError('')
    try {
      if (useBackup) {
        const { error } = await authClient.twoFactor.verifyBackupCode({ code: backupCode.trim() })
        if (error) {
          setError('Invalid backup code. Check and try again.')
        } else {
          router.push('/dashboard')
          router.refresh()
        }
      } else {
        const fullCode = code.join('')
        if (fullCode.length < 6) return setError('Enter all 6 digits')
        const { error } = await authClient.twoFactor.verifyTotp({ code: fullCode })
        if (error) {
          setError('Invalid code. Check your authenticator app and try again.')
          setCode(['', '', '', '', '', ''])
          inputs.current[0]?.focus()
        } else {
          router.push('/dashboard')
          router.refresh()
        }
      }
    } finally {
      setLoading(false)
    }
  }

  const canSubmit = useBackup ? backupCode.trim().length > 0 : code.every(c => c !== '')

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2.5 mb-10">
          <Image src="/eezzy-logo.png" alt="EezzyTrade" width={32} height={32} />
          <span className="text-foreground font-semibold text-base tracking-tight font-mono">EezzyTrade</span>
        </div>

        {/* Card */}
        <div className="bg-sidebar border border-border rounded-2xl p-8">
          {/* Icon */}
          <div className="w-12 h-12 rounded-xl bg-[#F5A623]/10 border border-[#F5A623]/20 flex items-center justify-center mx-auto mb-6">
            <svg className="w-6 h-6 text-[#F5A623]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 8.25h3m-3 3h3m-3 3h3" />
            </svg>
          </div>

          {!useBackup ? (
            <>
              <h1 className="text-foreground font-bold text-xl text-center mb-1">Two-factor authentication</h1>
              <p className="text-muted-foreground text-sm text-center mb-8 leading-relaxed">
                Open your authenticator app and enter the 6-digit code for EezzyTrade.
              </p>

              {/* OTP input boxes */}
              <div className="flex gap-2.5 justify-center mb-6" onPaste={handlePaste}>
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
            </>
          ) : (
            <>
              <h1 className="text-foreground font-bold text-xl text-center mb-1">Use a backup code</h1>
              <p className="text-muted-foreground text-sm text-center mb-8 leading-relaxed">
                Enter one of the backup codes you saved when you set up 2FA.
              </p>

              <div className="mb-6">
                <input
                  type="text"
                  placeholder="e.g. XXXX-XXXX"
                  value={backupCode}
                  onChange={e => { setBackupCode(e.target.value); setError('') }}
                  className="w-full bg-card border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors font-mono tracking-widest text-center"
                  autoFocus
                />
              </div>
            </>
          )}

          {error && (
            <p className="text-[#ef4444] text-sm text-center mb-4">{error}</p>
          )}

          <button
            onClick={handleVerify}
            disabled={!canSubmit || loading}
            className="w-full h-11 bg-[#F5A623] text-[#080808] font-semibold text-sm rounded-lg hover:bg-[#e89e1a] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
                Verifying...
              </span>
            ) : 'Verify'}
          </button>
        </div>

        {/* Toggle between TOTP and backup code */}
        <p className="text-muted-foreground/70 text-xs text-center mt-5">
          {useBackup ? (
            <>
              Have your authenticator?{' '}
              <button
                type="button"
                onClick={() => { setUseBackup(false); setError('') }}
                className="text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2"
              >
                Use authenticator app
              </button>
            </>
          ) : (
            <>
              Lost your authenticator?{' '}
              <button
                type="button"
                onClick={() => { setUseBackup(true); setError(''); setCode(['', '', '', '', '', '']) }}
                className="text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2"
              >
                Use a backup code
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  )
}
