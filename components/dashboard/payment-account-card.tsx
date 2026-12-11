'use client'

import { useState } from 'react'
import type { AdminPaymentAccount } from '@/lib/db/schema'

export function PaymentAccountCard({
  account,
  amountLabel,
  title = 'Pay into this account',
}: {
  account: AdminPaymentAccount
  amountLabel?: string
  title?: string
}) {
  const [copied, setCopied] = useState(false)

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(account.accountNumber)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const isMomo = account.type?.toLowerCase() === 'momo'

  return (
    <div className="bg-[#F5A623]/5 border border-[#F5A623]/30 rounded-lg p-5 flex flex-col gap-4">
      <p className="text-[#F5A623] text-xs uppercase tracking-wider font-semibold">{title}</p>

      <div className="flex flex-col gap-1.5">
        <span className="text-muted-foreground text-xs uppercase tracking-wider">
          {isMomo ? 'Mobile money number' : 'Account number'}
        </span>
        <div className="flex items-center justify-between gap-3 bg-background/60 border border-[#F5A623]/30 rounded-md px-4 py-3">
          <span className="text-[#F5A623] font-mono font-bold text-xl tracking-wider break-all">
            {account.accountNumber}
          </span>
          <button
            type="button"
            onClick={copyNumber}
            className="shrink-0 px-3 py-1.5 rounded-md bg-[#F5A623] text-[#080808] text-xs font-semibold hover:bg-[#d9921e] transition-colors"
            aria-label="Copy account number"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      <dl className="flex flex-col gap-2 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Account name</dt>
          <dd className="text-foreground font-medium text-right">{account.accountName}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Provider</dt>
          <dd className="text-foreground font-medium text-right">
            {account.provider?.trim() || '—'} {isMomo ? 'MoMo' : ''}
          </dd>
        </div>
        {amountLabel && (
          <div className="flex justify-between gap-4 pt-2 border-t border-[#F5A623]/20">
            <dt className="text-muted-foreground">Amount to send</dt>
            <dd className="text-foreground font-semibold text-right">{amountLabel}</dd>
          </div>
        )}
      </dl>
    </div>
  )
}
