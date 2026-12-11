'use client'

import { useState } from 'react'
import { deleteSavedWallet } from '@/app/actions/wallets'
import type { SavedWallet } from '@/lib/db/schema'

interface Props {
  wallets: SavedWallet[]
}

export function SavedWalletsSettings({ wallets: initial }: Props) {
  const [wallets, setWallets] = useState(initial)

  const handleDelete = async (id: string) => {
    await deleteSavedWallet(id)
    setWallets((prev) => prev.filter((w) => w.id !== id))
  }

  return (
    <div className="bg-card border border-border rounded-lg p-6">
      <div className="mb-5">
        <p className="text-foreground font-semibold text-sm">Saved Wallets</p>
        <p className="text-muted-foreground text-xs mt-0.5">Wallet addresses saved during buy orders for faster trading</p>
      </div>

      {wallets.length === 0 ? (
        <div className="border border-dashed border-border rounded-md p-8 text-center">
          <svg className="w-8 h-8 text-muted-foreground/60 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a2.25 2.25 0 00-2.25-2.25H15a3 3 0 11-6 0H5.25A2.25 2.25 0 003 12m18 0v6a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 18v-6m18 0V9M3 12V9m18-3a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6m18 0V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6" />
          </svg>
          <p className="text-muted-foreground text-sm">No saved wallets yet.</p>
          <p className="text-muted-foreground/70 text-xs mt-1">Wallets you save during a buy order will appear here.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {wallets.map((w) => (
            <div key={w.id} className="flex items-center justify-between p-4 bg-sidebar border border-border rounded-md gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-foreground text-sm font-medium">{w.label}</span>
                  <span className="text-[10px] text-[#F5A623] border border-[#F5A623]/20 bg-[#F5A623]/5 px-1.5 py-0.5 rounded font-medium">
                    {w.symbol}
                  </span>
                  <span className="text-[10px] text-muted-foreground border border-border px-1.5 py-0.5 rounded">
                    {w.network}
                  </span>
                </div>
                <p className="text-muted-foreground text-xs font-mono truncate">{w.address}</p>
              </div>
              <button
                onClick={() => handleDelete(w.id)}
                className="text-muted-foreground hover:text-red-500 transition-colors p-1.5 shrink-0"
                aria-label={`Delete ${w.label}`}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
