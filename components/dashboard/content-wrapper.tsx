'use client'

import { useState, useEffect } from 'react'

export function DashboardContentWrapper({ children }: { children: React.ReactNode }) {
  const [isDock, setIsDock] = useState(false)

  useEffect(() => {
    const check = () => setIsDock(localStorage.getItem('dashboard_nav_mode') === 'dock')
    check()
    window.addEventListener('storage', check)
    const id = setInterval(check, 300)
    return () => { clearInterval(id); window.removeEventListener('storage', check) }
  }, [])

  return (
    <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${isDock ? 'lg:ml-0' : 'lg:ml-72'}`}>
      {isDock ? (
        // Dock mode: full width is now available — center content with a max-width
        // and add bottom padding so the dock bar never clips page content.
        <div className="flex-1 flex flex-col w-full max-w-7xl mx-auto px-4 sm:px-8 pb-28">
          {children}
        </div>
      ) : (
        <>{children}</>
      )}
    </div>
  )
}
