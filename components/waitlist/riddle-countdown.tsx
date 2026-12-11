'use client'

import { useState, type FormEvent } from 'react'
import Image from 'next/image'
import { HelpCircle } from 'lucide-react'

const RIDDLE = 'I have no hands, yet I can be broken. Guess me, and the launch date reveals itself.'

// The launch date is a closely guarded secret — every guess is deliberately
// wrong, and the final message keeps that mystery intact rather than
// revealing (or admitting the absence of) an actual date.
const HINTS = [
  "Not quite. Here's a hint: it isn't a clock.",
  'Still no. Think about something you make... and can\u2019t take back.',
  'Close-ish? The answer starts with "a pro—". Try again.',
  "So close, yet so far. That secret stays locked in the vault until launch day.",
]

export function RiddleCountdown({ onDone }: { onDone?: () => void } = {}) {
  const [guess, setGuess] = useState('')
  const [attempts, setAttempts] = useState(0)
  const [revealed, setRevealed] = useState(false)

  function handleGuess(e: FormEvent) {
    e.preventDefault()
    if (!guess.trim()) return
    setAttempts((a) => Math.min(a + 1, HINTS.length))
    setGuess('')
    if (attempts + 1 >= HINTS.length) setRevealed(true)
  }

  return (
    <div className="rounded-2xl border border-border bg-card px-5 py-6">
      <div className="flex items-center justify-center gap-2 text-primary">
        <HelpCircle className="size-4" aria-hidden />
        <span className="text-xs font-semibold uppercase tracking-[0.15em]">Guess the launch date</span>
      </div>

      <p className="mx-auto mt-3 max-w-sm text-balance text-center text-sm leading-relaxed text-foreground">
        {RIDDLE}
      </p>

      {!revealed ? (
        <>
          <form onSubmit={handleGuess} className="mx-auto mt-4 flex max-w-sm gap-2">
            <input
              type="text"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              placeholder="Your answer..."
              aria-label="Your riddle answer"
              className="h-10 flex-1 rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-ring focus:ring-3 focus:ring-ring/20"
            />
            <button
              type="submit"
              className="h-10 shrink-0 rounded-lg bg-secondary px-4 text-sm font-medium text-secondary-foreground transition-colors hover:bg-secondary/80"
            >
              Guess
            </button>
          </form>

          {attempts > 0 && (
            <p className="mx-auto mt-3 max-w-sm text-center text-xs leading-relaxed text-muted-foreground" role="status">
              {HINTS[attempts - 1]}
            </p>
          )}
        </>
      ) : (
        <div className="mx-auto mt-4 flex max-w-sm flex-col items-center gap-1.5 text-center">
          <Image src="/eezzy-logo.png" alt="EezzyTrade" width={28} height={28} className="select-none" />
          <p className="text-sm leading-relaxed text-foreground">
            Nice try &mdash; but the launch date stays under lock and key for now.
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            You&apos;re on the list, so you&apos;ll be the first to know the moment it&apos;s revealed.
          </p>
          {onDone && (
            <button
              type="button"
              onClick={onDone}
              className="mt-3 h-9 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Got it
            </button>
          )}
        </div>
      )}
    </div>
  )
}
