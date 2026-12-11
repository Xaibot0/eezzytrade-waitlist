'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { X } from 'lucide-react'
import { RiddleCountdown } from '@/components/waitlist/riddle-countdown'

interface LaunchDateModalProps {
  open: boolean
  onClose: () => void
}

export function LaunchDateModal({ open, onClose }: LaunchDateModalProps) {
  const [stage, setStage] = useState<'ask' | 'riddle'>('ask')

  useEffect(() => {
    if (!open) return
    setStage('ask')
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="launch-date-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200"
      />

      <div className="relative w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute right-4 top-4 text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="size-4" aria-hidden />
        </button>

        {stage === 'ask' ? (
          <div className="flex flex-col items-center text-center">
            <div className="relative size-24 animate-hourglass-flip">
              <Image
                src="/images/hourglass-gold.png"
                alt="Golden hourglass"
                fill
                sizes="96px"
                className="object-contain drop-shadow-[0_0_18px_rgba(212,175,55,0.45)]"
                priority
              />
            </div>

            <h2 id="launch-date-modal-title" className="mt-4 text-xl font-bold text-foreground">
              Curious when we launch?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              We can give you a hint about the launch date &mdash; if you think you can guess it.
            </p>

            <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                className="h-10 flex-1 rounded-lg border border-border bg-transparent text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                No thanks
              </button>
              <button
                type="button"
                onClick={() => setStage('riddle')}
                className="h-10 flex-1 rounded-lg bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Yes, give me a hint
              </button>
            </div>
          </div>
        ) : (
          <RiddleCountdown onDone={onClose} />
        )}
      </div>
    </div>
  )
}
