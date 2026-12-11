'use client'

import { useState } from 'react'
import { upsertAdminDepositWallet, toggleDepositWalletStatus, deleteAdminDepositWallet } from '@/app/actions/admin-wallets'

type WalletRow = {
  id: string
  assetId: string
  address: string
  network: string
  label: string | null
  isActive: boolean
  assetSymbol: string
  assetName: string
  assetNetwork: string | null
}

type AssetRow = { id: string; symbol: string; name: string; network: string | null }

export function DepositWalletsManager({ wallets, assets }: { wallets: WalletRow[]; assets: AssetRow[] }) {
  const [showForm, setShowForm] = useState(false)
  const [editingWallet, setEditingWallet] = useState<WalletRow | null>(null)
  const [form, setForm] = useState({ assetId: '', address: '', network: '', label: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const openForm = (wallet?: WalletRow) => {
    if (wallet) {
      setEditingWallet(wallet)
      setForm({ assetId: wallet.assetId, address: wallet.address, network: wallet.network, label: wallet.label ?? '' })
    } else {
      setEditingWallet(null)
      setForm({ assetId: '', address: '', network: '', label: '' })
    }
    setShowForm(true)
    setError('')
  }

  const handleAssetChange = (assetId: string) => {
    const asset = assets.find(a => a.id === assetId)
    setForm(f => ({ ...f, assetId, network: asset?.network ?? '' }))
  }

  const handleSave = async () => {
    if (!form.assetId || !form.address.trim()) return setError('Asset and address are required')
    setLoading(true)
    setError('')
    try {
      await upsertAdminDepositWallet({ assetId: form.assetId, address: form.address.trim(), network: form.network, label: form.label.trim() || undefined })
      setShowForm(false)
    } catch {
      setError('Failed to save wallet.')
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = (address: string, id: string) => {
    navigator.clipboard.writeText(address)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const inputClass = 'w-full bg-card border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors'

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-foreground font-semibold text-lg">Deposit Wallets</h2>
          <p className="text-muted-foreground text-sm mt-0.5">One receiving wallet per asset — shown to users on sell orders</p>
        </div>
        <button onClick={() => openForm()} className="flex items-center gap-2 px-4 py-2 bg-[#F5A623] text-[#080808] font-semibold text-sm rounded-md hover:bg-[#d9921e] transition-colors">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
          Add wallet
        </button>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShowForm(false)} />
          <div className="relative w-full max-w-md bg-card border border-border rounded-xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-foreground font-semibold">{editingWallet ? 'Edit wallet' : 'Add deposit wallet'}</h3>
              <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground transition-colors">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div>
              <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-wider">Asset</label>
              <select className={inputClass + ' appearance-none'} value={form.assetId} onChange={e => handleAssetChange(e.target.value)} disabled={!!editingWallet}>
                <option value="" disabled>Select asset...</option>
                {assets.map(a => <option key={a.id} value={a.id}>{a.symbol} — {a.name} {a.network ? `(${a.network})` : ''}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-wider">Network</label>
              <input type="text" placeholder="e.g. TRC-20, ERC-20, Bitcoin" className={inputClass} value={form.network} onChange={e => setForm(f => ({ ...f, network: e.target.value }))} />
            </div>

            <div>
              <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-wider">Wallet address</label>
              <input type="text" placeholder="Receiving address" className={inputClass} value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
            </div>

            <div>
              <label className="block text-xs text-muted-foreground mb-2 uppercase tracking-wider">Label <span className="text-muted-foreground normal-case">(optional)</span></label>
              <input type="text" placeholder="e.g. USDT TRC-20 hot wallet" className={inputClass} value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))} />
            </div>

            {error && <p className="text-red-500 text-sm">{error}</p>}

            <div className="flex gap-3 pt-1">
              <button onClick={() => setShowForm(false)} className="flex-1 py-2.5 border border-border text-muted-foreground rounded-md text-sm hover:border-border hover:text-foreground transition-colors">Cancel</button>
              <button onClick={handleSave} disabled={loading} className="flex-1 py-2.5 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors disabled:opacity-50">
                {loading ? 'Saving...' : 'Save wallet'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Wallet list */}
      {wallets.length === 0 ? (
        <div className="border border-dashed border-border rounded-lg p-10 text-center">
          <p className="text-muted-foreground text-sm">No deposit wallets set up yet.</p>
          <p className="text-muted-foreground/70 text-xs mt-1">Add a wallet for each asset users can sell.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {wallets.map(w => (
            <div key={w.id} className={`bg-sidebar border rounded-lg p-4 flex items-center justify-between gap-4 ${w.isActive ? 'border-border' : 'border-border opacity-50'}`}>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-foreground font-bold text-sm">{w.assetSymbol}</span>
                  <span className="text-[10px] bg-secondary text-muted-foreground px-2 py-0.5 rounded-full">{w.network}</span>
                  {!w.isActive && <span className="text-[10px] bg-red-500/10 text-red-400 px-2 py-0.5 rounded-full">Inactive</span>}
                  {w.label && <span className="text-muted-foreground text-xs">{w.label}</span>}
                </div>
                <p className="text-muted-foreground text-xs font-mono truncate">{w.address}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button onClick={() => handleCopy(w.address, w.id)} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors" title="Copy address">
                  {copiedId === w.id
                    ? <svg className="w-4 h-4 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                    : <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" /></svg>
                  }
                </button>
                <button onClick={() => openForm(w)} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125" /></svg>
                </button>
                <button onClick={() => toggleDepositWalletStatus(w.id, !w.isActive)} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors" title={w.isActive ? 'Deactivate' : 'Activate'}>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d={w.isActive ? 'M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88' : 'M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z M15 12a3 3 0 11-6 0 3 3 0 016 0z'} /></svg>
                </button>
                <button onClick={() => deleteAdminDepositWallet(w.id)} className="p-1.5 text-muted-foreground hover:text-red-500 transition-colors" title="Delete">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
