'use client'

import { usePathname } from 'next/navigation'
import { AdminMobileDrawer } from './mobile-drawer'
import { ThemeToggle } from '@/components/theme-toggle'

const titles: Record<string, string> = {
  '/admin': 'Overview',
  '/admin/orders': 'Orders',
  '/admin/rates': 'Rate Management',
  '/admin/wallets': 'Wallets',
  '/admin/conversions': 'Conversions',
  '/admin/assets': 'Assets & Rates',
  '/admin/kyc': 'KYC Reviews',
  '/admin/accounts': 'Payment Accounts',
  '/admin/signups': 'Sign-ups',
  '/admin/users': 'Users',
  '/admin/team': 'Team Management',
}

export function AdminTopbar({ user }: { user: { name: string; role: string; email?: string } }) {
  const pathname = usePathname()
  const title =
    Object.entries(titles).find(([key]) =>
      pathname === key || (key !== '/admin' && pathname.startsWith(key))
    )?.[1] ?? 'Admin'

  return (
    <header className="h-16 flex items-center justify-between px-4 sm:px-6 border-b border-border bg-background sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <AdminMobileDrawer role={user.role} user={{ name: user.name, email: user.email ?? '' }} />
        <h1 className="text-foreground font-semibold text-base">{title}</h1>
      </div>
      <div className="flex items-center gap-3">
        <ThemeToggle />
        <span className="hidden sm:inline text-xs text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded capitalize">
          {user.role.replace('_', ' ')}
        </span>
        <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary text-xs font-bold shrink-0">
          {user.name.charAt(0).toUpperCase()}
        </div>
      </div>
    </header>
  )
}
