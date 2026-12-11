'use client'

import { useState, useTransition } from 'react'
import {
  createNotice,
  updateNotice,
  deleteNotice,
  toggleNoticeActive,
} from '@/app/actions/site-notices'
import type { SiteNotice, NoticeType } from '@/lib/db/schema'

const TYPE_LABELS: Record<NoticeType, { label: string; color: string }> = {
  info:     { label: 'Info',     color: 'text-[#3b9ede] bg-[#1a2a3a] border-[#1e4a6e]' },
  warning:  { label: 'Warning',  color: 'text-[#F5A623] bg-[#2a1f0a] border-[#6b4a0a]' },
  success:  { label: 'Success',  color: 'text-[#22c55e] bg-[#0a2a15] border-[#0a6b2a]' },
  critical: { label: 'Critical', color: 'text-[#ef4444] bg-[#2a0a0a] border-[#6b0a0a]' },
}

const EMPTY = { message: '', type: 'info' as NoticeType, isDismissible: true }

export function SitewideNoticeManager({ initialNotices }: { initialNotices: SiteNotice[] }) {
  const [notices, setNotices] = useState(initialNotices)
  const [form, setForm] = useState(EMPTY)
  const [editing, setEditing] = useState<SiteNotice | null>(null)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function startEdit(n: SiteNotice) {
    setEditing(n)
    setForm({ message: n.message, type: n.type as NoticeType, isDismissible: n.isDismissible })
    setError('')
  }

  function cancelEdit() {
    setEditing(null)
    setForm(EMPTY)
    setError('')
  }

  function handleCreate() {
    setError('')
    startTransition(async () => {
      try {
        await createNotice(form)
        // Optimistic: refresh will happen via revalidatePath
        setForm(EMPTY)
        window.location.reload()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to create notice.')
      }
    })
  }

  function handleUpdate() {
    if (!editing) return
    setError('')
    startTransition(async () => {
      try {
        await updateNotice(editing.id, { ...form, isActive: editing.isActive })
        cancelEdit()
        window.location.reload()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to update notice.')
      }
    })
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      try {
        await deleteNotice(id)
        setNotices(prev => prev.filter(n => n.id !== id))
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to delete notice.')
      }
    })
  }

  function handleToggle(id: string, current: boolean) {
    startTransition(async () => {
      try {
        await toggleNoticeActive(id, !current)
        setNotices(prev =>
          prev.map(n => n.id === id
            ? { ...n, isActive: !current }
            : { ...n, isActive: false }
          )
        )
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to toggle notice.')
      }
    })
  }

  const activeCount = notices.filter(n => n.isActive).length

  return (
    <div className="space-y-8">

      {/* Header */}
      <div>
        <h3 className="text-lg font-semibold text-foreground">Sitewide Notice</h3>
        <p className="text-muted-foreground text-sm mt-1">
          Publish a banner visible to all users across the dashboard and landing page. Only one notice can be active at a time.
        </p>
      </div>

      {/* Form */}
      <div className="bg-card border border-border rounded-lg p-5 space-y-4">
        <h4 className="text-sm font-semibold text-foreground">
          {editing ? 'Edit Notice' : 'Create New Notice'}
        </h4>

        {error && (
          <p className="text-xs text-[#ef4444] bg-[#2a0a0a] border border-[#6b0a0a] rounded px-3 py-2">
            {error}
          </p>
        )}

        <div className="space-y-3">
          <div>
            <label className="block text-xs text-muted-foreground mb-1.5">Message</label>
            <textarea
              value={form.message}
              onChange={e => setForm(p => ({ ...p, message: e.target.value }))}
              rows={2}
              maxLength={280}
              placeholder="e.g. We are performing scheduled maintenance on July 25th from 2–4 AM UTC."
              className="w-full bg-background border border-border rounded px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:border-[#F5A623]/60"
            />
            <p className="text-xs text-muted-foreground mt-1 text-right">{form.message.length}/280</p>
          </div>

          <div className="flex gap-3 flex-wrap">
            <div className="flex-1 min-w-[140px]">
              <label className="block text-xs text-muted-foreground mb-1.5">Type</label>
              <select
                value={form.type}
                onChange={e => setForm(p => ({ ...p, type: e.target.value as NoticeType }))}
                className="w-full bg-background border border-border rounded px-3 py-2 text-sm text-foreground focus:outline-none focus:border-[#F5A623]/60"
              >
                {(Object.keys(TYPE_LABELS) as NoticeType[]).map(t => (
                  <option key={t} value={t}>{TYPE_LABELS[t].label}</option>
                ))}
              </select>
            </div>

            <div className="flex items-end pb-2 gap-2">
              <input
                type="checkbox"
                id="dismissible"
                checked={form.isDismissible}
                onChange={e => setForm(p => ({ ...p, isDismissible: e.target.checked }))}
                className="w-4 h-4 accent-[#F5A623]"
              />
              <label htmlFor="dismissible" className="text-sm text-foreground select-none">
                Dismissible by users
              </label>
            </div>
          </div>

          {/* Preview */}
          {form.message && (
            <div className={`flex items-center gap-2 px-3 py-2 rounded border text-xs ${TYPE_LABELS[form.type].color}`}>
              <span className={`w-2 h-2 rounded-full shrink-0 ${
                form.type === 'info' ? 'bg-[#3b9ede]' :
                form.type === 'warning' ? 'bg-[#F5A623]' :
                form.type === 'success' ? 'bg-[#22c55e]' : 'bg-[#ef4444]'
              }`} />
              <span className="flex-1 font-mono">{form.message}</span>
              {form.isDismissible && <span className="text-current opacity-50">x</span>}
            </div>
          )}
        </div>

        <div className="flex gap-2 pt-1">
          {editing ? (
            <>
              <button
                onClick={handleUpdate}
                disabled={isPending || !form.message.trim()}
                className="px-4 py-2 text-sm bg-[#F5A623] text-black rounded font-medium disabled:opacity-50 hover:bg-[#e09520] transition-colors"
              >
                {isPending ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                onClick={cancelEdit}
                className="px-4 py-2 text-sm border border-border text-muted-foreground rounded hover:text-foreground transition-colors"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={handleCreate}
              disabled={isPending || !form.message.trim()}
              className="px-4 py-2 text-sm bg-[#F5A623] text-black rounded font-medium disabled:opacity-50 hover:bg-[#e09520] transition-colors"
            >
              {isPending ? 'Publishing...' : 'Publish Notice'}
            </button>
          )}
        </div>
      </div>

      {/* Existing notices */}
      {notices.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground">
            All Notices
            {activeCount > 0 && (
              <span className="ml-2 px-1.5 py-0.5 text-xs bg-[#22c55e]/10 text-[#22c55e] border border-[#22c55e]/20 rounded">
                {activeCount} live
              </span>
            )}
          </h4>
          <div className="space-y-2">
            {notices.map(n => {
              const t = (n.type as NoticeType) ?? 'info'
              return (
                <div
                  key={n.id}
                  className={`flex items-start gap-3 p-4 rounded-lg border ${n.isActive ? 'border-[#F5A623]/30 bg-[#F5A623]/5' : 'border-border bg-card'}`}
                >
                  {/* Type badge */}
                  <span className={`mt-0.5 px-1.5 py-0.5 text-xs rounded border shrink-0 ${TYPE_LABELS[t].color}`}>
                    {TYPE_LABELS[t].label}
                  </span>

                  {/* Message */}
                  <p className={`flex-1 text-sm font-mono leading-relaxed ${n.isActive ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {n.message}
                  </p>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {/* Active toggle */}
                    <button
                      onClick={() => handleToggle(n.id, n.isActive)}
                      disabled={isPending}
                      className={`text-xs px-2 py-1 rounded border transition-colors ${
                        n.isActive
                          ? 'border-[#22c55e]/40 text-[#22c55e] hover:bg-[#22c55e]/10'
                          : 'border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {n.isActive ? 'Live' : 'Activate'}
                    </button>

                    {/* Edit */}
                    <button
                      onClick={() => startEdit(n)}
                      className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"
                      aria-label="Edit notice"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" />
                      </svg>
                    </button>

                    {/* Delete */}
                    <button
                      onClick={() => handleDelete(n.id)}
                      disabled={isPending}
                      className="p-1.5 text-muted-foreground hover:text-[#ef4444] transition-colors"
                      aria-label="Delete notice"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                      </svg>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
