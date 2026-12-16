'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { verifyAccessId } from '@/app/actions/access-id'
import { useJoinEezzy } from '@/components/landing/join-eezzy-provider'

export function AccessIdGate() {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const router = useRouter()
  const { openJoinModal } = useJoinEezzy()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setError(null)
    startTransition(async () => {
      const result = await verifyAccessId(formData.get('accessId'))
      if (result.success) {
        dialogRef.current?.close()
        router.refresh()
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
      onCancel={(event) => event.preventDefault()}
      className="m-auto w-[calc(100%-2rem)] max-w-md bg-[#FAF9F5] p-0 text-[#161616] shadow-2xl backdrop:bg-[#0d0d0d]/80 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A8741A]">Private platform</p>
          <h2 id={titleId} className="text-2xl font-bold leading-tight text-balance">
            Enter your Access ID
          </h2>
          <p id={descriptionId} className="text-sm leading-relaxed text-[#55524B]">
            EezzyTrade is invite-only. Paste the unique Access ID from your Join Eezzy confirmation email to
            continue to sign in.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="access-id" className="text-sm font-medium">
              Access ID
            </label>
            <input
              id="access-id"
              name="accessId"
              type="text"
              required
              autoFocus
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={64}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'access-id-error' : undefined}
              className="h-12 border border-[#161616]/20 bg-[#FFFFFF] px-4 font-mono text-sm text-[#161616] placeholder:text-[#55524B]/60 focus:border-[#A8741A] focus:outline-none focus:ring-2 focus:ring-[#F5A623]/40"
            />
          </div>

          {error && (
            <p id="access-id-error" role="alert" className="text-sm text-[#B42318]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="h-12 w-full bg-[#F5A623] text-sm font-semibold text-[#0d0d0d] transition-all hover:bg-[#e89e1a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? 'Checking…' : 'Continue'}
          </button>
        </form>

        <div className="flex flex-col gap-2 border-t border-[#161616]/10 pt-5 text-sm text-[#55524B] sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={openJoinModal}
            className="text-left font-medium text-[#A8741A] underline-offset-4 hover:underline"
          >
            {"Don't have an ID? Join Eezzy"}
          </button>
          <Link href="/" className="underline-offset-4 hover:text-[#161616] hover:underline">
            Back to home
          </Link>
        </div>
      </div>
    </dialog>
  )
}
