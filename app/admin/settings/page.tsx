import { requireAdminAuth } from '@/lib/utils-auth'
import { getAdminActivityLog } from '@/app/actions/admin'
import { getAllNotices } from '@/app/actions/site-notices'
import { AdminEmailSettings } from '@/components/admin/admin-email-settings'
import { TwoFactorSettings } from '@/components/dashboard/two-factor-settings'
import { AdminActivityLogView } from '@/components/admin/activity-log'
import { SitewideNoticeManager } from '@/components/admin/sitewide-notice-manager'

export default async function AdminSettingsPage({ searchParams }: { searchParams: Promise<{ setup2fa?: string }> }) {
  const [user, params] = await Promise.all([requireAdminAuth(), searchParams])
  const role = (user as { role?: string }).role ?? 'support'
  const isSuperAdmin = role === 'super_admin'
  const twoFactorEnabled = !!(user as { twoFactorEnabled?: boolean }).twoFactorEnabled
  const mustSetup2fa = params.setup2fa === '1' && !twoFactorEnabled

  const [activityLog, notices] = await Promise.all([
    isSuperAdmin ? getAdminActivityLog({ limit: 500 }) : Promise.resolve([]),
    isSuperAdmin ? getAllNotices() : Promise.resolve([]),
  ])

  return (
    <div className="max-w-3xl space-y-10">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-foreground">Admin Account Settings</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Manage your admin login credentials. Email changes require 2FA verification.
        </p>
      </div>

      {/* 2FA mandatory setup banner */}
      {mustSetup2fa && (
        <div className="flex items-start gap-3 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
          <svg className="w-5 h-5 text-red-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <div>
            <p className="text-red-400 text-sm font-semibold">Two-factor authentication required</p>
            <p className="text-red-400/80 text-xs mt-0.5 leading-relaxed">
              Your admin account must have 2FA enabled before you can access the admin panel. Set it up below using an authenticator app (Google Authenticator, Authy, etc.).
            </p>
          </div>
        </div>
      )}

      {/* Security notice */}
      <div className="flex items-start gap-3 p-4 bg-card border border-[#F5A623]/20 rounded-lg">
        <svg className="w-5 h-5 text-[#F5A623] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
        </svg>
        <div>
          <p className="text-foreground text-sm font-medium">Security hardened</p>
          <p className="text-muted-foreground text-xs mt-0.5 leading-relaxed">
            Admin access requires both a valid role in the database <span className="text-foreground">and</span> a server-side secret key. A database compromise alone cannot grant admin access. Email changes are additionally protected by 2FA.
          </p>
        </div>
      </div>

      <div className="space-y-5 max-w-2xl">
        <AdminEmailSettings
          currentEmail={user.email}
          twoFactorEnabled={twoFactorEnabled}
        />
        <TwoFactorSettings twoFactorEnabled={twoFactorEnabled} />
      </div>

      {/* Sitewide notice — super_admin only */}
      {isSuperAdmin && (
        <section className="border-t border-border pt-8">
          <SitewideNoticeManager initialNotices={notices} />
        </section>
      )}

      {/* Activity log — super_admin only */}
      {isSuperAdmin && (
        <section>
          <div className="mb-5">
            <h3 className="text-lg font-semibold text-foreground">Team Activity Log</h3>
            <p className="text-muted-foreground text-sm mt-1">
              Every mutating action performed by team members — order updates, rate changes, asset toggles, bans, and payment account changes.
            </p>
          </div>
          <AdminActivityLogView entries={activityLog} />
        </section>
      )}
    </div>
  )
}
