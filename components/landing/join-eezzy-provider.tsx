'use client'

import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { AccessRequestModal } from './access-request-modal'

interface JoinEezzyContextValue {
  openJoinModal: () => void
}

const JoinEezzyContext = createContext<JoinEezzyContextValue | null>(null)

export function JoinEezzyProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const openJoinModal = useCallback(() => setOpen(true), [])
  const value = useMemo(() => ({ openJoinModal }), [openJoinModal])

  return (
    <JoinEezzyContext.Provider value={value}>
      {children}
      <AccessRequestModal open={open} onClose={() => setOpen(false)} />
    </JoinEezzyContext.Provider>
  )
}

export function useJoinEezzy() {
  const context = useContext(JoinEezzyContext)
  if (!context) throw new Error('useJoinEezzy must be used inside JoinEezzyProvider')
  return context
}

export function JoinEezzyButton({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  const { openJoinModal } = useJoinEezzy()
  return (
    <button type="button" onClick={openJoinModal} aria-haspopup="dialog" className={className}>
      {children}
    </button>
  )
}
