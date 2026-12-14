'use client'

import { useEffect, useId, useRef, useState } from 'react'

const WHATSAPP_NUMBER = '233553646568'
const MIN_F2F_USDT = 5000
const PARTNER_URL = 'https://odxchange.co'
const REDIRECT_DELAY_MS = 2500

type Step =
  | { kind: 'form' }
  | { kind: 'too-small'; amount: number }
  | { kind: 'redirecting'; whatsappUrl: string; amount: number }

interface StartTradingModalProps {
  open: boolean
  onClose: () => void
}

const usdtFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

function parseUsdt(raw: string): number | null {
  const cleaned = raw.replace(/[,\s]/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const value = Number(cleaned)
  return Number.isFinite(value) && value > 0 ? value : null
}

function buildWhatsappUrl(name: string, amount: number) {
  const message = `Hey team, my name is ${name} and I want to trade F2F. My trade value is ${usdtFormatter.format(amount)} USDT.`
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
}

export function StartTradingModal({ open, onClose }: StartTradingModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [step, setStep] = useState<Step>({ kind: 'form' })
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState<string | null>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    if (step.kind !== 'redirecting') return
    // Embedded previews block top-level navigation, so the visible link is the fallback there.
    if (window.self !== window.top) return
    const timer = window.setTimeout(() => {
      window.location.href = step.whatsappUrl
    }, REDIRECT_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [step])

  function handleClose() {
    onClose()
    setStep({ kind: 'form' })
    setError(null)
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedName = name.trim().replace(/\s+/g, ' ')
    if (trimmedName.length < 2) {
      setError('Please enter your name.')
      return
    }
    const parsedAmount = parseUsdt(amount)
    if (parsedAmount === null) {
      setError('Enter the trade value in USDT using numbers only, for example 10000.')
      return
    }
    setError(null)
    if (parsedAmount < MIN_F2F_USDT) {
      setStep({ kind: 'too-small', amount: parsedAmount })
    } else {
      setStep({ kind: 'redirecting', amount: parsedAmount, whatsappUrl: buildWhatsappUrl(trimmedName, parsedAmount) })
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={handleClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialogRef.current?.close()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md bg-[#FAF9F5] p-0 text-[#161616] shadow-2xl backdrop:bg-[#0d0d0d]/70 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A8741A]">Face2Face desk</p>
            <h2 id={titleId} className="text-2xl font-bold leading-tight text-balance">
              {step.kind === 'form' && 'Start trading'}
              {step.kind === 'too-small' && 'This trade is too small for F2F'}
              {step.kind === 'redirecting' && 'Connecting you to our desk'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close"
            className="-mr-2 -mt-1 flex size-9 items-center justify-center text-[#55524B] transition-colors hover:bg-[#161616]/5 hover:text-[#161616]"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {step.kind === 'form' && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
            <p id={descriptionId} className="text-sm leading-relaxed text-[#55524B]">
              Tell us who you are and how much you want to trade. F2F trades start from{' '}
              {usdtFormatter.format(MIN_F2F_USDT)} USDT.
            </p>

            <div className="flex flex-col gap-2">
              <label htmlFor="trade-name" className="text-sm font-medium">
                Your name
              </label>
              <input
                id="trade-name"
                name="name"
                type="text"
                required
                maxLength={60}
                autoComplete="name"
                placeholder="Kofi Mensah"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="h-12 border border-[#161616]/20 bg-[#FFFFFF] px-4 text-base text-[#161616] placeholder:text-[#55524B]/60 focus:border-[#A8741A] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/40"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="trade-amount" className="text-sm font-medium">
                What value are you trading?
              </label>
              <div className="flex h-12 items-stretch border border-[#161616]/20 bg-[#FFFFFF] focus-within:border-[#A8741A] focus-within:ring-2 focus-within:ring-[#F5A623]/40">
                <input
                  id="trade-amount"
                  name="amount"
                  type="text"
                  required
                  inputMode="decimal"
                  maxLength={16}
                  placeholder="10,000"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value.replace(/[^\d.,]/g, ''))}
                  aria-describedby="trade-amount-hint"
                  className="min-w-0 flex-1 bg-transparent px-4 text-base text-[#161616] placeholder:text-[#55524B]/60 focus:outline-none"
                />
                <span className="flex items-center border-l border-[#161616]/15 px-4 text-sm font-semibold text-[#55524B]">
                  USDT
                </span>
              </div>
              <p id="trade-amount-hint" className="text-xs text-[#55524B]">
                Enter the amount in USDT, not cedis or another currency.
              </p>
            </div>

            {error && (
              <p role="alert" className="text-sm text-[#B42318]">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="h-12 w-full bg-[#F5A623] text-sm font-semibold text-[#0d0d0d] transition-all hover:bg-[#e89e1a] active:scale-[0.98]"
            >
              Continue
            </button>
          </form>
        )}

        {step.kind === 'too-small' && (
          <div className="flex flex-col gap-6">
            <p id={descriptionId} role="status" className="text-sm leading-relaxed text-[#55524B]">
              {usdtFormatter.format(step.amount)} USDT is below our {usdtFormatter.format(MIN_F2F_USDT)} USDT
              minimum for Face2Face trades. Register and trade with our trusted partner, ODX Exchange, instead.
            </p>
            <a
              href={PARTNER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-12 w-full items-center justify-center bg-[#F5A623] text-sm font-semibold text-[#0d0d0d] transition-all hover:bg-[#e89e1a] active:scale-[0.98]"
            >
              Register on odxchange.co
            </a>
            <button
              type="button"
              onClick={() => setStep({ kind: 'form' })}
              className="text-sm font-medium text-[#55524B] underline underline-offset-4 hover:text-[#161616]"
            >
              Change amount
            </button>
          </div>
        )}

        {step.kind === 'redirecting' && (
          <div className="flex flex-col gap-6">
            <p id={descriptionId} role="status" className="text-sm leading-relaxed text-[#55524B]">
              Thanks. We&apos;re redirecting you to a human contact on WhatsApp to continue your{' '}
              {usdtFormatter.format(step.amount)} USDT trade. Your message is already written for you.
            </p>
            <a
              href={step.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-12 w-full items-center justify-center bg-[#161616] text-sm font-semibold text-[#FAF9F5] transition-colors hover:bg-[#2a2a2a]"
            >
              Open WhatsApp now
            </a>
          </div>
        )}
      </div>
    </dialog>
  )
}
