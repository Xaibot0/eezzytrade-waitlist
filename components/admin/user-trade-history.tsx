'use client'

import { useState, useTransition } from 'react'
import { getUserTradesWithPayments, downloadUserTradesCsv } from '@/app/actions/admin'
import { formatDate, formatDateTime } from '@/lib/utils'

type Trade = Awaited<ReturnType<typeof getUserTradesWithPayments>>[number]

type Props = {
  userId: string
  userName: string
  userEmail: string
  onClose: () => void
}

const STATUS_STYLES: Record<string, string> = {
  completed:             'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  pending:               'bg-[#F5A623]/10 text-[#F5A623] border-[#F5A623]/20',
  processing:            'bg-blue-500/10 text-blue-400 border-blue-500/20',
  awaiting_confirmation: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  cancelled:             'bg-[#ef4444]/10 text-[#ef4444] border-[#ef4444]/20',
}

function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_STYLES[status] ?? 'bg-muted text-muted-foreground border-border'
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium leading-none ${cls}`}>
      {status.replace('_', ' ')}
    </span>
  )
}

function TypeBadge({ type }: { type: string }) {
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium leading-none uppercase ${
      type === 'buy'
        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
        : 'bg-[#ef4444]/10 text-[#ef4444] border-[#ef4444]/20'
    }`}>
      {type}
    </span>
  )
}

function CopyBtn({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500) }}
      className="text-muted-foreground/60 hover:text-muted-foreground transition-colors shrink-0"
      title="Copy"
    >
      {copied
        ? <svg className="w-3 h-3 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
        : <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="9" y="9" width="13" height="13" rx="2" /><path strokeLinecap="round" strokeLinejoin="round" d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" /></svg>
      }
    </button>
  )
}

export function UserTradeHistory({ userId, userName, userEmail, onClose }: Props) {
  const [trades, setTrades] = useState<Trade[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [downloading, startDownload] = useTransition()
  const [csvError, setCsvError] = useState('')
  const [filter, setFilter] = useState<'all' | 'buy' | 'sell' | 'completed' | 'cancelled'>('all')

  // Load on mount
  if (trades === null && !loading) {
    setLoading(true)
    getUserTradesWithPayments(userId).then((data) => {
      setTrades(data)
      setLoading(false)
    }).catch(() => setLoading(false))
  }

  const filtered = (trades ?? []).filter(t => {
    if (filter === 'all') return true
    if (filter === 'buy' || filter === 'sell') return t.type === filter
    return t.status === filter
  })

  const handleDownload = () => {
    setCsvError('')
    startDownload(async () => {
      try {
        const result = await downloadUserTradesCsv(userId, userName, userEmail)
        const blob = new Blob([result.csv], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = result.filename
        a.click()
        URL.revokeObjectURL(url)
      } catch (e) {
        setCsvError(e instanceof Error ? e.message : 'Download failed.')
      }
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-sidebar border border-border rounded-xl w-full max-w-5xl max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-border">
          <div className="min-w-0">
            <h3 className="text-foreground font-semibold text-lg">Trade history</h3>
            <p className="text-muted-foreground text-sm mt-0.5 truncate">
              {userName} &middot; <span className="font-mono">{userEmail}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading || loading || !trades}
              className="flex items-center gap-2 px-4 py-2 bg-[#F5A623] text-[#080808] text-sm font-semibold rounded-md hover:bg-[#d9921e] transition-colors disabled:opacity-50"
            >
              {downloading ? (
                <span className="w-4 h-4 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>
              )}
              Download CSV
            </button>
            <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors p-1">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        </div>

        {/* Filters + stats */}
        <div className="px-6 py-3 border-b border-border flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-1.5">
            {(['all', 'buy', 'sell', 'completed', 'cancelled'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 text-xs rounded-md transition-all capitalize ${
                  filter === f
                    ? 'bg-[#F5A623]/10 text-[#F5A623] border border-[#F5A623]/30'
                    : 'text-muted-foreground hover:text-foreground border border-transparent'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          {trades && (
            <p className="text-muted-foreground text-xs shrink-0">
              {filtered.length} of {trades.length} trades
            </p>
          )}
        </div>

        {csvError && (
          <p className="px-6 py-2 text-[#ef4444] text-sm border-b border-border">{csvError}</p>
        )}

        {/* Table */}
        <div className="overflow-auto flex-1">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <span className="w-6 h-6 border-2 border-[#F5A623] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-2">
              <p className="text-muted-foreground text-sm">No trades found.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {['Order', 'Type', 'Asset', 'Amount', 'GHS', 'Rate', 'Bank / Mobile', 'Wallet Address', 'Status', 'Date'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-muted-foreground/70 text-xs uppercase tracking-wider font-medium whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr key={t.id} className="border-b border-border hover:bg-card transition-colors">
                    {/* Order number */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="text-muted-foreground font-mono text-xs">{t.orderNumber}</span>
                    </td>

                    {/* Type */}
                    <td className="px-4 py-3">
                      <TypeBadge type={t.type} />
                    </td>

                    {/* Asset */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="text-foreground font-medium">{t.assetSymbol}</span>
                      {t.network && <p className="text-muted-foreground text-xs">{t.network}</p>}
                    </td>

                    {/* Asset amount */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="text-foreground">{parseFloat(t.assetAmount).toLocaleString('en-GB', { maximumFractionDigits: 8 })}</span>
                    </td>

                    {/* GHS amount */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="text-foreground">GHS {parseFloat(t.fiatAmount).toLocaleString('en-GB', { minimumFractionDigits: 2 })}</span>
                    </td>

                    {/* Rate */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="text-muted-foreground text-xs">{parseFloat(t.rate).toLocaleString('en-GB')}</span>
                    </td>

                    {/* Bank / Mobile */}
                    <td className="px-4 py-3 min-w-[140px]">
                      {t.paymentAccountNumber ? (
                        <div>
                          <div className="flex items-center gap-1">
                            <span className="text-foreground text-xs font-mono">{t.paymentAccountNumber}</span>
                            <CopyBtn value={t.paymentAccountNumber} />
                          </div>
                          {t.paymentAccountName && (
                            <p className="text-muted-foreground text-xs truncate max-w-[140px]">{t.paymentAccountName}</p>
                          )}
                          {t.paymentProvider && (
                            <p className="text-muted-foreground/70 text-xs">{t.paymentProvider}</p>
                          )}
                          {t.paymentMethodType && (
                            <span className="text-[9px] px-1 py-0.5 rounded bg-secondary text-muted-foreground uppercase">{t.paymentMethodType}</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground/60 text-xs">—</span>
                      )}
                    </td>

                    {/* Wallet address */}
                    <td className="px-4 py-3 min-w-[140px]">
                      {t.walletAddress ? (
                        <div className="flex items-center gap-1">
                          <span className="text-muted-foreground text-xs font-mono truncate max-w-[120px]" title={t.walletAddress}>
                            {t.walletAddress.length > 12
                              ? `${t.walletAddress.slice(0, 6)}...${t.walletAddress.slice(-6)}`
                              : t.walletAddress}
                          </span>
                          <CopyBtn value={t.walletAddress} />
                        </div>
                      ) : (
                        <span className="text-muted-foreground/60 text-xs">—</span>
                      )}
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={t.status} />
                    </td>

                    {/* Date */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-muted-foreground text-xs">{formatDate(t.createdAt)}</p>
                      {t.completedAt && (
                        <p className="text-muted-foreground/60 text-xs">Done {formatDate(t.completedAt)}</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer summary */}
        {trades && trades.length > 0 && (
          <div className="px-6 py-3 border-t border-border flex items-center gap-6 flex-wrap">
            <div>
              <p className="text-muted-foreground/70 text-xs uppercase tracking-wider">Total trades</p>
              <p className="text-foreground font-semibold">{trades.length}</p>
            </div>
            <div>
              <p className="text-muted-foreground/70 text-xs uppercase tracking-wider">Completed</p>
              <p className="text-emerald-400 font-semibold">{trades.filter(t => t.status === 'completed').length}</p>
            </div>
            <div>
              <p className="text-muted-foreground/70 text-xs uppercase tracking-wider">Total GHS volume</p>
              <p className="text-foreground font-semibold">
                GHS {trades.filter(t => t.status === 'completed').reduce((s, t) => s + parseFloat(t.fiatAmount), 0).toLocaleString('en-GB', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
