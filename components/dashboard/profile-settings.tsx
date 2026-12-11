'use client'

import { useState } from 'react'
import { addPaymentMethod, deletePaymentMethod } from '@/app/actions/orders'
import type { UserPaymentMethod } from '@/lib/db/schema'

interface Props {
  user: { id: string; name: string; email: string }
  paymentMethods: UserPaymentMethod[]
}

export function ProfileSettings({ user, paymentMethods: initial }: Props) {
  const [methods, setMethods] = useState(initial)
  const [showForm, setShowForm] = useState(false)
  const [saving, setAdding] = useState(false)
  const MOMO_PROVIDERS = ['MTN Mobile Money', 'Telecel Cash', 'AirtelTigo Money']
  const BANK_PROVIDERS = [
    'Absa Bank Ghana', 'Access Bank Ghana', 'Agricultural Development Bank (ADB)',
    'CalBank', 'Consolidated Bank Ghana (CBG)', 'Ecobank Ghana',
    'Fidelity Bank Ghana', 'First Atlantic Bank', 'First Bank Nigeria (Ghana)',
    'GCB Bank', 'GT Bank Ghana', 'National Investment Bank (NIB)',
    'Prudential Bank', 'Republic Bank Ghana', 'Societe Generale Ghana',
    'Stanbic Bank Ghana', 'Standard Chartered Ghana', 'UBA Ghana',
    'Universal Merchant Bank (UMB)', 'Zenith Bank Ghana',
  ]

  const [form, setForm] = useState({ type: 'momo' as 'bank' | 'momo', accountName: '', accountNumber: '', provider: '', isDefault: false })
  const [error, setError] = useState('')

  const inputClass = 'w-full bg-card border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors'

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.accountName || !form.accountNumber) return setError('Fill in all required fields')
    if (form.type === 'momo') {
      const digits = form.accountNumber.replace(/\D/g, '')
      if (digits.length !== 10) return setError('Mobile Money number must be exactly 10 digits')
    }
    setAdding(true)
    setError('')
    try {
      await addPaymentMethod(form)
      setShowForm(false)
      setForm({ type: 'momo', accountName: '', accountNumber: '', provider: '', isDefault: false })
      // optimistic reload
      window.location.reload()
    } catch {
      setError('Failed to add payment method')
    } finally {
      setAdding(false)
    }
  }

  const handleDelete = async (id: string) => {
    await deletePaymentMethod(id)
    setMethods(prev => prev.filter(m => m.id !== id))
  }

  return (
    <div className="space-y-8">
      {/* Account info */}
      <div className="bg-card border border-border rounded-lg p-6">
        <p className="text-muted-foreground text-xs uppercase tracking-wider mb-4">Account Information</p>
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-[#F5A623]/10 border border-[#F5A623]/20 flex items-center justify-center text-[#F5A623] text-xl font-bold">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-foreground font-semibold">{user.name}</p>
              <p className="text-muted-foreground text-sm">{user.email}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Payment methods */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <p className="text-foreground font-semibold text-sm">Payment Methods</p>
            <p className="text-muted-foreground text-xs mt-0.5">Used for selling crypto (payout accounts)</p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="text-xs text-[#F5A623] border border-[#F5A623]/30 px-3 py-1.5 rounded-md hover:bg-[#F5A623]/5 transition-colors"
          >
            {showForm ? 'Cancel' : '+ Add method'}
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleAdd} className="space-y-3 mb-5 pb-5 border-b border-border">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Type</label>
                <select
                  className={inputClass + ' appearance-none'}
                  value={form.type}
                  onChange={(e) => setForm(f => ({ ...f, type: e.target.value as 'bank' | 'momo', provider: '' }))}
                >
                  <option value="momo">Mobile Money</option>
                  <option value="bank">Bank Account</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Provider</label>
                <select
                  required
                  className={inputClass + ' appearance-none'}
                  value={form.provider}
                  onChange={(e) => setForm(f => ({ ...f, provider: e.target.value }))}
                >
                  <option value="" disabled>Select {form.type === 'momo' ? 'network' : 'bank'}...</option>
                  {(form.type === 'momo' ? MOMO_PROVIDERS : BANK_PROVIDERS).map(p => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Account Name</label>
              <input type="text" placeholder="Full name on account" required className={inputClass}
                value={form.accountName} onChange={(e) => setForm(f => ({ ...f, accountName: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">
                {form.type === 'momo' ? 'Phone Number' : 'Account Number'}
              </label>
              <input
                type={form.type === 'momo' ? 'tel' : 'text'}
                placeholder={form.type === 'momo' ? '10-digit MoMo number' : 'Account number'}
                required
                maxLength={form.type === 'momo' ? 10 : undefined}
                className={inputClass}
                value={form.accountNumber}
                onChange={(e) => {
                  const val = form.type === 'momo' ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value
                  setForm(f => ({ ...f, accountNumber: val }))
                }}
              />
              {form.type === 'momo' && (
                <p className={`text-xs mt-1 ${form.accountNumber.length > 0 && form.accountNumber.length !== 10 ? 'text-amber-400' : 'text-muted-foreground/70'}`}>
                  {form.accountNumber.length}/10 digits required
                </p>
              )}
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" className="w-4 h-4 accent-[#F5A623]"
                checked={form.isDefault} onChange={(e) => setForm(f => ({ ...f, isDefault: e.target.checked }))} />
              <span className="text-muted-foreground text-sm">Set as default</span>
            </label>
            {error && <p className="text-[#ef4444] text-sm">{error}</p>}
            <button type="submit" disabled={saving}
              className="w-full py-3 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors disabled:opacity-50">
              {saving ? 'Saving...' : 'Save method'}
            </button>
          </form>
        )}

        {methods.length === 0 ? (
          <div className="border border-dashed border-border rounded-md p-8 text-center">
            <p className="text-muted-foreground text-sm">No payment methods yet.</p>
            <p className="text-muted-foreground/70 text-xs mt-1">Add a bank or MoMo account to receive payouts when selling.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {methods.map((m) => (
              <div key={m.id} className="flex items-center justify-between p-4 bg-sidebar border border-border rounded-md">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-foreground text-sm font-medium">{m.accountName}</p>
                    {m.isDefault && <span className="text-[#22c55e] text-xs border border-[#22c55e]/20 bg-[#22c55e]/10 px-1.5 py-0.5 rounded">Default</span>}
                  </div>
                  <p className="text-muted-foreground text-xs mt-0.5">
                    {m.type === 'momo' ? 'MoMo' : 'Bank'} · {m.provider} · {m.accountNumber}
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(m.id)}
                  className="text-muted-foreground hover:text-[#ef4444] transition-colors p-1.5"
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
    </div>
  )
}
