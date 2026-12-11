'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'

export function Preloader() {
  const [visible, setVisible] = useState(false)
  const [fadeOut, setFadeOut] = useState(false)

  useEffect(() => {
    // Only show once per browser session
    if (sessionStorage.getItem('eezzytrade_loaded')) {
      return
    }
    sessionStorage.setItem('eezzytrade_loaded', '1')
    setVisible(true)

    const fadeTimer = setTimeout(() => setFadeOut(true), 1800)
    const hideTimer = setTimeout(() => setVisible(false), 2400)
    return () => {
      clearTimeout(fadeTimer)
      clearTimeout(hideTimer)
    }
  }, [])

  if (!visible) return null

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-background"
      style={{
        transition: 'opacity 0.6s cubic-bezier(0.4,0,0.2,1)',
        opacity: fadeOut ? 0 : 1,
        pointerEvents: fadeOut ? 'none' : 'all',
      }}
    >
      <div
        style={{
          animation: 'preloader-pulse 1.2s ease-in-out infinite',
        }}
      >
        <Image
          src="/eezzy-logo.png"
          alt="EezzyTrade"
          width={80}
          height={80}
          priority
          className="select-none"
        />
      </div>
      <style>{`
        @keyframes preloader-pulse {
          0%, 100% { transform: scale(1); opacity: 0.9; }
          50% { transform: scale(1.08); opacity: 1; }
        }
      `}</style>
    </div>
  )
}
