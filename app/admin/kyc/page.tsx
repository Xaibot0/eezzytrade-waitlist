import { requireAdminAuth } from '@/lib/utils-auth'
import { getPendingKycSubmissions, getKycStats } from '@/app/actions/kyc'
import { KycReviewer } from '@/components/admin/kyc-reviewer'

export default async function AdminKycPage() {
  const user = await requireAdminAuth()
  const role = (user as { role?: string }).role ?? ''
  const allowedRoles = ['kyc_validator', 'admin', 'super_admin']
  if (!allowedRoles.includes(role)) {
    const { redirect } = await import('next/navigation')
    redirect('/admin')
  }

  const [submissions, stats] = await Promise.all([
    getPendingKycSubmissions(),
    getKycStats(),
  ])

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">KYC Verification</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Review customer identity documents and approve or reject submissions.
        </p>
      </div>
      <KycReviewer submissions={submissions as Parameters<typeof KycReviewer>[0]['submissions']} stats={stats} />
    </div>
  )
}
