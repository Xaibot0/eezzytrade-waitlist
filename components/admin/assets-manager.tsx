'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createAsset, toggleAsset, updateNetworkFee, upsertRate, bustPriceCache } from '@/app/actions/admin'
import type { Asset } from '@/lib/db/schema'

type CmcResult = { symbol: string; name: string; slug: string }

type AssetWithRate = Asset & {
  rateId: string | null
  buyRate: string | null
  sellRate: string | null
  // live fields injected by AssetsPage from /api/rates/refresh
  priceUsdt?: number | null
  buyRateGhs?: number | null
  sellRateGhs?: number | null
}

type LiveRateEntry = {
  id: string
  symbol: string
  priceUsdt: number | null
  buyRateGhs: number | null
  sellRateGhs: number | null
}

type EditingState = { assetId: string; field: 'fee' | 'rate' }

export function AssetsManager({ assets, readOnly = false }: { assets: AssetWithRate[]; readOnly?: boolean }) {
  const router = useRouter()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ symbol: '', name: '', network: '', icon: '', networkFee: '' })
  const [saving, setSaving] = useState(false)
  const [toggling, setToggling] = useState<string | null>(null)
  const [error, setError] = useState('')

  // Unified inline editing
  const [editing, setEditing] = useState<EditingState | null>(null)
  const [feeValue, setFeeValue] = useState('')
  const [rateForm, setRateForm] = useState({ buyRate: '', sellRate: '' })
  const [editSaving, setEditSaving] = useState(false)

  // Live Binance prices
  const [liveRates, setLiveRates] = useState<Record<string, LiveRateEntry>>({})
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  // CMC autocomplete
  const [cmcResults, setCmcResults] = useState<CmcResult[]>([])
  const [cmcLoading, setCmcLoading] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const inputClass = 'w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-3 py-2.5 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors'

  // Fetch live prices on mount and every 10 seconds
  const fetchLivePrices = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true)
    try {
      const res = await fetch('/api/rates/refresh', { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      const map: Record<string, LiveRateEntry> = {}
      for (const a of data.assets ?? []) {
        map[a.id] = a
      }
      setLiveRates(map)
      setLastRefreshed(new Date())
    } catch {
      // silent fail — stale data is better than broken UI
    } finally {
      if (!silent) setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    fetchLivePrices()
    const interval = setInterval(() => fetchLivePrices(true), 10_000)
    return () => clearInterval(interval)
  }, [fetchLivePrices])

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const searchCmc = useCallback(async (q: string) => {
    if (q.length < 2) { setCmcResults([]); setShowDropdown(false); return }
    setCmcLoading(true)
    try {
      const res = await fetch(`/api/cmc-search?q=${encodeURIComponent(q)}`)
      const json = await res.json()
      setCmcResults(json.data ?? [])
      setShowDropdown(true)
    } finally {
      setCmcLoading(false)
    }
  }, [])

  const handleNameChange = (value: string) => {
    setForm(f => ({ ...f, name: value }))
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => searchCmc(value), 300)
  }

  const handleCmcSelect = (coin: CmcResult) => {
    const networkMap: Record<string, string> = {
      BTC: 'Bitcoin', ETH: 'ERC-20', USDT: 'TRC-20', USDC: 'ERC-20', BNB: 'BEP-20',
      TRX: 'TRC-20', SOL: 'Solana', ADA: 'Cardano', DOGE: 'Dogecoin', XRP: 'XRP Ledger',
      LTC: 'Litecoin', MATIC: 'Polygon', DOT: 'Polkadot', AVAX: 'Avalanche C-Chain',
    }
    setForm(f => ({
      ...f,
      symbol: coin.symbol,
      name: coin.name,
      icon: coin.symbol,
      network: networkMap[coin.symbol.toUpperCase()] ?? f.network,
    }))
    setShowDropdown(false)
    setCmcResults([])
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.symbol || !form.name) return setError('Symbol and name are required')
    setSaving(true)
    setError('')
    try {
      await createAsset(form)
      setShowForm(false)
      setForm({ symbol: '', name: '', network: '', icon: '', networkFee: '' })
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create asset')
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (id: string, isActive: boolean) => {
    setToggling(id)
    try {
      await toggleAsset(id, !isActive)
      router.refresh()
    } finally {
      setToggling(null)
    }
  }

  const startEditFee = (asset: AssetWithRate) => {
    setEditing({ assetId: asset.id, field: 'fee' })
    setFeeValue(asset.networkFee ?? '0')
  }

  const startEditRate = (asset: AssetWithRate) => {
    // Only USDT base rate is manually editable
    if (asset.symbol.toUpperCase() !== 'USDT') return
    setEditing({ assetId: asset.id, field: 'rate' })
    setRateForm({ buyRate: asset.buyRate ?? '', sellRate: asset.sellRate ?? '' })
  }

  const cancelEdit = () => setEditing(null)

  const saveEdit = async () => {
    if (!editing) return
    setEditSaving(true)
    try {
      if (editing.field === 'fee') {
        await updateNetworkFee(editing.assetId, feeValue || '0')
      } else {
        if (!rateForm.buyRate || !rateForm.sellRate) { setEditSaving(false); return }
        await upsertRate(editing.assetId, rateForm.buyRate, rateForm.sellRate)
        // Bust Redis cache so Binance prices are re-derived with new base rate
        await bustPriceCache()
        // Re-fetch live prices immediately
        await fetchLivePrices()
      }
      setEditing(null)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setEditSaving(false)
    }
  }

  const isEditing = (assetId: string, field: 'fee' | 'rate') =>
    editing?.assetId === assetId && editing.field === field

  return (
    <div className="space-y-4">
      {/* Header actions */}
      {!readOnly && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#22c55e] animate-pulse" />
            <span className="text-muted-foreground text-xs">
              Live Binance prices &bull; refreshes every 10s
              {lastRefreshed && (
                <span className="ml-1.5 opacity-60">
                  last: {lastRefreshed.toLocaleTimeString()}
                </span>
              )}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => fetchLivePrices()}
              disabled={refreshing}
              className="text-xs font-medium border border-border text-muted-foreground px-3 py-2 rounded-md hover:text-foreground transition-colors disabled:opacity-50 flex items-center gap-1.5"
            >
              <svg className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              {refreshing ? 'Refreshing...' : 'Refresh prices'}
            </button>
            <button
              onClick={() => setShowForm(!showForm)}
              className="text-xs font-medium bg-[#F5A623] text-[#080808] px-4 py-2 rounded-md hover:bg-[#d9921e] transition-colors"
            >
              {showForm ? 'Cancel' : '+ Add asset'}
            </button>
          </div>
        </div>
      )}

      {/* USDT base rate notice */}
      {!readOnly && (
        <div className="bg-[#F5A623]/5 border border-[#F5A623]/20 rounded-lg px-4 py-3 flex items-start gap-3">
          <svg className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-[#F5A623] text-xs leading-relaxed">
            <span className="font-semibold">USDT/TRC-20 is the base rate.</span> All other token GHS rates are derived automatically from their live Binance price in USDT multiplied by your USDT buy/sell rate. Only the USDT rate can be edited manually.
          </p>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} className="bg-card border border-border rounded-lg p-5 space-y-4">
          <p className="text-foreground font-semibold text-sm">New Asset</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 relative" ref={dropdownRef}>
              <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Asset Name *</label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Start typing e.g. Bitcoin"
                  required
                  className={inputClass}
                  value={form.name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  onFocus={() => cmcResults.length > 0 && setShowDropdown(true)}
                  autoComplete="off"
                />
                {cmcLoading && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2">
                    <span className="w-4 h-4 border-2 border-[#F5A623] border-t-transparent rounded-full animate-spin block" />
                  </span>
                )}
              </div>
              {showDropdown && cmcResults.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-lg z-50 shadow-2xl overflow-hidden">
                  {cmcResults.map((coin) => (
                    <button
                      key={coin.slug}
                      type="button"
                      onMouseDown={() => handleCmcSelect(coin)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-secondary transition-colors text-left"
                    >
                      <div className="w-7 h-7 rounded-full bg-accent flex items-center justify-center text-[#F5A623] text-[9px] font-bold shrink-0">
                        {coin.symbol.slice(0, 3)}
                      </div>
                      <div>
                        <p className="text-foreground text-sm font-medium">{coin.name}</p>
                        <p className="text-muted-foreground text-xs">{coin.symbol}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Symbol *</label>
              <input type="text" placeholder="BTC" required className={inputClass} value={form.symbol}
                onChange={(e) => setForm(f => ({ ...f, symbol: e.target.value.toUpperCase() }))} />
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Network</label>
              <input type="text" placeholder="ERC-20" className={inputClass} value={form.network}
                onChange={(e) => setForm(f => ({ ...f, network: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Network Fee (USDT)</label>
              <input type="number" min="0" step="0.00000001" placeholder="0.00" className={inputClass} value={form.networkFee}
                onChange={(e) => setForm(f => ({ ...f, networkFee: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Icon (optional)</label>
              <input type="text" placeholder="Leave blank to auto-use symbol" className={inputClass} value={form.icon}
                onChange={(e) => setForm(f => ({ ...f, icon: e.target.value }))} />
            </div>
          </div>
          {error && <p className="text-[#ef4444] text-xs">{error}</p>}
          <button type="submit" disabled={saving}
            className="px-5 py-2.5 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors disabled:opacity-50">
            {saving ? 'Creating...' : 'Create asset'}
          </button>
        </form>
      )}

      {/* Table */}
      <div className="border border-border rounded-lg overflow-hidden">
        <div className="hidden md:grid grid-cols-6 px-5 py-3 bg-card border-b border-border">
          {['Asset', 'Market Price', 'Buy Rate (GHS)', 'Sell Rate (GHS)', 'Network Fee', 'Actions'].map(h => (
            <span key={h} className="text-muted-foreground text-xs uppercase tracking-wider">{h}</span>
          ))}
        </div>

        {assets.length === 0 && (
          <p className="text-muted-foreground text-sm text-center py-10">No assets yet. Add one above.</p>
        )}

        {assets.map((asset) => {
          const live = liveRates[asset.id]
          const isUsdt = asset.symbol.toUpperCase() === 'USDT'
          const displayBuy = live?.buyRateGhs ?? (asset.buyRate ? Number(asset.buyRate) : null)
          const displaySell = live?.sellRateGhs ?? (asset.sellRate ? Number(asset.sellRate) : null)
          const priceUsdt = live?.priceUsdt ?? null

          return (
            <div key={asset.id} className="border-b border-border last:border-0">
              {isEditing(asset.id, 'rate') ? (
                <div className="px-5 py-4 space-y-3 bg-sidebar">
                  <div className="flex items-center gap-3">
                    <AssetAvatar symbol={asset.symbol} />
                    <div>
                      <p className="text-foreground text-sm font-semibold">USDT — Set Base Rate</p>
                      <p className="text-muted-foreground text-xs">All other token rates derive from this</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 max-w-sm">
                    <div>
                      <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Buy rate (GHS per USDT)</label>
                      <input type="number" min="0" step="any" placeholder="e.g. 12.5" className={inputClass}
                        value={rateForm.buyRate} onChange={(e) => setRateForm(f => ({ ...f, buyRate: e.target.value }))} autoFocus />
                    </div>
                    <div>
                      <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Sell rate (GHS per USDT)</label>
                      <input type="number" min="0" step="any" placeholder="e.g. 12.0" className={inputClass}
                        value={rateForm.sellRate} onChange={(e) => setRateForm(f => ({ ...f, sellRate: e.target.value }))} />
                    </div>
                  </div>
                  <EditActions onSave={saveEdit} onCancel={cancelEdit} saving={editSaving} />
                </div>
              ) : isEditing(asset.id, 'fee') ? (
                <div className="px-5 py-4 space-y-3 bg-sidebar">
                  <div className="flex items-center gap-3">
                    <AssetAvatar symbol={asset.symbol} />
                    <p className="text-foreground text-sm font-semibold">{asset.symbol} — Network Fee (USDT)</p>
                  </div>
                  <div className="max-w-xs">
                    <input type="number" min="0" step="0.00000001" placeholder="0.00" className={inputClass}
                      value={feeValue} onChange={(e) => setFeeValue(e.target.value)} autoFocus />
                  </div>
                  <EditActions onSave={saveEdit} onCancel={cancelEdit} saving={editSaving} />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-4 hover:bg-sidebar transition-colors md:grid-cols-6 md:items-center md:gap-x-3 md:gap-y-0 md:px-5">
                  {/* Asset */}
                  <div className="col-span-2 flex items-center gap-2.5 min-w-0 md:col-span-1">
                    <AssetAvatar symbol={asset.symbol} />
                    <div className="min-w-0">
                      <p className="text-foreground text-sm font-medium">{asset.symbol}</p>
                      <p className="text-muted-foreground text-xs truncate">{asset.name}</p>
                    </div>
                  </div>

                  {/* Market price in USDT */}
                  <div className="min-w-0">
                    <MobileLabel>Market price</MobileLabel>
                    {isUsdt ? (
                      <span className="text-muted-foreground text-xs">Base rate</span>
                    ) : priceUsdt != null ? (
                      <div className="flex items-center gap-1">
                        <span className="text-foreground text-sm font-mono">
                          ${priceUsdt >= 1 ? priceUsdt.toLocaleString(undefined, { maximumFractionDigits: 2 }) : priceUsdt.toFixed(6)}
                        </span>
                        <VolatilityBadge />
                      </div>
                    ) : (
                      <span className="text-muted-foreground/50 text-xs">fetching…</span>
                    )}
                  </div>

                  {/* Buy rate GHS */}
                  <div className="min-w-0">
                  <MobileLabel>Buy rate</MobileLabel>
                  {isUsdt && !readOnly ? (
                    <button onClick={() => startEditRate(asset)}
                      className="group flex items-center gap-1.5 text-sm font-medium text-left">
                      <span className={displayBuy ? 'text-foreground' : 'text-muted-foreground/70'}>
                        {displayBuy ? `GHS ${displayBuy.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—'}
                      </span>
                      <PencilIcon className="w-3 h-3 text-[#F5A623] opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ) : (
                    <span className={`text-sm font-medium ${displayBuy ? 'text-foreground' : 'text-muted-foreground/70'}`}>
                      {displayBuy ? `GHS ${displayBuy.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—'}
                    </span>
                  )}
                  </div>

                  {/* Sell rate GHS */}
                  <div className="min-w-0">
                  <MobileLabel>Sell rate</MobileLabel>
                  {isUsdt && !readOnly ? (
                    <button onClick={() => startEditRate(asset)}
                      className="group flex items-center gap-1.5 text-sm font-medium text-left">
                      <span className={displaySell ? 'text-[#22c55e]' : 'text-muted-foreground/70'}>
                        {displaySell ? `GHS ${displaySell.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—'}
                      </span>
                      <PencilIcon className="w-3 h-3 text-[#F5A623] opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ) : (
                    <span className={`text-sm font-medium ${displaySell ? 'text-[#22c55e]' : 'text-muted-foreground/70'}`}>
                      {displaySell ? `GHS ${displaySell.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—'}
                    </span>
                  )}
                  </div>

                  {/* Network fee */}
                  <div className="min-w-0">
                  <MobileLabel>Network fee</MobileLabel>
                  {readOnly ? (
                    <span className={`text-sm font-medium ${Number(asset.networkFee ?? 0) > 0 ? 'text-[#F5A623]' : 'text-muted-foreground/70'}`}>
                      {Number(asset.networkFee ?? 0) > 0
                        ? `${Number(asset.networkFee).toFixed(8).replace(/\.?0+$/, '')} USDT`
                        : '—'}
                    </span>
                  ) : (
                    <button onClick={() => startEditFee(asset)} className="group flex items-center gap-1.5 text-left">
                      <span className={`text-sm font-medium ${Number(asset.networkFee ?? 0) > 0 ? 'text-[#F5A623]' : 'text-muted-foreground/70'}`}>
                        {Number(asset.networkFee ?? 0) > 0
                          ? `${Number(asset.networkFee).toFixed(8).replace(/\.?0+$/, '')} USDT`
                          : '—'}
                      </span>
                      <PencilIcon className="w-3 h-3 text-[#F5A623] opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 self-end md:self-auto">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded border ${
                      asset.isActive
                        ? 'text-[#22c55e] bg-[#22c55e]/10 border-[#22c55e]/20'
                        : 'text-muted-foreground bg-secondary border-border'
                    }`}>
                      {asset.isActive ? 'Active' : 'Inactive'}
                    </span>
                    {!readOnly && (
                      <button
                        onClick={() => handleToggle(asset.id, asset.isActive)}
                        disabled={toggling === asset.id}
                        className="text-xs border border-border text-muted-foreground px-3 py-1.5 rounded-md hover:text-foreground transition-colors disabled:opacity-50"
                      >
                        {toggling === asset.id ? '...' : asset.isActive ? 'Disable' : 'Enable'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Shared sub-components ────────────────────────────────────────────────────

function MobileLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="block md:hidden text-muted-foreground text-[11px] uppercase tracking-wider mb-1">
      {children}
    </span>
  )
}

function AssetAvatar({ symbol }: { symbol: string }) {
  return (
    <div className="w-7 h-7 rounded-full bg-secondary border border-border flex items-center justify-center text-[#F5A623] text-[9px] font-bold shrink-0">
      {symbol.slice(0, 3)}
    </div>
  )
}

function VolatilityBadge() {
  return (
    <span className="relative group cursor-default">
      <svg className="w-3 h-3 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span className="absolute bottom-5 left-1/2 -translate-x-1/2 w-52 bg-card border border-border rounded-lg px-3 py-2 text-xs text-muted-foreground shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 text-center leading-relaxed">
        Live Binance price. This token is volatile — the rate on a placed order is locked at submission time.
      </span>
    </span>
  )
}

function EditActions({ onSave, onCancel, saving }: { onSave: () => void; onCancel: () => void; saving: boolean }) {
  return (
    <div className="flex gap-2">
      <button onClick={onSave} disabled={saving}
        className="px-4 py-2 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors disabled:opacity-50">
        {saving ? 'Saving...' : 'Save'}
      </button>
      <button onClick={onCancel}
        className="px-4 py-2 border border-border text-muted-foreground rounded-md text-sm hover:text-foreground transition-colors">
        Cancel
      </button>
    </div>
  )
}

function PencilIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
    </svg>
  )
}
