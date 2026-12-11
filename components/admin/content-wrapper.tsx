'use client'

import { useEffect, useState } from 'react'

const PREF_KEY = 'admin_nav_mode'

export function AdminContentWrapper({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<'sidebar' | 'dock'>('sidebar')

  useEffect(() => {
    const read = () => {
      const saved = localStorage.getItem(PREF_KEY)
      if (saved === 'dock' || saved === 'sidebar') setMode(saved)
    }
    read()
    // Re-check whenever storage changes (e.g. toggle in sidebar component)
    window.addEventListener('storage', read)
    // Also poll on a short interval to catch same-tab toggles
    const id = setInterval(read, 300)
    return () => { window.removeEventListener('storage', read); clearInterval(id) }
  }, [])

  return (
    <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${mode === 'dock' ? 'lg:ml-0' : 'lg:ml-72'}`}>
      {children}
    </div>
  )
}
