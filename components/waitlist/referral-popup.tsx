'use client'

import { useEffect, useState } from 'react'
import { Check, Copy, Share2, Users, X } from 'lucide-react'

interface ReferralPopupProps {
  open: boolean
  onClose: () => void
}

export function ReferralPopup({ open, onClose }: ReferralPopupProps) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    setCopied(false)
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  const shareUrl = typeof window !== 'undefined' ? window.location.origin : ''
  const shareText = "I just joined the waitlist for EezzyTrade, the biggest OTC crypto desk. Join me:"

  async function handleShare() {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'EezzyTrade', text: shareText, url: shareUrl })
        return
      } catch {
        // User cancelled or share failed — fall back to copy.
      }
    }
    handleCopy()
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Ignore — clipboard access can fail in some environments.
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="referral-popup-title"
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

        <div className="flex flex-col items-center text-center">
          <div className="flex size-16 items-center justify-center rounded-full bg-primary/10">
            <Users className="size-7 text-primary" aria-hidden />
          </div>

          <h2 id="referral-popup-title" className="mt-5 text-xl font-bold text-foreground">
            Welcome back!
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            You&apos;re already on the list. Bring your friends along to the biggest OTC desk and move up together
            when we launch.
          </p>

          <div className="mt-6 flex w-full flex-col gap-2.5">
            <button
              type="button"
              onClick={handleShare}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Share2 className="size-4" aria-hidden />
              Invite your friends
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-transparent text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              {copied ? (
                <>
                  <Check className="size-4 text-primary" aria-hidden />
                  Link copied
                </>
              ) : (
                <>
                  <Copy className="size-4" aria-hidden />
                  Copy invite link
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
