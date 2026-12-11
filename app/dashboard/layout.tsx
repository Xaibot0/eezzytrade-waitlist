import { requireAuth } from '@/lib/utils-auth'
import { getUserKycStatus } from '@/app/actions/kyc'
import { getActiveNotice } from '@/app/actions/site-notices'
import { DashboardSidebar } from '@/components/dashboard/sidebar'
import { DashboardTopbar } from '@/components/dashboard/topbar'
import { DashboardContentWrapper } from '@/components/dashboard/content-wrapper'
import { KycBanner } from '@/components/dashboard/kyc-banner'
import { SitewideNoticeBanner } from '@/components/sitewide-notice-banner'
import { InactivityGuard } from '@/components/dashboard/inactivity-guard'
import type { KycStatus } from '@/lib/db/schema'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAuth()
  const role = (user as { role?: string }).role ?? 'customer'
  if (role === 'admin' || role === 'super_admin') {
    const { redirect } = await import('next/navigation')
    redirect('/admin')
  }

  const kycStatus = ((user as { kycStatus?: string }).kycStatus ?? 'not_submitted') as KycStatus
  const [kycSubmission, activeNotice] = await Promise.all([
    getUserKycStatus(),
    getActiveNotice(),
  ])
  const effectiveKycStatus = (kycSubmission?.status ?? kycStatus) as KycStatus

  return (
    <div className="min-h-screen bg-background flex">
      <InactivityGuard />
      <DashboardSidebar user={{ name: user.name, email: user.email, image: user.image ?? null }} />
      <DashboardContentWrapper>
        {activeNotice && <SitewideNoticeBanner notice={activeNotice} />}
        <DashboardTopbar user={{ name: user.name, email: user.email, image: user.image ?? null }} />
        <main className="flex-1 p-4 sm:p-6">
          <KycBanner status={effectiveKycStatus} />
          {children}
        </main>
      </DashboardContentWrapper>
    </div>
  )
}
