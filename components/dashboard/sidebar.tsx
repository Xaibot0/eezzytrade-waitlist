'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'

const nav = [
  { href: '/dashboard',         label: 'Overview',             icon: GridIcon },
  { href: '/dashboard/buy',     label: 'Buy Crypto',           icon: ArrowDownIcon },
  { href: '/dashboard/sell',    label: 'Sell Crypto',          icon: ArrowUpIcon },
  { href: '/dashboard/convert', label: 'Convert',              icon: ConvertIcon },
  { href: '/dashboard/orders',  label: 'My Orders',            icon: ListIcon },
  { href: '/dashboard/kyc',     label: 'Identity Verification',icon: ShieldCheckIcon },
  { href: '/dashboard/support', label: 'Support',              icon: SupportIcon },
  { href: '/dashboard/profile', label: 'Profile & Settings',   icon: UserIcon },
]

const PREF_KEY = 'dashboard_nav_mode'

// ─── Main export ──────────────────────────────────────────────────────────────

export function DashboardSidebar({ user }: { user: { name: string; email: string; image: string | null } }) {
  const [mode, setMode] = useState<'sidebar' | 'dock'>('sidebar')
  const [mounted, setMounted] = useState(false)
  const router = useRouter()

  useEffect(() => {
    const saved = localStorage.getItem(PREF_KEY)
    if (saved === 'dock' || saved === 'sidebar') setMode(saved)
    setMounted(true)
  }, [])

  const toggleMode = () => {
    const next = mode === 'sidebar' ? 'dock' : 'sidebar'
    setMode(next)
    localStorage.setItem(PREF_KEY, next)
  }

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/sign-out', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
    } catch {}
    // Clear the session cookie client-side as a fallback
    document.cookie = 'better-auth.session_token=; Max-Age=0; path=/'
    document.cookie = '__Secure-better-auth.session_token=; Max-Age=0; path=/'
    window.location.href = '/sign-in'
  }

  if (!mounted) return null

  if (mode === 'dock') {
    return <DashboardDock user={user} onToggle={toggleMode} onSignOut={handleSignOut} />
  }

  return <DashboardSidebarPanel user={user} onToggle={toggleMode} onSignOut={handleSignOut} />
}

// ─── Spacious Sidebar ─────────────────────────────────────────────────────────

function DashboardSidebarPanel({
  user, onToggle, onSignOut,
}: {
  user: { name: string; email: string; image: string | null }
  onToggle: () => void
  onSignOut: () => void
}) {
  const pathname = usePathname()

  return (
    <aside className="fixed left-0 top-0 bottom-0 w-72 bg-sidebar border-r border-sidebar-border flex flex-col z-40 hidden lg:flex">
      {/* Logo */}
      <div className="h-20 flex items-center justify-between px-6 border-b border-sidebar-border shrink-0">
        <Link href="/dashboard" className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
            <Image src="/eezzy-logo.png" alt="EezzyTrade" width={22} height={22} />
          </div>
          <div>
            <span className="text-foreground font-semibold text-[15px] tracking-tight block">EezzyTrade</span>
            <span className="text-muted-foreground text-xs">Dashboard</span>
          </div>
        </Link>
        <button
          type="button"
          onClick={onToggle}
          title="Switch to dock mode"
          className="p-2 rounded-lg text-muted-foreground/60 hover:text-primary hover:bg-primary/10 transition-all duration-200"
        >
          <DockIcon className="w-4 h-4" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-6 px-4 space-y-1 overflow-y-auto">
        <p className="text-muted-foreground/40 text-[10px] uppercase tracking-widest font-medium px-3 mb-3">Navigation</p>
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-4 px-4 py-3.5 rounded-xl text-[13px] font-medium transition-all duration-150 group ${
                active
                  ? 'bg-primary/12 text-primary shadow-[inset_0_0_0_1px_rgba(245,166,35,0.15)]'
                  : 'text-muted-foreground hover:text-foreground hover:bg-accent'
              }`}
            >
              <span className={`w-5 h-5 shrink-0 transition-transform duration-150 ${active ? '' : 'group-hover:scale-110'}`}>
                <Icon className="w-5 h-5" />
              </span>
              {label}
              {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#F5A623] shrink-0" />}
            </Link>
          )
        })}
      </nav>

      {/* User / sign out */}
      <div className="border-t border-sidebar-border p-5 shrink-0">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary text-sm font-bold shrink-0">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-foreground text-[13px] font-medium truncate">{user.name}</p>
            <p className="text-muted-foreground text-xs truncate">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-3 px-4 py-3 text-sm text-muted-foreground hover:text-[#ef4444] hover:bg-destructive/5 rounded-xl transition-all duration-150"
        >
          <LogOutIcon className="w-4 h-4 shrink-0" />
          Sign out
        </button>
      </div>
    </aside>
  )
}

// ─── Mac-style Dock ───────────────────────────────────────────────────────────

function DashboardDock({
  user, onToggle, onSignOut,
}: {
  user: { name: string; email: string; image: string | null }
  onToggle: () => void
  onSignOut: () => void
}) {
  const pathname = usePathname()
  const [expanded, setExpanded] = useState(false)
  const [mouseX, setMouseX] = useState<number | null>(null)
  const dockRef = useRef<HTMLDivElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const show = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current)
    setExpanded(true)
  }
  const scheduleHide = () => {
    hideTimer.current = setTimeout(() => { setExpanded(false); setMouseX(null) }, 400)
  }

  const dockItems = [
    ...nav.map(({ href, label, icon }) => ({ href, label, Icon: icon, type: 'nav' as const })),
    { href: null, label: 'Sign out', Icon: LogOutIcon, type: 'signout' as const },
    { href: null, label: 'Sidebar', Icon: SidebarIcon, type: 'toggle' as const },
  ]

  const ICON_BASE = 46
  const ICON_MAX  = 72
  const SPREAD    = 120

  function getIconSize(index: number): number {
    if (!expanded || mouseX === null || !dockRef.current) return ICON_BASE
    const els = dockRef.current.querySelectorAll('[data-dock-item]')
    const el = els[index] as HTMLElement | undefined
    if (!el) return ICON_BASE
    const rect = el.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const dist = Math.abs(mouseX - cx)
    if (dist > SPREAD) return ICON_BASE
    const t = 1 - dist / SPREAD
    return ICON_BASE + (ICON_MAX - ICON_BASE) * Math.pow(t, 1.6)
  }

  return (
    <div
      ref={wrapperRef}
      onMouseEnter={show}
      onMouseLeave={scheduleHide}
      className="fixed bottom-0 left-0 right-0 z-50 hidden lg:flex flex-col items-center justify-end"
      style={{ height: expanded ? '160px' : '20px' }}
    >
      {/* Always-visible peek bar */}
      <div
        className={`absolute bottom-0 left-1/2 -translate-x-1/2 transition-all duration-300 ease-out ${
          expanded ? 'opacity-0 pointer-events-none scale-95' : 'opacity-100'
        }`}
      >
        <div className="flex items-center gap-1 bg-card/70 backdrop-blur-md border border-border rounded-t-xl px-4 py-1.5">
          {nav.slice(0, 6).map(({ href, label }) => {
            const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
            return (
              <div
                key={href}
                className={`w-2 h-2 rounded-full transition-colors ${active ? 'bg-[#F5A623]' : 'bg-[#333]'}`}
                title={label}
              />
            )
          })}
          <div className="w-px h-3 bg-border mx-1" />
          <span className="text-muted-foreground/60 text-[9px] uppercase tracking-widest font-medium">dock</span>
        </div>
      </div>

      {/* Full expanded dock */}
      <div
        ref={dockRef}
        onMouseMove={(e) => setMouseX(e.clientX)}
        onMouseLeave={() => setMouseX(null)}
        className={`transition-all duration-300 ease-out pb-3 ${
          expanded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'
        }`}
      >
        {/* User pill above dock */}
        <div className={`flex justify-center mb-2 transition-all duration-200 ${expanded ? 'opacity-100' : 'opacity-0'}`}>
          <div className="flex items-center gap-2 bg-card/80 backdrop-blur-md border border-border rounded-full px-3 py-1">
            <div className="w-4 h-4 rounded-full bg-primary/20 flex items-center justify-center text-primary text-[9px] font-bold shrink-0">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <span className="text-muted-foreground text-[11px] truncate max-w-[160px]">{user.name}</span>
          </div>
        </div>

        {/* Icon row */}
        <div className="flex items-end gap-1.5 bg-card/85 backdrop-blur-2xl border border-border rounded-2xl px-3 py-2.5 shadow-2xl shadow-black/30">
          {dockItems.map((item, i) => {
            const isActive = item.type === 'nav' && item.href
              ? (pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href)))
              : false
            const size = getIconSize(i)

            if (item.type === 'signout') {
              return (
                <div key="so-group" className="flex items-end gap-1.5">
                  <div className="w-px bg-border mx-1 self-stretch" />
                  <DockItem index={i} label={item.label} size={size} active={false} danger onClick={onSignOut}>
                    <item.Icon className="w-5 h-5" />
                  </DockItem>
                </div>
              )
            }

            if (item.type === 'toggle') {
              return (
                <DockItem key="toggle" index={i} label={item.label} size={size} active={false} accent onClick={onToggle}>
                  <item.Icon className="w-5 h-5" />
                </DockItem>
              )
            }

            return (
              <DockItem
                key={item.href}
                index={i}
                label={item.label}
                size={size}
                active={isActive}
                onClick={() => { window.location.href = item.href! }}
              >
                <item.Icon className="w-5 h-5" />
              </DockItem>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ─── Dock Item ────────────────────────────────────────────────────────────────

function DockItem({
  children, label, size, active, danger, accent, onClick, index: _index,
}: {
  children: React.ReactNode
  label: string
  size: number
  active: boolean
  danger?: boolean
  accent?: boolean
  onClick?: () => void
  index: number
}) {
  const [showTooltip, setShowTooltip] = useState(false)

  const bg = danger
    ? 'bg-destructive/10 hover:bg-destructive/15 border-destructive/20'
    : accent
      ? 'bg-primary/10 hover:bg-primary/20 border-primary/20'
      : active
        ? 'bg-primary/15 border-primary/30'
        : 'bg-secondary hover:bg-accent border-border'

  const iconColor = danger
    ? 'text-[#ef4444]'
    : accent
      ? 'text-primary'
      : active
        ? 'text-primary'
        : 'text-muted-foreground hover:text-foreground'

  return (
    <div
      data-dock-item
      className="relative flex flex-col items-center"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      {showTooltip && (
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-secondary border border-border text-foreground text-[11px] font-medium px-2.5 py-1.5 rounded-lg whitespace-nowrap pointer-events-none shadow-xl z-10">
          {label}
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-[#2a2a2a]" />
        </div>
      )}
      <button
        type="button"
        onClick={onClick}
        tabIndex={-1}
        className={`rounded-2xl border flex items-center justify-center cursor-pointer transition-[width,height,background] duration-100 ${bg} ${iconColor}`}
        style={{ width: size, height: size }}
      >
        {children}
      </button>
      {active && <div className="mt-1 w-1 h-1 rounded-full bg-[#F5A623]" />}
    </div>
  )
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function DockIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M3 20h18M5 20V10m4 10V4m4 16v-7m4 7V8" /></svg>
}
function SidebarIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><rect x="3" y="3" width="18" height="18" rx="2" /><path strokeLinecap="round" strokeLinejoin="round" d="M9 3v18" /></svg>
}
function GridIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
}
function ArrowDownIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 13.5L12 21m0 0l-7.5-7.5M12 21V3"/></svg>
}
function ArrowUpIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5L12 3m0 0l7.5 7.5M12 3v18"/></svg>
}
function ListIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM3.75 12h.007v.008H3.75V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 5.25h.007v.008H3.75v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"/></svg>
}
function UserIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"/></svg>
}
function ShieldCheckIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"/></svg>
}
function SupportIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M8.625 9.75a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 01.778-.332 48.294 48.294 0 005.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z"/></svg>
}
function LogOutIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75"/></svg>
}
function ConvertIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" /></svg>
}
