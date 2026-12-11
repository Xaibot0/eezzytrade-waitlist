import { getSession } from '@/lib/utils-auth'
import { redirect } from 'next/navigation'
import { OTCLandingPage } from '@/components/landing/otc-landing'
import { getActiveNotice } from '@/app/actions/site-notices'
import { SitewideNoticeBanner } from '@/components/sitewide-notice-banner'

// The public landing page must still render if auth or the database is unreachable;
// failures fall back to the logged-out view, which grants no access.
async function safely<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    console.error(`[home] ${label} failed:`, error instanceof Error ? error.message : error)
    return fallback
  }
}

export default async function HomePage() {
  const session = await safely('session lookup', getSession, null)
  if (session?.user) {
    const role = (session.user as { role?: string }).role
    if (role === 'admin' || role === 'super_admin') redirect('/admin')
    if (role === 'support') redirect('/admin/orders')
    redirect('/dashboard')
  }

  const activeNotice = await safely('active notice lookup', getActiveNotice, null)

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
