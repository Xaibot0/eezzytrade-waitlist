'use client'

import { useState, useMemo } from 'react'
import type { AdminActivityLog } from '@/lib/db/schema'

const PAGE_SIZE = 50

const ACTION_META: Record<string, { label: string; color: string; dot: string }> = {
  update_order_status:      { label: 'Order status',       color: 'text-blue-400',    dot: 'bg-blue-400' },
  claim_order:              { label: 'Order claimed',       color: 'text-violet-400',  dot: 'bg-violet-400' },
  release_order_claim:      { label: 'Claim released',      color: 'text-muted-foreground', dot: 'bg-[#888]' },
  reset_order_to_pending:   { label: 'Order reset',         color: 'text-amber-400',   dot: 'bg-amber-400' },
  set_order_wallet_address: { label: 'Wallet set',          color: 'text-violet-400',  dot: 'bg-violet-400' },
  upsert_rate:              { label: 'Rate updated',         color: 'text-[#F5A623]',   dot: 'bg-[#F5A623]' },
  create_asset:             { label: 'Asset created',        color: 'text-emerald-400', dot: 'bg-emerald-400' },
  update_network_fee:       { label: 'Network fee',          color: 'text-[#F5A623]',   dot: 'bg-[#F5A623]' },
  toggle_asset:             { label: 'Asset toggled',        color: 'text-amber-400',   dot: 'bg-amber-400' },
  create_payment_account:   { label: 'Account added',        color: 'text-emerald-400', dot: 'bg-emerald-400' },
  toggle_payment_account:   { label: 'Account toggled',      color: 'text-amber-400',   dot: 'bg-amber-400' },
  delete_payment_account:   { label: 'Account deleted',      color: 'text-[#ef4444]',   dot: 'bg-[#ef4444]' },
  ban_user:                 { label: 'User banned',           color: 'text-[#ef4444]',   dot: 'bg-[#ef4444]' },
  suspend_user:             { label: 'User suspended',        color: 'text-amber-400',   dot: 'bg-amber-400' },
  unban_user:               { label: 'Access restored',       color: 'text-emerald-400', dot: 'bg-emerald-400' },
  approve_kyc:              { label: 'KYC approved',          color: 'text-emerald-400', dot: 'bg-emerald-400' },
  reject_kyc:               { label: 'KYC rejected',          color: 'text-[#ef4444]',   dot: 'bg-[#ef4444]' },
}

const ROLE_COLORS: Record<string, string> = {
  admin:                 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  support:               'bg-violet-500/10 text-violet-400 border-violet-500/20',
  kyc_validator:         'bg-amber-500/10 text-amber-400 border-amber-500/20',
  reconciliation_admin:  'bg-teal-500/10 text-teal-400 border-teal-500/20',
  payments_admin:        'bg-orange-500/10 text-orange-400 border-orange-500/20',
  super_admin:           'bg-[#F5A623]/10 text-[#F5A623] border-[#F5A623]/20',
}

function formatRelative(date: Date) {
  const now = Date.now()
  const diff = now - new Date(date).getTime()
  const mins  = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days  = Math.floor(diff / 86400000)
  if (mins < 1)   return 'just now'
  if (mins < 60)  return `${mins}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7)   return `${days}d ago`
  return new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

const FILTER_OPTIONS = [
  { value: 'all',     label: 'All actions' },
  { value: 'order',   label: 'Orders' },
  { value: 'asset',   label: 'Assets & Rates' },
  { value: 'payment_account', label: 'Accounts' },
  { value: 'user',    label: 'Users' },
]

function downloadCsv(entries: AdminActivityLog[]) {
  const headers = ['Date', 'Actor', 'Email', 'Role', 'Action', 'Description', 'Entity']
  const rows = entries.map(e => [
    new Date(e.createdAt).toISOString(),
    e.actorName,
    e.actorEmail,
    e.actorRole,
    e.action,
    `"${e.description.replace(/"/g, '""')}"`,
    e.entity ?? '',
  ])
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `activity-log-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function AdminActivityLogView({ entries }: { entries: AdminActivityLog[] }) {
  const [open, setOpen]         = useState(false)
  const [filter, setFilter]     = useState('all')
  const [search, setSearch]     = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [page, setPage]         = useState(1)

  const filtered = useMemo(() => entries.filter(e => {
    if (filter !== 'all' && e.entity !== filter) return false
    if (search) {
      const q = search.toLowerCase()
      return (
        e.actorName.toLowerCase().includes(q) ||
        e.actorEmail.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.action.includes(q)
      )
    }
    return true
  }), [entries, filter, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  // Reset to page 1 when filter/search changes
  const handleFilter = (v: string) => { setFilter(v); setPage(1) }
  const handleSearch = (v: string) => { setSearch(v);  setPage(1) }

  return (
    <div className="space-y-4">
      {/* Collapse toggle + CSV */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setOpen(v => !v)}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <svg
            className={`w-4 h-4 transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
          {open ? 'Collapse log' : `Show log (${entries.length} entries)`}
        </button>
        {open && (
          <button
            type="button"
            onClick={() => downloadCsv(filtered)}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-border text-muted-foreground hover:text-foreground hover:border-[#F5A623]/40 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Download CSV
          </button>
        )}
      </div>

      {!open ? null : <>
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex gap-1.5 flex-wrap">
          {FILTER_OPTIONS.map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleFilter(opt.value)}
              className={`text-xs px-3 py-1.5 rounded-md border transition-colors ${
                filter === opt.value
                  ? 'bg-[#F5A623]/15 border-[#F5A623]/30 text-[#F5A623]'
                  : 'border-border text-muted-foreground hover:text-muted-foreground'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <input
          type="text"
          placeholder="Search by actor, action, description..."
          value={search}
          onChange={e => handleSearch(e.target.value)}
          className="flex-1 bg-sidebar border border-border text-foreground text-sm rounded-md px-3 py-1.5 placeholder:text-muted-foreground/60 focus:outline-none focus:border-[#F5A623]/50 transition-colors min-w-0"
        />
      </div>

      {/* Count */}
      <p className="text-muted-foreground/70 text-xs">
        {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
        {totalPages > 1 && ` — page ${page} of ${totalPages}`}
      </p>

      {/* Log list */}
      {filtered.length === 0 ? (
        <div className="bg-sidebar border border-dashed border-border rounded-xl p-10 text-center">
          <p className="text-muted-foreground/70 text-sm">No activity logged yet.</p>
          <p className="text-muted-foreground/60 text-xs mt-1">Actions by admin team members will appear here.</p>
        </div>
      ) : (
        <div className="bg-sidebar border border-border rounded-xl overflow-hidden divide-y divide-[#1a1a1a]">
          {paginated.map((entry) => {
            const meta = ACTION_META[entry.action] ?? { label: entry.action, color: 'text-muted-foreground', dot: 'bg-[#888]' }
            const roleClass = ROLE_COLORS[entry.actorRole] ?? 'bg-secondary text-muted-foreground border-border'
            const isExpanded = expanded === entry.id
            let parsedMeta: Record<string, unknown> | null = null
            try { if (entry.metadata) parsedMeta = JSON.parse(entry.metadata) } catch {}

            return (
              <div key={entry.id} className="px-4 py-3.5">
                <div className="flex items-start gap-3">
                  {/* Dot */}
                  <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${meta.dot}`} />

                  {/* Main content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-foreground text-sm leading-snug">{entry.description}</p>
                      <span className="text-muted-foreground/70 text-xs whitespace-nowrap shrink-0">
                        {formatRelative(entry.createdAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      {/* Actor */}
                      <span className="text-muted-foreground text-xs">{entry.actorName}</span>
                      <span className="text-muted-foreground/60 text-xs">·</span>
                      <span className="text-muted-foreground/70 text-xs font-mono">{entry.actorEmail}</span>
                      <span className="text-muted-foreground/60 text-xs">·</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium capitalize ${roleClass}`}>
                        {entry.actorRole.replace(/_/g, ' ')}
                      </span>
                      <span className="text-muted-foreground/60 text-xs">·</span>
                      <span className={`text-[10px] font-medium uppercase tracking-wide ${meta.color}`}>
                        {meta.label}
                      </span>
                    </div>

                    {/* Expand metadata */}
                    {parsedMeta && (
                      <button
                        type="button"
                        onClick={() => setExpanded(isExpanded ? null : entry.id)}
                        className="text-[10px] text-muted-foreground/60 hover:text-muted-foreground mt-1.5 transition-colors"
                      >
                        {isExpanded ? 'Hide details' : 'Show details'}
                      </button>
                    )}

                    {isExpanded && parsedMeta && (
                      <div className="mt-2 bg-card border border-border rounded-lg p-3 font-mono text-[11px] text-muted-foreground leading-relaxed">
                        {Object.entries(parsedMeta).map(([k, v]) => (
                          <div key={k} className="flex gap-2">
                            <span className="text-muted-foreground/70 shrink-0">{k}:</span>
                            <span className="text-muted-foreground break-all">{String(v ?? '—')}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Pagination controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="text-xs px-3 py-1.5 rounded-md border border-border text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Previous
          </button>

          <div className="flex items-center gap-1.5">
            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
              // Show first, last, current ±1, and ellipsis
              let pg: number | null
              if (totalPages <= 7) {
                pg = i + 1
              } else if (i === 0) {
                pg = 1
              } else if (i === 6) {
                pg = totalPages
              } else if (i === 1 && page > 4) {
                pg = null // left ellipsis
              } else if (i === 5 && page < totalPages - 3) {
                pg = null // right ellipsis
              } else {
                const start = Math.max(2, Math.min(page - 1, totalPages - 4))
                pg = start + (i - 2)
              }
              if (pg === null) return (
                <span key={i} className="text-muted-foreground/50 text-xs px-1">…</span>
              )
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setPage(pg!)}
                  className={`w-7 h-7 rounded text-xs font-medium transition-colors ${
                    page === pg
                      ? 'bg-[#F5A623] text-[#080808]'
                      : 'text-muted-foreground hover:text-foreground hover:bg-sidebar border border-transparent hover:border-border'
                  }`}
                >
                  {pg}
                </button>
              )
            })}
          </div>
          <button
            type="button"
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="text-xs px-3 py-1.5 rounded-md border border-border text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Next
          </button>
        </div>
      )}
      </>}
    </div>
  )
}
