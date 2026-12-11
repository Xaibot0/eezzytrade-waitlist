import { getSession } from '@/lib/utils-auth'
import { redirect } from 'next/navigation'
import { OTCLandingPage } from '@/components/landing/otc-landing'
import { getActiveNotice } from '@/app/actions/site-notices'
import { SitewideNoticeBanner } from '@/components/sitewide-notice-banner'

export default async function HomePage() {
  const session = await getSession()
  if (session?.user) {
    const role = (session.user as { role?: string }).role
    if (role === 'admin' || role === 'super_admin') redirect('/admin')
    if (role === 'support') redirect('/admin/orders')
    redirect('/dashboard')
  }

  const activeNotice = await getActiveNotice()

  return (
    <>
      {activeNotice && (
        <div className="fixed top-0 inset-x-0 z-[60]">
          <SitewideNoticeBanner notice={activeNotice} />
        </div>
      )}
      <OTCLandingPage hasNotice={!!activeNotice} />
    </>
  )
}
