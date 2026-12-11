'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createAdminPaymentAccount, toggleAdminPaymentAccount, deleteAdminPaymentAccount } from '@/app/actions/admin'
import type { AdminPaymentAccount } from '@/lib/db/schema'

export function AccountsManager({ accounts, readOnly = false }: { accounts: AdminPaymentAccount[]; readOnly?: boolean }) {
  const router = useRouter()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ type: 'bank', accountName: '', accountNumber: '', provider: '', currency: 'GHS' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)
  const [toggling, setToggling] = useState<string | null>(null)

  const inputClass = 'w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-3 py-2.5 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors'

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.accountName || !form.accountNumber) return setError('Account name and number are required')
    setSaving(true)
    setError('')
    try {
      await createAdminPaymentAccount(form)
      setShowForm(false)
      setForm({ type: 'bank', accountName: '', accountNumber: '', provider: '', currency: 'GHS' })
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add account')
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (id: string, isActive: boolean) => {
    setToggling(id)
    try {
      await toggleAdminPaymentAccount(id, !isActive)
      router.refresh()
    } finally {
      setToggling(null)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this payment account?')) return
    setDeleting(id)
    try {
      await deleteAdminPaymentAccount(id)
      router.refresh()
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className="space-y-4">
      {!readOnly && (
        <div className="flex justify-end">
          <button
            onClick={() => setShowForm(!showForm)}
            className="text-xs font-medium bg-[#F5A623] text-[#080808] px-4 py-2 rounded-md hover:bg-[#d9921e] transition-colors"
          >
            {showForm ? 'Cancel' : '+ Add account'}
          </button>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} className="bg-card border border-border rounded-lg p-5 space-y-4">
          <p className="text-foreground font-semibold text-sm">New Payment Account</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Type</label>
              <select className={inputClass + ' appearance-none'} value={form.type}
                onChange={(e) => setForm(f => ({ ...f, type: e.target.value }))}>
                <option value="bank">Bank Account</option>
                <option value="momo">Mobile Money</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Provider</label>
              <input type="text" placeholder="GCB, MTN, Vodafone..." className={inputClass}
                value={form.provider} onChange={(e) => setForm(f => ({ ...f, provider: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Account name *</label>
              <input type="text" placeholder="Full account name" required className={inputClass}
                value={form.accountName} onChange={(e) => setForm(f => ({ ...f, accountName: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Account number *</label>
              <input type="text" placeholder="Account / phone number" required className={inputClass}
                value={form.accountNumber} onChange={(e) => setForm(f => ({ ...f, accountNumber: e.target.value }))} />
            </div>
          </div>
          {error && <p className="text-[#ef4444] text-xs">{error}</p>}
          <button type="submit" disabled={saving}
            className="px-5 py-2.5 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors disabled:opacity-50">
            {saving ? 'Saving...' : 'Add account'}
          </button>
        </form>
      )}

      {accounts.length === 0 ? (
        <div className="border border-dashed border-border rounded-lg p-12 text-center">
          <p className="text-muted-foreground text-sm">No payment accounts yet.</p>
          <p className="text-muted-foreground/70 text-xs mt-1">Add accounts so customers know where to pay for buy orders.</p>
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          {accounts.map((account) => (
            <div key={account.id} className="flex items-center justify-between px-5 py-4 border-b border-border last:border-0 hover:bg-sidebar transition-colors">
              <div className="flex items-center gap-4">
                <div className={`w-9 h-9 rounded-md flex items-center justify-center text-xs font-bold ${
                  account.type === 'momo' ? 'bg-[#F5A623]/10 text-[#F5A623]' : 'bg-[#3b82f6]/10 text-[#3b82f6]'
                }`}>
                  {account.type === 'momo' ? 'MM' : 'BK'}
                </div>
                <div>
                  <p className="text-foreground font-medium text-sm">{account.accountName}</p>
                  <p className="text-muted-foreground text-xs">
                    {account.type === 'momo' ? 'MoMo' : 'Bank'} · {account.provider ?? '—'} · {account.accountNumber}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs px-2 py-0.5 rounded border ${
                  account.isActive
                    ? 'text-[#22c55e] bg-[#22c55e]/10 border-[#22c55e]/20'
                    : 'text-muted-foreground bg-secondary border-border'
                }`}>
                  {account.isActive ? 'Active' : 'Inactive'}
                </span>
                {!readOnly && (
                  <>
                    <button
                      onClick={() => handleToggle(account.id, account.isActive)}
                      disabled={toggling === account.id}
                      className="text-xs border border-border text-muted-foreground px-3 py-1.5 rounded-md hover:text-foreground hover:border-border transition-colors disabled:opacity-50"
                    >
                      {toggling === account.id ? '...' : account.isActive ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      onClick={() => handleDelete(account.id)}
                      disabled={deleting === account.id}
                      className="text-muted-foreground hover:text-[#ef4444] transition-colors p-1.5 disabled:opacity-50"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                      </svg>
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
