'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { banUser, suspendUser, unbanUser, unlockUserAccount } from '@/app/actions/admin'
import { formatDate, formatDateTime } from '@/lib/utils'
import { UserTradeHistory } from '@/components/admin/user-trade-history'

type UserRow = {
  id: string
  name: string
  email: string
  role: string
  accountType: string | null
  businessName: string | null
  banned: boolean | null
  banReason: string | null
  banExpires: Date | null
  emailVerified: boolean
  kycStatus: string
  createdAt: Date
  lockedUntil: Date | null
}

const SUSPEND_DURATIONS = [
  { label: '1 day',    hours: 24 },
  { label: '3 days',   hours: 72 },
  { label: '7 days',   hours: 168 },
  { label: '14 days',  hours: 336 },
  { label: '30 days',  hours: 720 },
]

// ─── Ban / Suspend Modal ──────────────────────────────────────────────────────

function BanModal({ user, onClose }: { user: UserRow; onClose: () => void }) {
  const router = useRouter()
  const [tab, setTab] = useState<'ban' | 'suspend'>('ban')
  const [reason, setReason] = useState('')
  const [duration, setDuration] = useState(SUSPEND_DURATIONS[2])
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')

  const inputClass = 'w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground/70 focus:outline-none focus:border-[#ef4444] transition-colors'

  const handleSubmit = () => {
    if (!reason.trim()) return setError('Please provide a reason.')
    setError('')
    startTransition(async () => {
      try {
        if (tab === 'ban') {
          await banUser(user.id, reason)
        } else {
          const expiresAt = new Date(Date.now() + duration.hours * 60 * 60 * 1000)
          await suspendUser(user.id, reason, expiresAt)
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Action failed.')
      }
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-card border border-border rounded-xl w-full max-w-md p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-foreground font-semibold">Restrict account</h3>
            <p className="text-muted-foreground text-xs mt-0.5 truncate">{user.name} &middot; {user.email}</p>
          </div>
          <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors shrink-0 mt-0.5">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Tab toggle */}
        <div className="grid grid-cols-2 gap-1 bg-sidebar border border-border rounded-lg p-1">
          {(['ban', 'suspend'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`py-2 text-sm font-medium rounded-md transition-all ${
                tab === t
                  ? 'bg-[#ef4444] text-foreground shadow'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t === 'ban' ? 'Permanent ban' : 'Suspend'}
            </button>
          ))}
        </div>

        {/* Description */}
        <p className="text-muted-foreground text-xs leading-relaxed">
          {tab === 'ban'
            ? 'The user will be permanently blocked from accessing their account. You can unban them at any time.'
            : 'The user will be blocked for the selected duration and automatically reinstated afterwards.'}
        </p>

        {/* Duration picker (suspend only) */}
        {tab === 'suspend' && (
          <div>
            <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-2">Duration</label>
            <div className="flex flex-wrap gap-2">
              {SUSPEND_DURATIONS.map((d) => (
                <button
                  key={d.label}
                  type="button"
                  onClick={() => setDuration(d)}
                  className={`px-3 py-1.5 text-xs rounded-md border transition-all ${
                    duration.label === d.label
                      ? 'bg-[#ef4444]/10 border-[#ef4444]/50 text-[#ef4444]'
                      : 'border-border text-muted-foreground hover:text-foreground hover:border-[#444]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <p className="text-muted-foreground/70 text-xs mt-2">
              Expires: {formatDateTime(new Date(Date.now() + duration.hours * 60 * 60 * 1000))}
            </p>
          </div>
        )}

        {/* Reason */}
        <div>
          <label className="block text-xs text-muted-foreground uppercase tracking-wider mb-1.5">
            Reason <span className="text-[#ef4444]">*</span>
          </label>
          <textarea
            rows={3}
            placeholder="Describe why this account is being restricted..."
            className={`${inputClass} resize-none`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>

        {error && <p className="text-[#ef4444] text-sm">{error}</p>}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 border border-border text-muted-foreground rounded-md text-sm hover:text-foreground transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isPending}
            className="flex-1 py-2.5 bg-[#ef4444] text-foreground rounded-md text-sm font-semibold hover:bg-[#dc2626] transition-colors disabled:opacity-50"
          >
            {isPending
              ? <span className="flex items-center justify-center gap-1.5"><span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />Working...</span>
              : tab === 'ban' ? 'Ban user' : `Suspend for ${duration.label}`
            }
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Unban confirmation ───────────────────────────────────────────────────────

function UnbanModal({ user, onClose }: { user: UserRow; onClose: () => void }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const handle = () => startTransition(async () => {
    await unbanUser(user.id)
    router.refresh()
    onClose()
  })

  const isSuspension = !!user.banExpires

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-card border border-border rounded-xl w-full max-w-sm p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-foreground font-semibold">Lift restriction</h3>
          <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="bg-sidebar border border-border rounded-lg px-4 py-3 space-y-1.5">
          <div className="flex items-center gap-2">
            <span className={`text-xs px-2 py-0.5 rounded font-medium ${isSuspension ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'bg-[#ef4444]/10 text-[#ef4444] border border-[#ef4444]/20'}`}>
              {isSuspension ? 'Suspended' : 'Banned'}
            </span>
          </div>
          {user.banReason && <p className="text-muted-foreground text-sm">{user.banReason}</p>}
          {user.banExpires && (
            <p className="text-muted-foreground text-xs">Expires: {formatDateTime(user.banExpires)}</p>
          )}
        </div>

        <p className="text-muted-foreground text-sm">
          Restoring access for <span className="text-foreground">{user.name}</span> will allow them to sign in immediately.
        </p>

        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-border text-muted-foreground rounded-md text-sm hover:text-foreground transition-colors">
            Cancel
          </button>
          <button
            type="button"
            onClick={handle}
            disabled={isPending}
            className="flex-1 py-2.5 bg-emerald-600 text-foreground rounded-md text-sm font-semibold hover:bg-emerald-500 transition-colors disabled:opacity-50"
          >
            {isPending
              ? <span className="flex items-center justify-center gap-1.5"><span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />...</span>
              : 'Restore access'
            }
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Status badge ─────────────────────────────────────────────────────────────

function StatusBadge({ user }: { user: UserRow }) {
  const isLocked = user.lockedUntil && new Date(user.lockedUntil) > new Date()
  if (!user.banned && !isLocked) return null
  const isSuspension = !!user.banExpires
  if (isLocked && !user.banned) {
    return (
      <span className="text-[10px] px-1.5 py-0.5 rounded font-medium leading-none bg-amber-500/10 text-amber-400 border border-amber-500/20">
        Locked
      </span>
    )
  }
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium leading-none ${
      isSuspension
        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
        : 'bg-[#ef4444]/10 text-[#ef4444] border border-[#ef4444]/20'
    }`}>
      {isSuspension ? 'Suspended' : 'Banned'}
    </span>
  )
}

// ─── KYC / Verified Badge ─────────────────────────────────────────────────────

function KycBadge({ emailVerified, kycStatus }: { emailVerified: boolean; kycStatus: string }) {
  if (kycStatus === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
        <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        KYC Verified
      </span>
    )
  }
  if (kycStatus === 'pending') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
        <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        Pending
      </span>
    )
  }
  if (kycStatus === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#ef4444]/10 text-[#ef4444] border border-[#ef4444]/20">
        <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        Rejected
      </span>
    )
  }
  if (emailVerified) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#3b82f6]/10 text-[#3b82f6] border border-[#3b82f6]/20">
        <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" /></svg>
        Email only
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sidebar text-muted-foreground border border-border">
      <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" /></svg>
      Unverified
    </span>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function UsersManager({ users, isSuperAdmin = false }: { users: UserRow[]; isSuperAdmin?: boolean }) {
  const [search, setSearch] = useState('')
  const [banTarget, setBanTarget] = useState<UserRow | null>(null)
  const [unbanTarget, setUnbanTarget] = useState<UserRow | null>(null)
  const [tradeTarget, setTradeTarget] = useState<UserRow | null>(null)
  const [unlocking, setUnlocking] = useState<string | null>(null)

  const filtered = users.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <>
      {banTarget && <BanModal user={banTarget} onClose={() => setBanTarget(null)} />}
      {unbanTarget && <UnbanModal user={unbanTarget} onClose={() => setUnbanTarget(null)} />}
      {tradeTarget && (
        <UserTradeHistory
          userId={tradeTarget.id}
          userName={tradeTarget.name}
          userEmail={tradeTarget.email}
          onClose={() => setTradeTarget(null)}
        />
      )}

      <div className="space-y-4">
        <input
          type="text"
          placeholder="Search by name or email..."
          className="w-full bg-card border border-border text-foreground text-sm rounded-md px-4 py-3 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="border border-border rounded-lg overflow-hidden">
          <div className="grid grid-cols-5 px-5 py-3 bg-card border-b border-border">
            {['User', 'Email', 'Verification', 'Joined', 'Actions'].map((h) => (
              <span key={h} className="text-muted-foreground text-xs uppercase tracking-wider">{h}</span>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-muted-foreground text-sm">No users found.</p>
            </div>
          ) : (
            filtered.map((u) => (
              <div
                key={u.id}
                className="grid grid-cols-5 items-center px-5 py-4 border-b border-border last:border-0 hover:bg-sidebar transition-colors"
              >
                {/* User */}
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-secondary border border-border flex items-center justify-center text-[#F5A623] text-xs font-bold shrink-0">
                    {u.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-foreground text-sm font-medium truncate">
                        {u.accountType === 'business' && u.businessName ? u.businessName : u.name}
                      </p>
                      {u.accountType === 'business' && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F5A623]/10 text-[#F5A623] border border-[#F5A623]/20 font-medium leading-none shrink-0">Biz</span>
                      )}
                      <StatusBadge user={u} />
                    </div>
                    {u.accountType === 'business' && (
                      <p className="text-muted-foreground text-xs truncate">{u.name}</p>
                    )}
                    {u.banned && u.banReason && (
                      <p className="text-muted-foreground/70 text-xs truncate max-w-[160px]" title={u.banReason}>{u.banReason}</p>
                    )}
                    {u.banExpires && (
                      <p className="text-muted-foreground/60 text-xs">Until {formatDate(u.banExpires)}</p>
                    )}
                    {u.lockedUntil && new Date(u.lockedUntil) > new Date() && (
                      <p className="text-amber-400/70 text-xs">Locked until {formatDateTime(u.lockedUntil)}</p>
                    )}
                  </div>
                </div>

                {/* Email */}
                <p className="text-muted-foreground text-sm truncate pr-4">{u.email}</p>

                {/* Verification */}
                <div>
                  <KycBadge emailVerified={u.emailVerified} kycStatus={u.kycStatus} />
                </div>

                {/* Joined */}
                <p className="text-muted-foreground text-xs">{formatDate(u.createdAt)}</p>

                {/* Actions */}
                <div className="flex items-center gap-2 flex-wrap">
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => setTradeTarget(u)}
                      className="text-xs border border-border text-muted-foreground hover:text-foreground hover:border-[#444] px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5"
                    >
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" /></svg>
                      Trades
                    </button>
                  )}
                  {u.lockedUntil && new Date(u.lockedUntil) > new Date() && (
                    <button
                      type="button"
                      disabled={unlocking === u.id}
                      onClick={async () => {
                        setUnlocking(u.id)
                        await unlockUserAccount(u.id).finally(() => setUnlocking(null))
                      }}
                      className="text-xs border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 px-3 py-1.5 rounded-md transition-colors disabled:opacity-50"
                    >
                      {unlocking === u.id ? 'Unlocking...' : 'Unlock'}
                    </button>
                  )}
                  {u.banned ? (
                    <button
                      type="button"
                      onClick={() => setUnbanTarget(u)}
                      className="text-xs border border-emerald-600/30 text-emerald-400 hover:bg-emerald-600/10 px-3 py-1.5 rounded-md transition-colors"
                    >
                      Restore
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setBanTarget(u)}
                      className="text-xs border border-[#ef444430] text-[#ef4444] hover:bg-[#ef444415] px-3 py-1.5 rounded-md transition-colors"
                    >
                      Ban / Suspend
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  )
}
