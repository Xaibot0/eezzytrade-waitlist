'use client'

import { createContext, useContext, useEffect, useRef, useState } from 'react'

type Theme = 'dark' | 'light'

interface ThemeContextValue {
  theme: Theme
  toggle: () => void
  setTheme: (t: Theme) => void
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  toggle: () => {},
  setTheme: () => {},
})

export function useTheme() {
  return useContext(ThemeContext)
}

function resolveInitialTheme(): Theme {
  try {
    const stored = localStorage.getItem('eezzy_theme') as Theme | null
    if (stored === 'dark' || stored === 'light') return stored
  } catch {}
  return 'dark'
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Start with undefined — we read from DOM/localStorage on mount only
  const [theme, setThemeState] = useState<Theme | null>(null)
  const didMount = useRef(false)

  useEffect(() => {
    // On first mount: read stored/time-based preference and sync to <html>
    const resolved = resolveInitialTheme()
    const root = document.documentElement
    root.classList.remove('dark', 'light')
    root.classList.add(resolved)
    setThemeState(resolved)
    didMount.current = true
  }, [])

  const setTheme = (t: Theme) => {
    const root = document.documentElement
    root.classList.remove('dark', 'light')
    root.classList.add(t)
    setThemeState(t)
    try { localStorage.setItem('eezzy_theme', t) } catch {}
  }

  const toggle = () => setTheme(theme === 'dark' ? 'light' : 'dark')

  // Render with dark as fallback until mounted (SSR + first paint)
  const resolvedTheme = theme ?? 'dark'

  return (
    <ThemeContext.Provider value={{ theme: resolvedTheme, toggle, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}
