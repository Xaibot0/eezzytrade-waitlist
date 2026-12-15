'use client'

import { useEffect, useId, useRef, useState, useTransition } from 'react'
import { requestPlatformAccess } from '@/app/actions/access-request'
import { validateEmail, validatePhone } from '@/lib/lead-validation'

interface AccessRequestModalProps {
  open: boolean
  onClose: () => void
}

export function AccessRequestModal({ open, onClose }: AccessRequestModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  function handleClose() {
    onClose()
    setError(null)
    setSuccessMessage(null)
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const emailCheck = validateEmail(String(formData.get('email') ?? ''))
    if (!emailCheck.ok) return setError(emailCheck.message)
    const phoneCheck = validatePhone(String(formData.get('phone') ?? ''))
    if (!phoneCheck.ok) return setError(phoneCheck.message)
    setError(null)

    startTransition(async () => {
      const result = await requestPlatformAccess({
        email: formData.get('email'),
        phone: formData.get('phone'),
        preferSignal: formData.get('preferSignal') === 'on',
      })
      if (result.success) {
        setSuccessMessage(result.message)
      } else {
        setError(result.message)
      }
    })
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
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A8741A]">Private platform</p>
            <h2 id={titleId} className="text-2xl font-bold leading-tight text-balance">
              Join EezzyTrade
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

        {successMessage ? (
          <div className="flex flex-col gap-6">
            <p id={descriptionId} role="status" className="text-sm leading-relaxed text-[#55524B]">
              {successMessage}
            </p>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="h-12 w-full bg-[#161616] text-sm font-semibold text-[#FAF9F5] transition-colors hover:bg-[#2a2a2a]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate={false}>
            <p id={descriptionId} className="text-sm leading-relaxed text-[#55524B]">
              EezzyTrade is invite-only. Share your active email and phone number and our desk will contact you
              to get you set up.
            </p>

            <div className="flex flex-col gap-2">
              <label htmlFor="access-email" className="text-sm font-medium">
                Active email
              </label>
              <input
                id="access-email"
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                placeholder="you@example.com"
                className="h-12 border border-[#161616]/20 bg-[#FFFFFF] px-4 text-base text-[#161616] placeholder:text-[#55524B]/60 focus:border-[#A8741A] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/40"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="access-phone" className="text-sm font-medium">
                Phone number
              </label>
              <input
                id="access-phone"
                name="phone"
                type="tel"
                required
                inputMode="tel"
                autoComplete="tel"
                maxLength={20}
                pattern="\+?[0-9\s()\-]{7,20}"
                placeholder="+233 54 000 0000"
                aria-describedby="access-phone-hint"
                className="h-12 border border-[#161616]/20 bg-[#FFFFFF] px-4 text-base text-[#161616] placeholder:text-[#55524B]/60 focus:border-[#A8741A] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/40"
              />
              <p id="access-phone-hint" className="text-xs text-[#55524B]">
                Include your country code.
              </p>
            </div>

            <label className="flex cursor-pointer items-start gap-3 border border-[#161616]/15 p-4 transition-colors has-[:checked]:border-[#A8741A] has-[:checked]:bg-[#F5A623]/10">
              <input
                type="checkbox"
                name="preferSignal"
                className="mt-0.5 size-4 shrink-0 accent-[#A8741A]"
              />
              <span className="flex flex-col gap-1">
                <span className="text-sm font-medium">Contact me on Signal</span>
                <span className="text-xs leading-relaxed text-[#55524B]">
                  {"We'll reach you on this number through Signal's end-to-end encrypted chat."}
                </span>
              </span>
            </label>

            {error && (
              <p role="alert" className="text-sm text-[#B42318]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isPending}
              className="h-12 w-full bg-[#F5A623] text-sm font-semibold text-[#0d0d0d] transition-all hover:bg-[#e89e1a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? 'Sending…' : 'Request access'}
            </button>
          </form>
        )}
      </div>
    </dialog>
  )
}
