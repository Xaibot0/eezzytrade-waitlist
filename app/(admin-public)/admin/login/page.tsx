import { getSession } from '@/lib/utils-auth'
import { redirect } from 'next/navigation'
import { AdminAuthForm } from '@/components/admin/admin-auth-form'
import Image from 'next/image'

export const metadata = {
  title: 'Admin Login — EezzyTrade',
  robots: 'noindex, nofollow',
}

export default async function AdminLoginPage() {
  const session = await getSession()

  // If already signed in as admin, go straight to panel
  if (session?.user) {
    const role = (session.user as { role?: string }).role
    if (role === 'admin' || role === 'super_admin' || role === 'support') {
      redirect('/admin')
    }
    // Signed in but not an admin — show the form with an error context
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      {/* Subtle grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:64px_64px] pointer-events-none" />

      <div className="relative w-full max-w-sm">
        {/* Logo + brand */}
        <div className="flex flex-col items-center mb-10">
          <div className="w-14 h-14 rounded-2xl bg-[#F5A623]/10 border border-[#F5A623]/20 flex items-center justify-center mb-4">
            <Image src="/eezzy-logo.png" alt="EezzyTrade" width={32} height={32} />
          </div>
          <p className="text-[#F5A623] text-xs font-semibold uppercase tracking-[0.25em] mb-1">EezzyTrade</p>
          <h1 className="text-foreground text-2xl font-bold tracking-tight">Admin Portal</h1>
          <p className="text-muted-foreground text-sm mt-1.5">Restricted access — authorised personnel only</p>
        </div>

        {/* Card */}
        <div className="bg-sidebar border border-border rounded-2xl p-8 shadow-2xl">
          <AdminAuthForm />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-center gap-4 mt-8">
          <div className="h-px flex-1 bg-secondary" />
          <p className="text-muted-foreground/60 text-xs">Not an admin?</p>
          <div className="h-px flex-1 bg-secondary" />
        </div>
        <p className="text-center mt-3">
          <a href="/sign-in" className="text-muted-foreground text-xs hover:text-muted-foreground transition-colors">
            Go to user login
          </a>
        </p>
      </div>
    </div>
  )
}
