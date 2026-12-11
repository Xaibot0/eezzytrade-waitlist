'use client'

import { useState, useTransition } from 'react'
import { upsertCompanyBalance, getBalanceHistory, downloadTradesCsv } from '@/app/actions/reconciliation'
import { formatDate } from '@/lib/utils'

type Balance = {
  id: string
  type: string
  assetId: string | null
  assetSymbol: string | null
  balanceAmount: string
  walletAddress: string | null
  mobileNumber: string | null
  topUpRef: string | null
  notes: string | null
  lastUpdatedBy: string
  lastUpdatedAt: Date
}

type HistoryEntry = {
  id: string
  previousAmount: string
  newAmount: string
  changedByName: string
  changeReason: string
  orderId: string | null
  notes: string | null
  createdAt: Date
}

type Stats = {
  byStatus: { completed: number; cancelled: number; pending: number; processing: number; awaiting_confirmation: number }
  ghsVolume: number
  assetVolume: Record<string, number>
  totalOrders: number
}

// ─── Balance Edit Modal ─────────────────────────────────────────────────────

type BalanceModalInit = Balance | {
  type: 'ghs_bank' | 'crypto_wallet' | 'mobile_money'
  assetId?: string; assetSymbol?: string
  balanceAmount?: string; walletAddress?: string | null
  mobileNumber?: string | null; topUpRef?: string | null; notes?: string | null
}

function BalanceEditModal({ balance, onClose }: { balance: BalanceModalInit; onClose: () => void }) {
  const existing = 'id' in balance
  const [amount, setAmount] = useState(existing ? balance.balanceAmount : '')
  const [walletAddress, setWalletAddress] = useState(balance.walletAddress ?? '')
  const [mobileNumber, setMobileNumber] = useState(balance.mobileNumber ?? '')
  const [topUpRef, setTopUpRef] = useState(balance.topUpRef ?? '')
  const [notes, setNotes] = useState(balance.notes ?? '')
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  const type = balance.type as 'ghs_bank' | 'crypto_wallet' | 'mobile_money'
  const isGhs = type === 'ghs_bank'
  const isMomo = type === 'mobile_money'
  const isCrypto = type === 'crypto_wallet'
  const assetLabel = 'assetSymbol' in balance ? balance.assetSymbol : ''

  const titles = { ghs_bank: 'GHS Bank Balance', mobile_money: 'Mobile Money Balance', crypto_wallet: `${assetLabel ?? ''} Wallet Balance` }
  const refLabels = { ghs_bank: 'Bank transaction ID', mobile_money: 'Mobile money reference', crypto_wallet: 'Transaction hash' }
  const refPlaceholders = { ghs_bank: 'e.g. TXN-20240720-001', mobile_money: 'e.g. ADB12345678', crypto_wallet: 'e.g. 0xabc123...' }

  const inputClass = 'w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground/70 focus:outline-none focus:border-[#F5A623] transition-colors'

  const handleSave = () => {
    const parsed = parseFloat(amount)
    if (isNaN(parsed) || parsed < 0) return setError('Please enter a valid positive amount.')
    if (!topUpRef.trim()) return setError(`${refLabels[type]} is required for every balance update.`)
    if (isMomo && !mobileNumber.trim()) return setError('Mobile money number is required.')
    setError('')
    startTransition(async () => {
      try {
        await upsertCompanyBalance({
          type,
          assetId: 'assetId' in balance ? balance.assetId ?? undefined : undefined,
          assetSymbol: 'assetSymbol' in balance ? balance.assetSymbol ?? undefined : undefined,
          newAmount: parsed.toString(),
          walletAddress: isGhs ? walletAddress.trim() || undefined : isCrypto ? walletAddress.trim() || undefined : undefined,
          mobileNumber: isMomo ? mobileNumber.trim() : undefined,
          topUpRef: topUpRef.trim(),
          notes: notes.trim() || undefined,
        })
        onClose()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to update balance')
      }
    })
  }

  const currentBalance = existing ? parseFloat(('balanceAmount' in balance ? balance.balanceAmount : '0') ?? '0') : null
  const newParsed = parseFloat(amount)
  const delta = currentBalance !== null && !isNaN(newParsed) ? newParsed - currentBalance : null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-card border border-border rounded-xl p-6 w-full max-w-md space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="text-foreground font-semibold">{existing ? 'Update' : 'Set'} {titles[type]}</h3>
          <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Current balance preview */}
        {existing && currentBalance !== null && (
          <div className="bg-sidebar border border-border rounded-lg px-4 py-3">
            <p className="text-muted-foreground text-xs uppercase tracking-wider mb-0.5">Current balance</p>
            <p className="text-foreground font-semibold text-lg">{isGhs || isMomo ? 'GHS' : assetLabel} {currentBalance.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 8 })}</p>
            {delta !== null && !isNaN(delta) && (
              <p className={`text-xs font-medium mt-0.5 ${delta >= 0 ? 'text-emerald-400' : 'text-[#ef4444]'}`}>
                {delta >= 0 ? '+' : ''}{delta.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 8 })} after update
              </p>
            )}
          </div>
        )}

        {/* New balance */}
        <div>
          <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-1.5">New balance {isGhs || isMomo ? '(GHS)' : `(${assetLabel})`}</label>
          <input type="number" min="0" step="any" placeholder="0.00" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>

        {/* Account / wallet / mobile number */}
        {isGhs && (
          <div>
            <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-1.5">Bank account number</label>
            <input type="text" placeholder="e.g. 0123456789" className={inputClass} value={walletAddress} onChange={(e) => setWalletAddress(e.target.value)} />
          </div>
        )}
        {isMomo && (
          <div>
            <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-1.5">Mobile money number <span className="text-[#ef4444]">*</span></label>
            <input type="tel" placeholder="e.g. 0241234567" className={inputClass} value={mobileNumber} onChange={(e) => setMobileNumber(e.target.value)} />
          </div>
        )}
        {isCrypto && (
          <div>
            <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-1.5">Wallet address</label>
            <input type="text" placeholder="e.g. 0xabc... or T..." className={inputClass} value={walletAddress} onChange={(e) => setWalletAddress(e.target.value)} />
          </div>
        )}

        {/* Transaction reference — required */}
        <div>
          <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-1.5">
            {refLabels[type]} <span className="text-[#ef4444]">*</span>
          </label>
          <input
            type="text"
            placeholder={refPlaceholders[type]}
            className={inputClass}
            value={topUpRef}
            onChange={(e) => setTopUpRef(e.target.value)}
          />
          <p className="text-muted-foreground text-xs mt-1">Required for every top-up — stored in the audit trail.</p>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-1.5">Notes (optional)</label>
          <input type="text" placeholder="e.g. Weekly top-up" className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        {error && <p className="text-[#ef4444] text-sm">{error}</p>}

        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-border text-muted-foreground rounded-md text-sm hover:text-foreground transition-colors">Cancel</button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isPending}
            className="flex-1 py-2.5 bg-[#F5A623] text-[#080808] rounded-md text-sm font-semibold hover:bg-[#d9921e] transition-colors disabled:opacity-50"
          >
            {isPending ? (
              <span className="flex items-center justify-center gap-1.5">
                <span className="w-3.5 h-3.5 border-2 border-[#080808] border-t-transparent rounded-full animate-spin" />
                Saving...
              </span>
            ) : 'Save balance'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── History Timeline ───────────────────────────────────────────────────────

function HistoryTimeline({ balanceId, type }: { balanceId: string; type: string }) {
  const [history, setHistory] = useState<HistoryEntry[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)

  const loadHistory = async () => {
    if (history) { setOpen(!open); return }
    setLoading(true)
    const data = await getBalanceHistory(balanceId)
    setHistory(data as HistoryEntry[])
    setLoading(false)
    setOpen(true)
  }

  const currency = type === 'ghs_bank' ? 'GHS' : ''

  return (
    <div>
      <button type="button" onClick={loadHistory} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-[#F5A623] transition-colors mt-2">
        <svg className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-90' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>
        {loading ? 'Loading...' : open ? 'Hide history' : 'View history'}
      </button>
      {open && history && (
        <div className="mt-3 space-y-2 border-l border-border pl-3">
          {history.length === 0 ? (
            <p className="text-muted-foreground text-xs">No history yet</p>
          ) : history.map((entry) => (
            <div key={entry.id} className="relative">
              <div className="absolute -left-[17px] top-1.5 w-2 h-2 rounded-full bg-accent border border-border" />
              <div className="bg-sidebar rounded-lg px-3 py-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-medium ${entry.changeReason === 'auto_order' ? 'text-amber-400' : 'text-[#F5A623]'}`}>
                    {entry.changeReason === 'auto_order' ? 'Auto (order)' : 'Manual update'}
                  </span>
                  <span className="text-muted-foreground text-xs">{formatDate(entry.createdAt)}</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground">{currency} {parseFloat(entry.previousAmount).toLocaleString()}</span>
                  <svg className="w-3 h-3 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" /></svg>
                  <span className={parseFloat(entry.newAmount) >= parseFloat(entry.previousAmount) ? 'text-emerald-400 font-medium' : 'text-[#ef4444] font-medium'}>
                    {currency} {parseFloat(entry.newAmount).toLocaleString()}
                  </span>
                </div>
                {entry.notes && <p className="text-muted-foreground text-xs">{entry.notes}</p>}
                <p className="text-muted-foreground/70 text-xs">{entry.changedByName}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Balance Card ──────────────────────────────────────────────────────────

const TYPE_LABELS: Record<string, string> = {
  ghs_bank: 'GHS Bank Account',
  mobile_money: 'Mobile Money',
  crypto_wallet: 'Crypto Wallet',
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500) }}
      title="Copy"
      className="text-muted-foreground/60 hover:text-muted-foreground transition-colors shrink-0"
    >
      {copied
        ? <svg className="w-3.5 h-3.5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
        : <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" /></svg>
      }
    </button>
  )
}

function BalanceCard({ balance, onEdit }: { balance: Balance; onEdit?: (b: Balance) => void }) {
  const isGhs = balance.type === 'ghs_bank'
  const isMomo = balance.type === 'mobile_money'
  const isCrypto = balance.type === 'crypto_wallet'
  const currencyLabel = isCrypto ? balance.assetSymbol : 'GHS'

  const displayAmount = isCrypto
    ? `${parseFloat(balance.balanceAmount).toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 8 })} ${balance.assetSymbol}`
    : `GHS ${parseFloat(balance.balanceAmount).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  const typeLabel = TYPE_LABELS[balance.type] ?? balance.type

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-muted-foreground text-xs uppercase tracking-wider">
            {isCrypto ? `${balance.assetSymbol} Wallet` : typeLabel}
          </p>
          <p className="text-foreground text-2xl font-bold mt-1">{displayAmount}</p>

          {/* Bank account number */}
          {(isGhs || isCrypto) && balance.walletAddress && (
            <div className="flex items-center gap-1.5 mt-1.5">
              <p className="text-muted-foreground text-xs font-mono truncate">{balance.walletAddress}</p>
              <CopyButton value={balance.walletAddress} />
            </div>
          )}

          {/* Mobile money number */}
          {isMomo && balance.mobileNumber && (
            <div className="flex items-center gap-1.5 mt-1.5">
              <svg className="w-3.5 h-3.5 text-muted-foreground shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18h3" /></svg>
              <p className="text-muted-foreground text-xs font-mono">{balance.mobileNumber}</p>
              <CopyButton value={balance.mobileNumber} />
            </div>
          )}

          {/* Last top-up ref */}
          {balance.topUpRef && (
            <div className="flex items-center gap-1.5 mt-1.5">
              <svg className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" /></svg>
              <p className="text-muted-foreground/70 text-xs font-mono truncate">Ref: {balance.topUpRef}</p>
              <CopyButton value={balance.topUpRef} />
            </div>
          )}

          {balance.notes && <p className="text-muted-foreground text-xs mt-1">{balance.notes}</p>}
          <p className="text-muted-foreground/70 text-xs mt-1">Updated {formatDate(balance.lastUpdatedAt)}</p>
        </div>
        {onEdit && (
          <button
            type="button"
            onClick={() => onEdit(balance)}
            className="shrink-0 p-2 text-muted-foreground hover:text-[#F5A623] hover:bg-[#F5A623]/10 rounded-md transition-colors"
            title="Update balance"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>
          </button>
        )}
      </div>
      <HistoryTimeline balanceId={balance.id} type={balance.type} />
    </div>
  )
}

// ─── CSV Export Section ─────────────────────────────────────────────────────

function CsvExportSection() {
  const [isPending, startTransition] = useTransition()
  const [filters, setFilters] = useState({ status: 'all', type: 'all', from: '', to: '' })
  const [lastExport, setLastExport] = useState<{ rowCount: number; filename: string } | null>(null)
  const [exportError, setExportError] = useState('')

  const selectClass = 'bg-sidebar border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:border-[#22c55e]/50 w-full'

  function handleDownload() {
    setExportError('')
    startTransition(async () => {
      try {
        const result = await downloadTradesCsv({
          status: filters.status !== 'all' ? filters.status : undefined,
          type: filters.type !== 'all' ? filters.type : undefined,
          from: filters.from || undefined,
          to: filters.to || undefined,
        })
        const blob = new Blob([result.csv], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = result.filename
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
        setLastExport({ rowCount: result.rowCount, filename: result.filename })
      } catch (err) {
        setExportError(err instanceof Error ? err.message : 'Export failed')
      }
    })
  }

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#22c55e]/10 border border-[#22c55e]/20 flex items-center justify-center shrink-0">
          <svg className="w-4 h-4 text-[#22c55e]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
          </svg>
        </div>
        <div>
          <h3 className="text-foreground font-semibold text-sm">Export Trades to CSV</h3>
          <p className="text-muted-foreground text-xs">All downloads are logged and visible to super admins</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <label className="block text-muted-foreground text-[10px] uppercase tracking-wider mb-1">Status</label>
          <select className={selectClass} value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
            <option value="all">All statuses</option>
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="processing">Processing</option>
            <option value="awaiting_confirmation">Awaiting confirmation</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        <div>
          <label className="block text-muted-foreground text-[10px] uppercase tracking-wider mb-1">Type</label>
          <select className={selectClass} value={filters.type} onChange={e => setFilters(f => ({ ...f, type: e.target.value }))}>
            <option value="all">All types</option>
            <option value="buy">Buy</option>
            <option value="sell">Sell</option>
          </select>
        </div>
        <div>
          <label className="block text-muted-foreground text-[10px] uppercase tracking-wider mb-1">From</label>
          <input type="date" className={selectClass} value={filters.from} onChange={e => setFilters(f => ({ ...f, from: e.target.value }))} />
        </div>
        <div>
          <label className="block text-muted-foreground text-[10px] uppercase tracking-wider mb-1">To</label>
          <input type="date" className={selectClass} value={filters.to} onChange={e => setFilters(f => ({ ...f, to: e.target.value }))} />
        </div>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <button
          onClick={handleDownload}
          disabled={isPending}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#22c55e] text-[#080808] font-semibold text-sm rounded-lg hover:bg-[#16a34a] transition-all disabled:opacity-50"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
          </svg>
          {isPending ? 'Generating...' : 'Download CSV'}
        </button>
        {lastExport && !exportError && (
          <p className="text-[#22c55e] text-xs">
            Exported <span className="font-semibold">{lastExport.rowCount}</span> rows — <span className="font-mono">{lastExport.filename}</span>
          </p>
        )}
        {exportError && <p className="text-[#ef4444] text-xs">{exportError}</p>}
      </div>
    </div>
  )
}

// ─── Blockchair Explorer ────────────────────────────────────────────────────

const CHAINS = [
  { label: 'Bitcoin', slug: 'bitcoin' },
  { label: 'Ethereum', slug: 'ethereum' },
  { label: 'BNB Chain', slug: 'bnb' },
  { label: 'Tron', slug: 'tron' },
  { label: 'Litecoin', slug: 'litecoin' },
  { label: 'Dogecoin', slug: 'dogecoin' },
  { label: 'Solana', slug: 'solana' },
  { label: 'Cardano', slug: 'cardano' },
  { label: 'Ripple', slug: 'ripple' },
]

function BlockchairSection() {
  const [query, setQuery] = useState('')

  function open(slug?: string) {
    const q = query.trim()
    const base = 'https://blockchair.com'
    const url = q
      ? slug ? `${base}/${slug}/search?q=${encodeURIComponent(q)}` : `${base}/search?q=${encodeURIComponent(q)}`
      : slug ? `${base}/${slug}` : base
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="bg-card border border-border rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#3b82f6]/10 border border-[#3b82f6]/20 flex items-center justify-center shrink-0">
          <svg className="w-4 h-4 text-[#3b82f6]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
          </svg>
        </div>
        <div>
          <h3 className="text-foreground font-semibold text-sm">Blockchain Explorer</h3>
          <p className="text-muted-foreground text-xs">
            Powered by{' '}
            <a href="https://blockchair.com" target="_blank" rel="noopener noreferrer" className="text-[#3b82f6] hover:underline">
              Blockchair.com
            </a>{' '}
            — search transactions, addresses, and blocks across 40+ chains
          </p>
        </div>
      </div>

      {/* Search input */}
      <div className="flex gap-2">
        <input
          type="text"
          placeholder="Paste a transaction hash or wallet address..."
          className="flex-1 bg-sidebar border border-border rounded-lg px-3 py-2.5 text-foreground text-sm placeholder-[#444] focus:outline-none focus:border-[#3b82f6]/50 transition-colors"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') open() }}
        />
        <button
          onClick={() => open()}
          className="px-4 py-2.5 bg-[#3b82f6] text-foreground font-semibold text-sm rounded-lg hover:bg-[#2563eb] transition-all shrink-0"
        >
          Search
        </button>
      </div>

      {/* Chain quick-links */}
      <div>
        <p className="text-muted-foreground/70 text-[10px] uppercase tracking-wider mb-2">Jump to chain</p>
        <div className="flex flex-wrap gap-2">
          {CHAINS.map(chain => (
            <button
              key={chain.slug}
              onClick={() => open(chain.slug)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-sidebar border border-border rounded-lg text-muted-foreground text-xs hover:border-[#3b82f6]/40 hover:text-[#3b82f6] transition-all"
            >
              {chain.label}
              <svg className="w-2.5 h-2.5 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" /></svg>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── Main Dashboard ────────────────────────────────────────────────────────

export function ReconciliationDashboard({
  stats,
  balances: initialBalances,
  activeAssets,
  readOnly = false,
}: {
  stats: Stats
  balances: Balance[]
  activeAssets: { id: string; symbol: string }[]
  readOnly?: boolean
}) {
  const [editTarget, setEditTarget] = useState<Balance | { type: 'ghs_bank' | 'crypto_wallet' | 'mobile_money'; assetId?: string; assetSymbol?: string; mobileNumber?: string } | null>(null)

  const ghsBalance = initialBalances.find(b => b.type === 'ghs_bank')
  const momoBalances = initialBalances.filter(b => b.type === 'mobile_money')
  const cryptoBalances = initialBalances.filter(b => b.type === 'crypto_wallet')
  const assetsWithoutBalance = activeAssets.filter(a => !cryptoBalances.find(b => b.assetId === a.id))

  const statCards = [
    { label: 'Completed', value: stats.byStatus.completed, color: 'text-emerald-400', border: 'border-emerald-500/20', bg: 'bg-emerald-500/5' },
    { label: 'Cancelled', value: stats.byStatus.cancelled, color: 'text-[#ef4444]', border: 'border-red-500/20', bg: 'bg-red-500/5' },
    { label: 'Pending', value: stats.byStatus.pending, color: 'text-amber-400', border: 'border-amber-500/20', bg: 'bg-amber-500/5' },
    { label: 'Processing', value: stats.byStatus.processing + stats.byStatus.awaiting_confirmation, color: 'text-blue-400', border: 'border-blue-500/20', bg: 'bg-blue-500/5' },
    { label: 'Total orders', value: stats.totalOrders, color: 'text-foreground', border: 'border-border', bg: 'bg-sidebar' },
    { label: 'GHS volume (completed)', value: `GHS ${stats.ghsVolume.toLocaleString('en-GB', { minimumFractionDigits: 2 })}`, color: 'text-[#F5A623]', border: 'border-[#F5A623]/20', bg: 'bg-[#F5A623]/5' },
  ]

  return (
    <div className="space-y-8">

      {/* Stats */}
      <section>
        <h3 className="text-foreground font-semibold mb-4">Trade Statistics</h3>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {statCards.map(({ label, value, color, border, bg }) => (
            <div key={label} className={`rounded-xl border p-4 ${bg} ${border}`}>
              <p className="text-muted-foreground text-xs uppercase tracking-wider">{label}</p>
              <p className={`text-xl font-bold mt-1 ${color}`}>{value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* GHS Bank Balance */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-foreground font-semibold">GHS Bank Balance</h3>
          {!ghsBalance && !readOnly && (
            <button type="button" onClick={() => setEditTarget({ type: 'ghs_bank' })} className="text-xs text-[#F5A623] border border-[#F5A623]/30 px-3 py-1.5 rounded-md hover:bg-[#F5A623]/10 transition-colors">
              Set initial balance
            </button>
          )}
        </div>
        {ghsBalance ? (
          <BalanceCard balance={ghsBalance} onEdit={readOnly ? undefined : setEditTarget} />
        ) : (
          <div className="bg-sidebar border border-dashed border-border rounded-xl p-8 text-center">
            <p className="text-muted-foreground text-sm">No GHS bank balance set yet.</p>
          </div>
        )}
      </section>

      {/* Mobile Money Balances */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-foreground font-semibold">Mobile Money Balances</h3>
          {!readOnly && (
            <button
              type="button"
              onClick={() => setEditTarget({ type: 'mobile_money' })}
              className="text-xs text-[#F5A623] border border-[#F5A623]/30 px-3 py-1.5 rounded-md hover:bg-[#F5A623]/10 transition-colors"
            >
              + Add mobile money
            </button>
          )}
        </div>
        {momoBalances.length > 0 ? (
          <div className="space-y-4">
            {momoBalances.map((b) => (
              <BalanceCard key={b.id} balance={b} onEdit={readOnly ? undefined : setEditTarget} />
            ))}
          </div>
        ) : (
          <div className="bg-sidebar border border-dashed border-border rounded-xl p-8 text-center">
            <p className="text-muted-foreground text-sm">No mobile money balance set yet.</p>
          </div>
        )}
      </section>

      {/* Crypto Wallet Balances */}
      <section>
        <h3 className="text-foreground font-semibold mb-4">Crypto Wallet Balances</h3>
        <div className="space-y-4">
          {cryptoBalances.map((b) => (
            <BalanceCard key={b.id} balance={b} onEdit={readOnly ? undefined : setEditTarget} />
          ))}
          {assetsWithoutBalance.map((a) => (
            <div key={a.id} className="bg-sidebar border border-dashed border-border rounded-xl p-5 flex items-center justify-between">
              <div>
                <p className="text-muted-foreground text-xs uppercase tracking-wider">{a.symbol} Wallet</p>
                <p className="text-muted-foreground/70 text-sm mt-1">Not set</p>
              </div>
              {!readOnly && (
                <button type="button" onClick={() => setEditTarget({ type: 'crypto_wallet', assetId: a.id, assetSymbol: a.symbol })} className="text-xs text-[#F5A623] border border-[#F5A623]/30 px-3 py-1.5 rounded-md hover:bg-[#F5A623]/10 transition-colors">
                  Set balance
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* CSV Export */}
      <section>
        <h3 className="text-foreground font-semibold mb-4">Export Trades</h3>
        <CsvExportSection />
      </section>

      {/* Blockchair Explorer */}
      <section>
        <h3 className="text-foreground font-semibold mb-4">Blockchain Explorer</h3>
        <BlockchairSection />
      </section>

      {editTarget && (
        <BalanceEditModal
          balance={editTarget as Balance}
          onClose={() => setEditTarget(null)}
        />
      )}
    </div>
  )
}
