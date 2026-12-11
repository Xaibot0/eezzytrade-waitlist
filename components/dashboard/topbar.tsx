'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { DashboardMobileDrawer } from './mobile-drawer'
import { ThemeToggle } from '@/components/theme-toggle'

const titles: Record<string, string> = {
  '/dashboard': 'Overview',
  '/dashboard/buy': 'Buy Crypto',
  '/dashboard/sell': 'Sell Crypto',
  '/dashboard/orders': 'My Orders',
  '/dashboard/profile': 'Profile & Settings',
}

export function DashboardTopbar({ user }: { user: { name: string; email: string; image?: string | null } }) {
  const pathname = usePathname()
  const title = Object.entries(titles).find(([key]) => pathname === key || (key !== '/dashboard' && pathname.startsWith(key)))?.[1] ?? 'Dashboard'

  return (
    <header className="h-16 flex items-center justify-between px-4 sm:px-6 border-b border-border bg-background sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <DashboardMobileDrawer user={{ name: user.name, email: user.email, image: user.image ?? null }} />
        <h1 className="text-foreground font-semibold text-base">{title}</h1>
      </div>
      <div className="flex items-center gap-3">
        <ThemeToggle />
        <Link
          href="/dashboard/buy"
          className="hidden sm:inline-flex items-center gap-1.5 bg-primary text-primary-foreground text-xs font-semibold px-4 py-2 rounded-md hover:opacity-90 transition-opacity"
        >
          + New Trade
        </Link>
        <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary text-xs font-bold shrink-0">
          {user.name.charAt(0).toUpperCase()}
        </div>
      </div>
    </header>
  )
}
