'use client'

import { useState } from 'react'
import {
  upsertConversionConfig, deleteConversionConfig,
  updateConversionGlobals,
} from '@/app/actions/conversions'
import type { ConversionAssetConfig, ConversionGlobals } from '@/lib/db/schema'

const POPULAR_ASSETS = [
  { symbol: 'BTC', name: 'Bitcoin', id: 'bitcoin' },
  { symbol: 'ETH', name: 'Ethereum', id: 'ethereum' },
  { symbol: 'USDT', name: 'Tether (TRC-20)', id: 'tether' },
  { symbol: 'BNB', name: 'BNB', id: 'binancecoin' },
  { symbol: 'SOL', name: 'Solana', id: 'solana' },
  { symbol: 'TRX', name: 'TRON', id: 'tron' },
  { symbol: 'LTC', name: 'Litecoin', id: 'litecoin' },
  { symbol: 'DOGE', name: 'Dogecoin', id: 'dogecoin' },
]

// Networks per asset — USDT only shows its own supported networks
const ASSET_NETWORKS: Record<string, string[]> = {
  USDT: ['TRON (TRC-20)', 'Ethereum (ERC-20)', 'BNB Smart Chain (BEP-20)'],
  BTC:  ['Bitcoin'],
  ETH:  ['Ethereum (ERC-20)'],
  BNB:  ['BNB Smart Chain (BEP-20)'],
  SOL:  ['Solana'],
  TRX:  ['TRON (TRC-20)'],
  LTC:  ['Litecoin'],
  DOGE: ['Dogecoin'],
}
const ALL_NETWORKS = [
  'Bitcoin', 'Ethereum (ERC-20)', 'TRON (TRC-20)', 'BNB Smart Chain (BEP-20)',
  'Solana', 'Ripple (XRP)', 'Litecoin', 'Dogecoin',
]

const EMPTY_FORM = {
  fromAssetId: '', fromAssetSymbol: '', toAssetId: '', toAssetSymbol: '',
  fromUsdtRate: '', toUsdtRate: '',
  depositWalletAddress: '', depositWalletNetwork: '',
  estimatedMinutes: '30', isActive: true,
  spreadPercent: '1.5',
  useFixedRate: false,
}

type FormState = typeof EMPTY_FORM

export function ConversionConfigManager({
  configs,
  globals,
}: {
  configs: ConversionAssetConfig[]
  globals: ConversionGlobals
}) {
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<ConversionAssetConfig | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [error, setError] = useState('')

  // Global spread state
  const [globalSpread, setGlobalSpread] = useState(String(globals.defaultSpreadPercent))
  const [savingGlobal, setSavingGlobal] = useState(false)

  function openAdd() {
    setEditing(null)
    setForm({ ...EMPTY_FORM, spreadPercent: globalSpread })
    setError('')
    setShowForm(true)
  }

  function openEdit(c: ConversionAssetConfig) {
    setEditing(c)
    setForm({
      fromAssetId: c.fromAssetId, fromAssetSymbol: c.fromAssetSymbol,
      toAssetId: c.toAssetId, toAssetSymbol: c.toAssetSymbol,
      fromUsdtRate: c.fromUsdtRate, toUsdtRate: c.toUsdtRate,
      depositWalletAddress: c.depositWalletAddress, depositWalletNetwork: c.depositWalletNetwork,
      estimatedMinutes: c.estimatedMinutes, isActive: c.isActive,
      spreadPercent: String(c.spreadPercent),
      useFixedRate: c.useFixedRate,
    })
    setError('')
    setShowForm(true)
  }

  function setFromAsset(symbol: string) {
    const asset = POPULAR_ASSETS.find(a => a.symbol === symbol)
    // Clear network — available options change per asset (USDT only shows its supported networks)
    setForm(f => ({ ...f, fromAssetSymbol: symbol, fromAssetId: asset?.id ?? symbol.toLowerCase(), depositWalletNetwork: '' }))
  }

  function setToAsset(symbol: string) {
    const asset = POPULAR_ASSETS.find(a => a.symbol === symbol)
    setForm(f => ({ ...f, toAssetSymbol: symbol, toAssetId: asset?.id ?? symbol.toLowerCase() }))
  }

  async function handleSave() {
    if (!form.fromAssetSymbol || !form.toAssetSymbol) return setError('Select both assets.')
    if (!form.depositWalletAddress) return setError('Deposit wallet address is required.')
    if (!form.depositWalletNetwork) return setError('Select deposit wallet network.')
    if (form.useFixedRate && (!form.fromUsdtRate || !form.toUsdtRate))
      return setError('USDT rates are required when using fixed rate mode.')
    const spread = Number(form.spreadPercent)
    if (isNaN(spread) || spread < 0 || spread > 100) return setError('Spread must be between 0 and 100.')
    setSaving(true); setError('')
    try {
      await upsertConversionConfig({
        id: editing?.id,
        ...form,
        fromUsdtRate: form.fromUsdtRate || '0',
        toUsdtRate: form.toUsdtRate || '0',
      })
      setShowForm(false)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save.')
    } finally { setSaving(false) }
  }

  async function handleDelete(id: string) {
    setDeleting(id)
    try { await deleteConversionConfig(id) }
    catch { /* ignore */ }
    finally { setDeleting(null) }
  }

  async function handleSaveGlobal() {
    const val = Number(globalSpread)
    if (isNaN(val) || val < 0 || val > 100) return
    setSavingGlobal(true)
    try { await updateConversionGlobals(globalSpread) }
    catch { /* ignore */ }
    finally { setSavingGlobal(false) }
  }

  // Cross-rate preview (live or fixed)
  const fromRate = Number(form.fromUsdtRate)
  const toRate = Number(form.toUsdtRate)
  const previewRate = form.useFixedRate && fromRate > 0 && toRate > 0
    ? (fromRate / toRate).toFixed(8)
    : null

  // Filter networks based on the from asset — USDT only shows its own networks
  const availableNetworks = form.fromAssetSymbol
    ? (ASSET_NETWORKS[form.fromAssetSymbol.toUpperCase()] ?? ALL_NETWORKS)
    : ALL_NETWORKS

  return (
    <div className="space-y-6">

      {/* ── Global spread ──────────────────────────────────────────────── */}
      <div className="border border-border rounded-lg p-4 bg-card space-y-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Global Default Spread</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Applied to all <span className="font-medium text-foreground">Custom Convert</span> requests and used as the default for new Quick Convert pairs. The spread is baked into the quoted rate — no separate fee is shown.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative w-36">
            <input
              type="number" step="0.1" min="0" max="100"
              value={globalSpread}
              onChange={e => setGlobalSpread(e.target.value)}
              className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm text-foreground pr-8 focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
          </div>
          <button
            onClick={handleSaveGlobal}
            disabled={savingGlobal}
            className="px-3 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-md hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {savingGlobal ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* ── Quick Convert pairs ────────────────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-foreground">Quick Convert Pairs</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Pre-configured pairs users see in the Quick Convert tab. Each pair can have its own spread and optionally use fixed USDT rates instead of live Binance pricing.
            </p>
          </div>
          <button
            onClick={openAdd}
            className="px-3 py-1.5 bg-primary text-primary-foreground text-xs font-semibold rounded-md hover:bg-primary/90 transition-colors shrink-0 ml-4"
          >
            + Add Pair
          </button>
        </div>

        {/* Form */}
        {showForm && (
          <div className="border border-border rounded-lg p-5 bg-card space-y-4">
            <h3 className="text-sm font-semibold text-foreground">
              {editing ? 'Edit Conversion Pair' : 'New Conversion Pair'}
            </h3>

            <div className="grid grid-cols-2 gap-4">
              {/* From / To assets */}
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">From Asset (user sends)</label>
                <select value={form.fromAssetSymbol} onChange={e => setFromAsset(e.target.value)} className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm text-foreground">
                  <option value="">Select asset...</option>
                  {POPULAR_ASSETS.map(a => <option key={a.symbol} value={a.symbol}>{a.symbol} — {a.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">To Asset (user receives)</label>
                <select value={form.toAssetSymbol} onChange={e => setToAsset(e.target.value)} className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm text-foreground">
                  <option value="">Select asset...</option>
                  {POPULAR_ASSETS.map(a => <option key={a.symbol} value={a.symbol}>{a.symbol} — {a.name}</option>)}
                </select>
              </div>
            </div>

            {/* Spread */}
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Spread % for this pair</label>
              <div className="relative w-40">
                <input
                  type="number" step="0.1" min="0" max="100"
                  value={form.spreadPercent}
                  onChange={e => setForm(f => ({ ...f, spreadPercent: e.target.value }))}
                  className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm text-foreground pr-8 focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
              </div>
              <p className="text-xs text-muted-foreground">Baked into the rate shown to users — no separate fee.</p>
            </div>

            {/* Fixed rate toggle */}
            <div className="flex items-start gap-3 p-3 bg-secondary/50 border border-border rounded-md">
              <input
                id="useFixedRate"
                type="checkbox"
                checked={form.useFixedRate}
                onChange={e => setForm(f => ({ ...f, useFixedRate: e.target.checked }))}
                className="accent-primary mt-0.5"
              />
              <div>
                <label htmlFor="useFixedRate" className="text-sm text-foreground font-medium cursor-pointer">Use fixed USDT rates</label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  By default, rates are derived live from your internal USDT/GHS base rate (Assets &amp; Rates tab) anchored to market prices. Enable this to manually lock USDT prices for this pair — useful for managing volatility exposure on specific pairs.
                </p>
              </div>
            </div>

            {/* USDT rates — only relevant when fixed rate is on */}
            {form.useFixedRate && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground">1 {form.fromAssetSymbol || 'From'} = ? USDT</label>
                  <input
                    type="number" step="any" min="0"
                    value={form.fromUsdtRate}
                    onChange={e => setForm(f => ({ ...f, fromUsdtRate: e.target.value }))}
                    placeholder="e.g. 97000"
                    className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground">1 {form.toAssetSymbol || 'To'} = ? USDT</label>
                  <input
                    type="number" step="any" min="0"
                    value={form.toUsdtRate}
                    onChange={e => setForm(f => ({ ...f, toUsdtRate: e.target.value }))}
                    placeholder="e.g. 1"
                    className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
                  />
                </div>
                {previewRate && form.fromAssetSymbol && form.toAssetSymbol && (
                  <div className="col-span-2 text-xs text-primary bg-primary/10 border border-primary/20 px-3 py-2 rounded-md">
                    Fixed rate preview: 1 {form.fromAssetSymbol} = {previewRate} {form.toAssetSymbol} (before spread)
                  </div>
                )}
              </div>
            )}

            {/* Deposit wallet */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5 col-span-2">
                <label className="text-xs text-muted-foreground">
                  Deposit Wallet Address — users send <span className="text-foreground font-medium">{form.fromAssetSymbol || 'from asset'}</span> here
                </label>
                <input
                  value={form.depositWalletAddress}
                  onChange={e => setForm(f => ({ ...f, depositWalletAddress: e.target.value }))}
                  placeholder="Wallet address..."
                  className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm font-mono text-foreground placeholder:text-muted-foreground"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">
                  Deposit Network{form.fromAssetSymbol === 'USDT' && <span className="text-amber-500 ml-1">(USDT networks only)</span>}
                </label>
                <select
                  value={form.depositWalletNetwork}
                  onChange={e => setForm(f => ({ ...f, depositWalletNetwork: e.target.value }))}
                  className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Select network...</option>
                  {availableNetworks.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Est. Processing Time (mins)</label>
                <input type="number" min="1" value={form.estimatedMinutes} onChange={e => setForm(f => ({ ...f, estimatedMinutes: e.target.value }))} className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm text-foreground" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input id="isActive" type="checkbox" checked={form.isActive} onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))} className="accent-primary" />
              <label htmlFor="isActive" className="text-sm text-foreground">Active (visible to users)</label>
            </div>

            {error && <p className="text-xs text-destructive">{error}</p>}

            <div className="flex gap-2 justify-end pt-2">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-muted-foreground border border-border rounded-md hover:bg-secondary transition-colors">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 disabled:opacity-50 transition-colors">
                {saving ? 'Saving...' : 'Save Pair'}
              </button>
            </div>
          </div>
        )}

        {/* Pairs list */}
        {configs.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground text-sm border border-dashed border-border rounded-lg">
            No conversion pairs configured yet. Add one above.
          </div>
        ) : (
          <div className="space-y-2">
            {configs.map(c => (
              <div key={c.id} className="flex items-center justify-between p-4 border border-border rounded-lg bg-card">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{c.fromAssetSymbol}</span>
                    <span className="text-muted-foreground text-xs">→</span>
                    <span className="text-sm font-semibold text-foreground">{c.toAssetSymbol}</span>
                  </div>
                  <span className="text-xs text-muted-foreground bg-secondary border border-border px-2 py-0.5 rounded-full">
                    {Number(c.spreadPercent)}% spread
                  </span>
                  {c.useFixedRate && (
                    <span className="text-xs text-amber-500 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">Fixed rate</span>
                  )}
                  <span className="text-xs text-muted-foreground">~{c.estimatedMinutes}m</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${
                    c.isActive ? 'text-green-600 bg-green-500/10 border-green-500/20' : 'text-muted-foreground bg-secondary border-border'
                  }`}>
                    {c.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => openEdit(c)} className="text-xs px-3 py-1.5 border border-border rounded-md text-foreground hover:bg-secondary transition-colors">Edit</button>
                  <button onClick={() => handleDelete(c.id)} disabled={deleting === c.id} className="text-xs px-3 py-1.5 border border-destructive/30 rounded-md text-destructive hover:bg-destructive/10 disabled:opacity-50 transition-colors">
                    {deleting === c.id ? '...' : 'Delete'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
