'use client'

import { useState } from 'react'
import { updateConversionStatus } from '@/app/actions/conversions'
import type { Conversion } from '@/lib/db/schema'

const STATUS_STYLES: Record<string, string> = {
  pending:               'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
  awaiting_confirmation: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  processing:            'bg-purple-500/10 text-purple-500 border-purple-500/20',
  completed:             'bg-green-500/10 text-green-500 border-green-500/20',
  cancelled:             'bg-destructive/10 text-destructive border-destructive/20',
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${STATUS_STYLES[status] ?? 'bg-muted text-muted-foreground border-border'}`}>
      {status.replace('_', ' ')}
    </span>
  )
}

export function ConversionRequestsTable({ requests }: { requests: Conversion[] }) {
  const [selected, setSelected] = useState<Conversion | null>(null)
  const [updating, setUpdating] = useState<string | null>(null)
  const [adminNote, setAdminNote] = useState('')
  const [screenshotOpen, setScreenshotOpen] = useState(false)

  async function handleStatus(id: string, status: string) {
    setUpdating(id)
    try {
      await updateConversionStatus(id, status, adminNote || undefined)
      setSelected(prev => prev ? { ...prev, status } : null)
      setAdminNote('')
    } finally {
      setUpdating(null)
    }
  }

  if (requests.length === 0) {
    return (
      <div className="border border-border rounded-lg p-8 text-center">
        <p className="text-muted-foreground text-sm">No conversion requests yet.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-foreground">Conversion Requests</h3>

      {/* Table */}
      <div className="border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/40">
                {['Ref', 'Pair', 'Amount', 'Receive', 'Status', 'Proof', 'Date', ''].map(h => (
                  <th key={h} className="px-3 py-2.5 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {requests.map(r => (
                <tr key={r.id} className="hover:bg-secondary/30 transition-colors">
                  <td className="px-3 py-2.5 font-mono text-xs text-foreground whitespace-nowrap">{r.conversionNumber}</td>
                  <td className="px-3 py-2.5 text-xs text-foreground whitespace-nowrap">
                    <span className="text-primary font-semibold">{r.fromAssetSymbol}</span>
                    <span className="text-muted-foreground mx-1">→</span>
                    <span className="text-primary font-semibold">{r.toAssetSymbol}</span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-xs text-foreground whitespace-nowrap">{r.fromAmount} {r.fromAssetSymbol}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-foreground whitespace-nowrap">{r.toAmount} {r.toAssetSymbol}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap"><StatusBadge status={r.status} /></td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {r.txHash || r.screenshotUrl ? (
                      <span className="inline-flex items-center gap-1 text-xs text-green-500">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        Submitted
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Pending</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <button
                      onClick={() => { setSelected(r); setAdminNote(r.adminNote ?? '') }}
                      className="text-xs text-primary hover:underline"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60">
          <div className="bg-card border border-border rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <div>
                <p className="text-sm font-semibold text-foreground">{selected.conversionNumber}</p>
                <p className="text-xs text-muted-foreground">{selected.fromAssetSymbol} → {selected.toAssetSymbol}</p>
              </div>
              <button onClick={() => setSelected(null)} className="text-muted-foreground hover:text-foreground transition-colors">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Conversion summary */}
              <div className="border border-border rounded-lg divide-y divide-border text-xs">
                {([
                  ['Status',          <StatusBadge key="s" status={selected.status} />],
                  ['Send amount',     `${selected.fromAmount} ${selected.fromAssetSymbol}`],
                  ['Receive amount',  `${selected.toAmount} ${selected.toAssetSymbol}`],
                  ['Deposit wallet',  selected.depositWalletAddress],
                  ['Deposit network', selected.depositWalletNetwork],
                  ['Receive wallet',  selected.receiveWalletAddress],
                  ['Receive network', selected.receiveWalletNetwork],
                  ['Submitted',       new Date(selected.createdAt).toLocaleString()],
                ] as [string, React.ReactNode][]).map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 px-4 py-2">
                    <span className="text-muted-foreground shrink-0">{label}</span>
                    <span className="text-foreground font-mono text-right break-all">{value}</span>
                  </div>
                ))}
              </div>

              {/* Payment proof */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-foreground uppercase tracking-wide">Payment Proof</p>

                {selected.txHash ? (
                  <div className="space-y-1.5">
                    <p className="text-xs text-muted-foreground">Transaction Hash / TXID</p>
                    <div className="flex items-center gap-2 p-2.5 bg-secondary rounded-lg border border-border">
                      <span className="text-xs font-mono text-foreground flex-1 break-all">{selected.txHash}</span>
                      <button
                        onClick={() => navigator.clipboard.writeText(selected.txHash!)}
                        className="shrink-0 text-xs px-2 py-1 bg-primary/10 text-primary border border-primary/20 rounded"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic">No transaction hash submitted yet.</p>
                )}

                {selected.screenshotUrl ? (
                  <div className="space-y-1.5">
                    <p className="text-xs text-muted-foreground">Screenshot</p>
                    <button
                      onClick={() => setScreenshotOpen(true)}
                      className="w-full border border-border rounded-lg overflow-hidden hover:border-primary/40 transition-colors"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/blob-proxy?pathname=${encodeURIComponent(selected.screenshotUrl)}`}
                        alt="Payment screenshot"
                        className="w-full max-h-48 object-contain bg-secondary"
                      />
                      <p className="text-xs text-muted-foreground py-1.5 text-center">Click to enlarge</p>
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic">No screenshot submitted yet.</p>
                )}
              </div>

              {/* Admin note + status actions */}
              <div className="space-y-3 border-t border-border pt-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground uppercase tracking-wide">Admin Note (optional)</label>
                  <textarea
                    value={adminNote}
                    onChange={e => setAdminNote(e.target.value)}
                    rows={2}
                    placeholder="Add a note for the user or internal record..."
                    className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-foreground resize-none placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {['processing', 'completed', 'cancelled'].map(status => (
                    <button
                      key={status}
                      onClick={() => handleStatus(selected.id, status)}
                      disabled={!!updating || selected.status === status}
                      className={`py-2 text-xs font-semibold rounded-lg border transition-colors disabled:opacity-40 disabled:cursor-not-allowed capitalize
                        ${status === 'completed'  ? 'bg-green-500/10 text-green-500 border-green-500/25 hover:bg-green-500/20' : ''}
                        ${status === 'processing' ? 'bg-purple-500/10 text-purple-500 border-purple-500/25 hover:bg-purple-500/20' : ''}
                        ${status === 'cancelled'  ? 'bg-destructive/10 text-destructive border-destructive/25 hover:bg-destructive/20' : ''}
                      `}
                    >
                      {updating === selected.id ? '...' : `Mark ${status}`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Screenshot fullscreen lightbox */}
      {screenshotOpen && selected?.screenshotUrl && (
        <div
          className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setScreenshotOpen(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/blob-proxy?pathname=${encodeURIComponent(selected.screenshotUrl)}`}
            alt="Payment screenshot fullscreen"
            className="max-w-full max-h-full object-contain rounded-lg"
          />
        </div>
      )}
    </div>
  )
}
