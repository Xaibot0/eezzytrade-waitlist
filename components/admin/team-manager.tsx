'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { inviteTeamMember, updateTeamMemberRole, removeTeamMember, revokeInvite, getAdminLoginHistory } from '@/app/actions/admin'
import { formatDate, formatDateTime } from '@/lib/utils'

type TeamMember = {
  id: string; name: string; email: string; role: string; createdAt: Date; lastLogin: Date | null
}
type PendingInvite = {
  id: string; email: string; role: string; expiresAt: Date; createdAt: Date
}
type LoginRecord = {
  id: string; loginAt: Date; ipAddress: string | null; userAgent: string | null
}

const ROLE_COLORS: Record<string, string> = {
  super_admin:          'text-[#F5A623] bg-[#F5A623]/10 border-[#F5A623]/20',
  admin:                'text-[#3b82f6] bg-[#3b82f6]/10 border-[#3b82f6]/20',
  support:              'text-[#22c55e] bg-[#22c55e]/10 border-[#22c55e]/20',
  kyc_validator:        'text-[#a855f7] bg-[#a855f7]/10 border-[#a855f7]/20',
  reconciliation_admin: 'text-[#06b6d4] bg-[#06b6d4]/10 border-[#06b6d4]/20',
  payments_admin:       'text-[#f97316] bg-[#f97316]/10 border-[#f97316]/20',
}

const ROLE_LABELS: Record<string, string> = {
  super_admin:          'Super Admin',
  admin:                'Admin',
  support:              'Support',
  kyc_validator:        'KYC Validator',
  reconciliation_admin: 'Reconciliation',
  payments_admin:       'Payments Admin',
}

function fmtDate(d: Date | null | string) {
  return d ? formatDate(d) : '—'
}

function fmtDateTime(d: Date | null | string) {
  return d ? formatDateTime(d) : '—'
}

function parseUserAgent(ua: string | null) {
  if (!ua) return 'Unknown device'
  if (ua.includes('Chrome')) return 'Chrome'
  if (ua.includes('Firefox')) return 'Firefox'
  if (ua.includes('Safari')) return 'Safari'
  if (ua.includes('Edge')) return 'Edge'
  return ua.slice(0, 40)
}

export function TeamManager({
  members,
  pendingInvites,
}: {
  members: TeamMember[]
  pendingInvites: PendingInvite[]
}) {
  const router = useRouter()
  const [showInvite, setShowInvite] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('support')
  const [inviting, setInviting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [inviteLink, setInviteLink] = useState('')
  const [updating, setUpdating] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [revoking, setRevoking] = useState<string | null>(null)
  const [historyMember, setHistoryMember] = useState<TeamMember | null>(null)
  const [loginHistory, setLoginHistory] = useState<LoginRecord[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  const domainSuffix = '@eezzygroup.com'
  const emailDomain = email.includes('@') ? email.split('@')[1]?.toLowerCase() : ''
  const domainValid = email.length === 0 || emailDomain === 'eezzygroup.com'

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    setInviting(true); setError(''); setSuccess(''); setInviteLink('')
    try {
      const result = await inviteTeamMember(email.trim(), role)
      if (result.upgraded) {
        setSuccess(`${email} already has an account and has been upgraded to ${ROLE_LABELS[role] ?? role}.`)
      } else if (result.invited && result.token) {
        const link = `${window.location.origin}/admin/accept-invite?token=${result.token}`
        setInviteLink(link)
        setSuccess(`Invite created for ${email}. Share the link below.`)
      }
      setEmail(''); setShowInvite(false); router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invite')
    } finally { setInviting(false) }
  }

  const handleRoleChange = async (id: string, newRole: string) => {
    setUpdating(id)
    try { await updateTeamMemberRole(id, newRole); router.refresh() }
    finally { setUpdating(null) }
  }

  const handleRemove = async (id: string) => {
    if (!confirm('Remove this team member? They will lose admin access.')) return
    setRemoving(id)
    try { await removeTeamMember(id); router.refresh() }
    finally { setRemoving(null) }
  }

  const handleRevoke = async (id: string) => {
    setRevoking(id)
    try { await revokeInvite(id); router.refresh() }
    finally { setRevoking(null) }
  }

  const openHistory = async (member: TeamMember) => {
    setHistoryMember(member)
    setLoadingHistory(true)
    setLoginHistory([])
    try {
      const records = await getAdminLoginHistory(member.id)
      setLoginHistory(records as LoginRecord[])
    } finally { setLoadingHistory(false) }
  }

  const inputClass = 'w-full bg-sidebar border border-border text-foreground text-sm rounded-md px-3 py-2.5 placeholder:text-muted-foreground focus:outline-none focus:border-[#F5A623] transition-colors'

  return (
    <div className="space-y-5">

      {/* Domain policy banner */}
      <div className="flex items-start gap-3 bg-sidebar border border-border rounded-lg px-4 py-3">
        <svg className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
        </svg>
        <div>
          <p className="text-foreground text-xs font-semibold mb-0.5">Invite-only access</p>
          <p className="text-muted-foreground text-xs leading-relaxed">
            Only <span className="text-[#F5A623] font-mono">@eezzygroup.com</span> email addresses can be invited. An invite link is generated — no prior registration required.
          </p>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          onClick={() => { setShowInvite(!showInvite); setError(''); setSuccess('') }}
          className="text-xs font-semibold bg-[#F5A623] text-[#080808] px-4 py-2 rounded-md hover:bg-[#d9921e] transition-colors"
        >
          {showInvite ? 'Cancel' : '+ Invite team member'}
        </button>
      </div>

      {/* Success + invite link */}
      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-4 py-3 space-y-2">
          <p className="text-emerald-400 text-sm">{success}</p>
          {inviteLink && (
            <div className="flex items-center gap-2 mt-2">
              <code className="flex-1 bg-sidebar border border-border text-muted-foreground text-xs px-3 py-2 rounded-md truncate font-mono">{inviteLink}</code>
              <button
                onClick={() => navigator.clipboard.writeText(inviteLink)}
                className="shrink-0 text-xs bg-[#F5A623] text-[#080808] font-semibold px-3 py-2 rounded-md hover:bg-[#d9921e] transition-colors"
              >
                Copy
              </button>
            </div>
          )}
        </div>
      )}

      {/* Invite form */}
      {showInvite && (
        <form onSubmit={handleInvite} className="bg-card border border-border rounded-lg p-5 space-y-4">
          <p className="text-foreground font-semibold text-sm">Invite Team Member</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Email address</label>
              <input
                type="email"
                required
                placeholder={`name${domainSuffix}`}
                className={`${inputClass} ${!domainValid ? 'border-red-500/50' : ''}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {!domainValid && <p className="text-red-500 text-xs mt-1">Must be an <span className="font-mono">@eezzygroup.com</span> address.</p>}
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1.5 uppercase tracking-wider">Role</label>
              <select className={inputClass + ' appearance-none'} value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="support">Support</option>
                <option value="kyc_validator">KYC Validator</option>
                <option value="reconciliation_admin">Reconciliation Admin</option>
                <option value="payments_admin">Payments Admin</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>
          {error && <p className="text-[#ef4444] text-xs">{error}</p>}
          <button
            type="submit"
            disabled={inviting || !domainValid}
            className="px-5 py-2.5 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors disabled:opacity-50"
          >
            {inviting ? 'Sending invite...' : 'Send invite'}
          </button>
        </form>
      )}

      {/* Pending invites */}
      {pendingInvites.length > 0 && (
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Pending invites</p>
          <div className="border border-border rounded-lg overflow-hidden divide-y divide-[#1a1a1a]">
            {pendingInvites.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between px-5 py-3 hover:bg-sidebar transition-colors">
                <div>
                  <p className="text-foreground text-sm font-medium font-mono">{inv.email}</p>
                  <p className="text-muted-foreground text-xs mt-0.5">
                    <span className={`inline-block px-1.5 py-0.5 rounded border text-xs mr-2 ${ROLE_COLORS[inv.role] ?? 'text-muted-foreground border-border'}`}>
                      {ROLE_LABELS[inv.role] ?? inv.role}
                    </span>
                    Expires {fmtDate(inv.expiresAt)}
                  </p>
                </div>
                <button
                  onClick={() => handleRevoke(inv.id)}
                  disabled={revoking === inv.id}
                  className="text-xs border border-[#ef444430] text-[#ef4444] px-3 py-1.5 rounded-md hover:bg-[#ef444415] transition-colors disabled:opacity-50"
                >
                  {revoking === inv.id ? '...' : 'Revoke'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active team members */}
      <div>
        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Active members</p>
        <div className="border border-border rounded-lg overflow-hidden">
          {/* Header */}
          <div className="grid grid-cols-[2fr_1.5fr_1fr_1fr_auto] gap-4 px-5 py-3 bg-card border-b border-border">
            {['Member', 'Role', 'Joined', 'Last Login', ''].map((h) => (
              <span key={h} className="text-muted-foreground text-xs uppercase tracking-wider">{h}</span>
            ))}
          </div>
          {members.length === 0 ? (
            <div className="px-5 py-12 text-center"><p className="text-muted-foreground text-sm">No team members yet.</p></div>
          ) : (
            members.map((member) => (
              <div key={member.id} className="grid grid-cols-[2fr_1.5fr_1fr_1fr_auto] gap-4 items-center px-5 py-4 border-b border-border last:border-0 hover:bg-sidebar transition-colors">
                {/* Member info */}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#F5A623]/10 border border-[#F5A623]/20 flex items-center justify-center text-[#F5A623] text-xs font-bold shrink-0">
                    {member.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-foreground text-sm font-medium truncate">{member.name}</p>
                    <p className="text-muted-foreground text-xs truncate">{member.email}</p>
                  </div>
                </div>

                {/* Role */}
                <div>
                  {member.role === 'super_admin' ? (
                    <span className={`text-xs px-2 py-0.5 rounded border ${ROLE_COLORS[member.role]}`}>Super Admin</span>
                  ) : (
                    <select
                      className="bg-secondary border border-border text-foreground text-xs rounded-md px-2 py-1.5 focus:outline-none focus:border-[#F5A623] transition-colors appearance-none cursor-pointer"
                      value={member.role}
                      disabled={updating === member.id}
                      onChange={(e) => handleRoleChange(member.id, e.target.value)}
                    >
                      <option value="support">Support</option>
                      <option value="kyc_validator">KYC Validator</option>
                      <option value="reconciliation_admin">Reconciliation</option>
                      <option value="payments_admin">Payments Admin</option>
                      <option value="admin">Admin</option>
                    </select>
                  )}
                </div>

                {/* Joined */}
                <p className="text-muted-foreground text-xs">{fmtDate(member.createdAt)}</p>

                {/* Last Login */}
                <div className="flex items-center gap-1.5">
                  {member.lastLogin ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                      <span className="text-muted-foreground text-xs">{fmtDate(member.lastLogin)}</span>
                    </>
                  ) : (
                    <span className="text-muted-foreground/70 text-xs">Never</span>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openHistory(member)}
                    className="text-xs text-muted-foreground hover:text-[#F5A623] transition-colors border border-border px-2.5 py-1.5 rounded-md hover:border-[#F5A623]/30"
                    title="View login history"
                  >
                    History
                  </button>
                  {member.role !== 'super_admin' && (
                    <button
                      onClick={() => handleRemove(member.id)}
                      disabled={removing === member.id}
                      className="text-xs border border-[#ef444430] text-[#ef4444] px-2.5 py-1.5 rounded-md hover:bg-[#ef444415] transition-colors disabled:opacity-50"
                    >
                      {removing === member.id ? '...' : 'Remove'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Login history modal */}
      {historyMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-xl w-full max-w-lg max-h-[80vh] flex flex-col shadow-2xl">
            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <div>
                <p className="text-foreground font-semibold">{historyMember.name}</p>
                <p className="text-muted-foreground text-xs mt-0.5">{historyMember.email} — login history</p>
              </div>
              <button
                onClick={() => { setHistoryMember(null); setLoginHistory([]) }}
                className="text-muted-foreground hover:text-foreground transition-colors p-1"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal body */}
            <div className="overflow-y-auto flex-1 px-6 py-4">
              {loadingHistory ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-6 h-6 border-2 border-[#F5A623] border-t-transparent rounded-full animate-spin" />
                </div>
              ) : loginHistory.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-muted-foreground text-sm">No login records found.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {loginHistory.map((record, i) => (
                    <div key={record.id} className="flex items-start gap-4 py-3 border-b border-border last:border-0">
                      {/* Timeline dot */}
                      <div className="flex flex-col items-center gap-1 pt-1">
                        <span className={`w-2 h-2 rounded-full ${i === 0 ? 'bg-emerald-500' : 'bg-muted'}`} />
                        {i < loginHistory.length - 1 && <span className="w-px flex-1 bg-secondary min-h-4" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-foreground text-sm">{fmtDateTime(record.loginAt)}</p>
                        <div className="flex items-center gap-3 mt-1">
                          {record.ipAddress && (
                            <span className="text-muted-foreground text-xs font-mono">{record.ipAddress}</span>
                          )}
                          {record.userAgent && (
                            <span className="text-muted-foreground/70 text-xs">{parseUserAgent(record.userAgent)}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
