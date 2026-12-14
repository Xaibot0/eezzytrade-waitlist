'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { requestPlatformAccess } from '@/app/actions/access-request'
import { checkReturningLead } from '@/app/actions/returning-lead'
import { LEAD_SOURCES, type LeadSource } from '@/lib/lead-sources'

const WHATSAPP_NUMBER = '233553646568'
const MIN_F2F_USDT = 50000
const PARTNER_URL = 'https://odxchange.co'
const REDIRECT_DELAY_MS = 2500
const QUICK_AMOUNTS = [50000, 100000, 250000, 500000]
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^\+?[0-9]{7,15}$/

type QuestionStep = 'name' | 'amount' | 'email' | 'phone' | 'source'
type Step = QuestionStep | 'too-small' | 'redirecting' | 'welcome-back'

const QUESTION_ORDER: QuestionStep[] = ['name', 'amount', 'email', 'phone', 'source']

interface StartTradingModalProps {
  open: boolean
  onClose: () => void
}

const usdtFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
const compactFormatter = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

function parseUsdt(raw: string): number | null {
  const cleaned = raw.replace(/[,\s]/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const value = Number(cleaned)
  return Number.isFinite(value) && value > 0 ? value : null
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? ''
}

function buildWhatsappUrl(name: string, amount: number) {
  const message = `Hey team, my name is ${name} and I want to trade F2F. My trade value is ${usdtFormatter.format(amount)} USDT.`
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
}

export function StartTradingModal({ open, onClose }: StartTradingModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<Step>('name')
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const titleId = useId()
  const hintId = useId()

  const trimmedName = name.trim().replace(/\s+/g, ' ')
  const parsedAmount = parseUsdt(amount)
  const whatsappUrl = parsedAmount ? buildWhatsappUrl(trimmedName, parsedAmount) : ''
  const questionIndex = QUESTION_ORDER.indexOf(step as QuestionStep)
  const isQuestion = questionIndex !== -1

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    if (!open || !isQuestion || step === 'source') return
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [open, step, isQuestion])

  useEffect(() => {
    if ((step !== 'redirecting' && step !== 'welcome-back') || !whatsappUrl) return
    // Embedded previews block top-level navigation, so the visible link is the fallback there.
    if (window.self !== window.top) return
    const timer = window.setTimeout(() => {
      window.location.href = whatsappUrl
    }, REDIRECT_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [step, whatsappUrl])

  function handleClose() {
    onClose()
    setStep('name')
    setError(null)
  }

  function goBack() {
    setError(null)
    if (step === 'too-small') return setStep('amount')
    if (questionIndex > 0) setStep(QUESTION_ORDER[questionIndex - 1])
  }

  function submitAmount(value: string) {
    const parsed = parseUsdt(value)
    if (parsed === null) {
      setError('Numbers only please, in USDT. For example 10000.')
      return
    }
    setError(null)
    setStep(parsed < MIN_F2F_USDT ? 'too-small' : 'email')
  }

  async function isReturning(field: 'email' | 'phone', value: string) {
    setChecking(true)
    try {
      const result = await checkReturningLead({ field, value })
      return result.known
    } catch (err) {
      console.error('Returning lead check failed:', err)
      return false
    } finally {
      setChecking(false)
    }
  }

  async function handleNext(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    if (checking) return
    if (step === 'name') {
      if (trimmedName.length < 2) return setError('What should we call you?')
      setError(null)
      return setStep('amount')
    }
    if (step === 'amount') return submitAmount(amount)
    if (step === 'email') {
      const cleanEmail = email.trim().toLowerCase()
      if (!EMAIL_RE.test(cleanEmail)) return setError('That email doesn\u2019t look quite right.')
      setError(null)
      return setStep((await isReturning('email', cleanEmail)) ? 'welcome-back' : 'phone')
    }
    if (step === 'phone') {
      const cleanPhone = phone.replace(/[\s()-]/g, '')
      if (!PHONE_RE.test(cleanPhone)) return setError('Add your number with the country code, like +233 54 000 0000.')
      setError(null)
      return setStep((await isReturning('phone', cleanPhone)) ? 'welcome-back' : 'source')
    }
    if (step === 'source') finishLead(null)
  }

  function finishLead(source: LeadSource | null) {
    const cleanPhone = phone.replace(/[\s()-]/g, '')
    requestPlatformAccess({
      email: email.trim(),
      phone: cleanPhone,
      preferSignal: false,
      source,
      flow: 'trade-now',
      name: trimmedName,
      tradeValueUsdt: parsedAmount,
    }).catch((err) => {
      console.error('Failed to save trade lead:', err)
    })
    setStep('redirecting')
  }

  const questions: Record<QuestionStep, { eyebrow: string; title: string; hint?: string }> = {
    name: { eyebrow: 'Let\u2019s get you started', title: 'First, what\u2019s your name?' },
    amount: {
      eyebrow: `Nice to meet you, ${firstName(trimmedName)}`,
      title: 'What is the value of your trade in USDT?',
      hint: 'Tap an amount or type your own.',
    },
    email: { eyebrow: 'Great, that works for F2F', title: 'Where can we email you?' },
    phone: { eyebrow: 'Almost there', title: 'And your phone number?', hint: 'Include your country code.' },
    source: {
      eyebrow: 'Last one, and it\u2019s optional',
      title: 'Where did you hear about us?',
      hint: 'Tap one, or skip straight to the desk.',
    },
  }

  const answeredChips = [
    questionIndex > 0 && trimmedName ? trimmedName : null,
    questionIndex > 1 && parsedAmount ? `${compactFormatter.format(parsedAmount)} USDT` : null,
    questionIndex > 2 && email ? email.trim() : null,
    questionIndex > 3 && phone ? phone.trim() : null,
  ].filter(Boolean) as string[]

  const enterAnimation =
    'animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out fill-mode-both motion-reduce:animate-none'

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialogRef.current?.close()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md overflow-hidden bg-[#FAF9F5] p-0 text-[#161616] shadow-2xl backdrop:bg-[#0d0d0d]/70 backdrop:backdrop-blur-sm open:animate-in open:fade-in open:zoom-in-95 open:duration-300 motion-reduce:open:animate-none"
    >
      <div className="flex h-1 w-full gap-1 bg-[#161616]/5" aria-hidden="true">
        {QUESTION_ORDER.map((question, index) => {
          const filled =
            step === 'redirecting' || step === 'welcome-back' || (isQuestion && index <= questionIndex) || (step === 'too-small' && index <= 1)
          return (
            <span
              key={question}
              className={`h-full flex-1 origin-left transition-transform duration-500 ease-out ${
                filled ? 'scale-x-100 bg-[#F5A623]' : 'scale-x-0 bg-[#F5A623]'
              }`}
            />
          )
        })}
      </div>

      <div className="flex min-h-[26rem] flex-col gap-6 p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          {(questionIndex > 0 || step === 'too-small') ? (
            <button
              type="button"
              onClick={goBack}
              className="-ml-2 flex h-9 items-center gap-1 px-2 text-sm font-medium text-[#55524B] transition-colors hover:text-[#161616]"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 18l-6-6 6-6" />
              </svg>
              Back
            </button>
          ) : (
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A8741A]">Face2Face desk</p>
          )}
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close"
            className="-mr-2 flex size-9 items-center justify-center text-[#55524B] transition-colors hover:bg-[#161616]/5 hover:text-[#161616]"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {answeredChips.length > 0 && isQuestion && (
          <ul className="flex flex-wrap gap-2" aria-label="Your answers so far">
            {answeredChips.map((chip) => (
              <li
                key={chip}
                className="animate-in fade-in zoom-in-90 duration-300 motion-reduce:animate-none max-w-full truncate bg-[#161616] px-3 py-1 text-xs font-medium text-[#FAF9F5]"
              >
                {chip}
              </li>
            ))}
          </ul>
        )}

        {isQuestion && (
          <form key={step} onSubmit={handleNext} noValidate className="flex flex-1 flex-col gap-6">
            <div className="flex flex-col gap-2">
              <p className={`${enterAnimation} text-sm font-medium text-[#A8741A]`}>{questions[step as QuestionStep].eyebrow}</p>
              <h2 id={titleId} className={`${enterAnimation} delay-100 text-2xl font-bold leading-tight text-balance sm:text-3xl`}>
                {step === 'source' ? (
                  questions.source.title
                ) : (
                  <label htmlFor="trade-input">{questions[step as QuestionStep].title}</label>
                )}
              </h2>
              {step === 'name' && (
                <p className={`${enterAnimation} delay-150 text-sm leading-relaxed text-[#55524B]`}>
                  You can trade any token via our F2F desk. A few quick questions and you&apos;re through to a real person.
                </p>
              )}
            </div>

            {step === 'source' && (
              <div className="flex flex-col gap-3">
                <p className="text-xs text-[#55524B]">{questions.source.hint}</p>
                <ul className="flex flex-wrap gap-2" aria-label="Where you heard about us">
                  {LEAD_SOURCES.map((source, index) => (
                    <li key={source}>
                      <button
                        type="button"
                        onClick={() => finishLead(source)}
                        style={{ animationDelay: `${200 + index * 40}ms` }}
                        className="animate-in fade-in slide-in-from-bottom-2 duration-300 fill-mode-both motion-reduce:animate-none border border-[#161616]/15 bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#161616] transition-all hover:-translate-y-0.5 hover:border-[#F5A623] hover:bg-[#F5A623]/10 active:scale-95"
                      >
                        {source}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {step !== 'source' && (
            <div className={`${enterAnimation} delay-200 flex flex-col gap-3`}>
              <div className="flex items-end gap-3 border-b-2 border-[#161616]/15 pb-2 transition-colors focus-within:border-[#F5A623]">
                <input
                  ref={inputRef}
                  id="trade-input"
                  aria-describedby={hintId}
                  aria-invalid={error ? true : undefined}
                  {...(step === 'name' && {
                    type: 'text',
                    autoComplete: 'name',
                    maxLength: 60,
                    placeholder: 'Kofi Mensah',
                    value: name,
                    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value),
                  })}
                  {...(step === 'amount' && {
                    type: 'text',
                    inputMode: 'decimal' as const,
                    maxLength: 16,
                    placeholder: '50,000',
                    value: amount,
                    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setAmount(e.target.value.replace(/[^\d.,]/g, '')),
                  })}
                  {...(step === 'email' && {
                    type: 'email',
                    autoComplete: 'email',
                    maxLength: 254,
                    placeholder: 'you@example.com',
                    value: email,
                    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value),
                  })}
                  {...(step === 'phone' && {
                    type: 'tel',
                    autoComplete: 'tel',
                    inputMode: 'tel' as const,
                    maxLength: 20,
                    placeholder: '+233 54 000 0000',
                    value: phone,
                    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setPhone(e.target.value),
                  })}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return
                    if (event.nativeEvent.isComposing || event.keyCode === 229) event.preventDefault()
                  }}
                  className="min-w-0 flex-1 bg-transparent text-2xl font-semibold text-[#161616] placeholder:font-normal placeholder:text-[#55524B]/40 focus:outline-none"
                />
                {step === 'amount' && <span className="pb-1 text-sm font-bold tracking-wider text-[#55524B]">USDT</span>}
              </div>

              <p id={hintId} className="text-xs text-[#55524B]">
                {questions[step as QuestionStep].hint ?? 'Press Enter to continue.'}
              </p>

              {step === 'amount' && (
                <div className="flex flex-wrap gap-2">
                  {QUICK_AMOUNTS.map((value, index) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        const formatted = usdtFormatter.format(value)
                        setAmount(formatted)
                        submitAmount(formatted)
                      }}
                      style={{ animationDelay: `${250 + index * 60}ms` }}
                      className="animate-in fade-in slide-in-from-bottom-2 duration-300 fill-mode-both motion-reduce:animate-none border border-[#161616]/15 bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#161616] transition-all hover:-translate-y-0.5 hover:border-[#F5A623] hover:bg-[#F5A623]/10 active:scale-95"
                    >
                      {compactFormatter.format(value)}
                      {index === QUICK_AMOUNTS.length - 1 ? '+' : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>
            )}

            {error && (
              <p role="alert" className="animate-in fade-in slide-in-from-left-2 duration-200 motion-reduce:animate-none text-sm text-[#B42318]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={checking}
              aria-busy={checking || undefined}
              className={`${enterAnimation} delay-300 group mt-auto flex h-12 w-full items-center justify-center gap-2 bg-[#F5A623] text-sm font-semibold text-[#0d0d0d] transition-all hover:bg-[#e89e1a] active:scale-[0.98] disabled:cursor-wait disabled:opacity-70`}
            >
              {checking ? 'Checking\u2026' : step === 'source' ? 'Skip and connect me' : 'Next'}
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          </form>
        )}

        {step === 'too-small' && parsedAmount !== null && (
          <div key="too-small" className="flex flex-1 flex-col gap-6">
            <div className="flex flex-col gap-2">
              <p className={`${enterAnimation} text-sm font-medium text-[#A8741A]`}>
                Thanks, {firstName(trimmedName)}
              </p>
              <h2 id={titleId} className={`${enterAnimation} delay-100 text-2xl font-bold leading-tight text-balance sm:text-3xl`}>
                This trade is too small for F2F
              </h2>
            </div>
            <p role="status" className={`${enterAnimation} delay-200 text-sm leading-relaxed text-[#55524B]`}>
              {usdtFormatter.format(parsedAmount)} USDT is below our {usdtFormatter.format(MIN_F2F_USDT)} USDT minimum
              for Face2Face trades. Register and trade with our trusted partner, ODX Exchange, instead.
            </p>
            <div className={`${enterAnimation} delay-300 mt-auto flex flex-col gap-4`}>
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
                onClick={goBack}
                className="text-sm font-medium text-[#55524B] underline underline-offset-4 hover:text-[#161616]"
              >
                Change amount
              </button>
            </div>
          </div>
        )}

        {step === 'welcome-back' && parsedAmount !== null && (
          <div key="welcome-back" className="flex flex-1 flex-col items-start gap-6">
            <span className="relative flex size-14 items-center justify-center bg-[#F5A623] text-[#0d0d0d] animate-in zoom-in-50 fade-in duration-500 motion-reduce:animate-none">
              <span className="absolute inset-0 animate-ping bg-[#F5A623]/40 motion-reduce:hidden" aria-hidden="true" />
              <svg aria-hidden="true" viewBox="0 0 24 24" className="relative size-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </span>
            <div className="flex flex-col gap-2">
              <p className={`${enterAnimation} delay-100 text-sm font-medium text-[#A8741A]`}>
                Good to see you again, {firstName(trimmedName)}
              </p>
              <h2 id={titleId} className={`${enterAnimation} delay-150 text-2xl font-bold leading-tight text-balance sm:text-3xl`}>
                Welcome back
              </h2>
            </div>
            <p role="status" className={`${enterAnimation} delay-200 text-sm leading-relaxed text-[#55524B]`}>
              We already have your details, so we&apos;re directing you straight to our WhatsApp to continue your{' '}
              {usdtFormatter.format(parsedAmount)} USDT trade.
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${enterAnimation} delay-300 mt-auto flex h-12 w-full items-center justify-center bg-[#161616] text-sm font-semibold text-[#FAF9F5] transition-colors hover:bg-[#2a2a2a]`}
            >
              Open WhatsApp now
            </a>
          </div>
        )}

        {step === 'redirecting' && parsedAmount !== null && (
          <div key="redirecting" className="flex flex-1 flex-col items-start gap-6">
            <span className="relative flex size-14 items-center justify-center bg-[#F5A623] text-[#0d0d0d] animate-in zoom-in-50 fade-in duration-500 motion-reduce:animate-none">
              <span className="absolute inset-0 animate-ping bg-[#F5A623]/40 motion-reduce:hidden" aria-hidden="true" />
              <svg aria-hidden="true" viewBox="0 0 24 24" className="relative size-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 13l4 4L19 7" />
              </svg>
            </span>
            <div className="flex flex-col gap-2">
              <p className={`${enterAnimation} delay-100 text-sm font-medium text-[#A8741A]`}>
                You&apos;re all set, {firstName(trimmedName)}
              </p>
              <h2 id={titleId} className={`${enterAnimation} delay-150 text-2xl font-bold leading-tight text-balance sm:text-3xl`}>
                Connecting you to our desk
              </h2>
            </div>
            <p role="status" className={`${enterAnimation} delay-200 text-sm leading-relaxed text-[#55524B]`}>
              We&apos;re redirecting you to a human contact on WhatsApp to continue your{' '}
              {usdtFormatter.format(parsedAmount)} USDT trade. Your message is already written for you.
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${enterAnimation} delay-300 mt-auto flex h-12 w-full items-center justify-center bg-[#161616] text-sm font-semibold text-[#FAF9F5] transition-colors hover:bg-[#2a2a2a]`}
            >
              Open WhatsApp now
            </a>
          </div>
        )}
      </div>
    </dialog>
  )
}
