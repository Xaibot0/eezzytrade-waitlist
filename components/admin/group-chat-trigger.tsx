'use client'

import { useState, useEffect, useRef } from 'react'
import { AdminGroupChatPanel } from './group-chat'
import { getPusherClient, PUSHER_CHANNELS, PUSHER_EVENTS } from '@/lib/pusher'
import type { AdminGroupChat } from '@/lib/db/schema'

export function AdminGroupChatTrigger({
  userId,
  userName,
  userRole,
}: {
  userId: string
  userName: string
  userRole: string
}) {
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const openRef = useRef(open)
  openRef.current = open

  // Subscribe to Pusher while closed — increment unread badge on messages from others
  useEffect(() => {
    const pusher = getPusherClient()
    if (!pusher) return
    const channel = pusher.subscribe(PUSHER_CHANNELS.adminGroupChat)

    channel.bind(PUSHER_EVENTS.newGroupMessage, (data: AdminGroupChat) => {
      // Only show badge when panel is closed and the sender is someone else
      if (!openRef.current && data.senderId !== userId) {
        setUnread((n) => n + 1)
      }
    })

    return () => {
      channel.unbind_all()
      pusher.unsubscribe(PUSHER_CHANNELS.adminGroupChat)
    }
  }, [userId])

  const handleOpen = () => {
    setOpen(true)
    setUnread(0)
  }

  const handleClose = () => {
    setOpen(false)
  }

  const handleUnreadChange = (count: number | ((prev: number) => number)) => {
    // When panel is open it resets to 0; ignore increments from Pusher while open
    if (typeof count === 'function') return
    setUnread(count)
  }

  return (
    <>
      {/* Floating chat toggle button — hidden while panel is open */}
      {!open && (
        <button
          type="button"
          onClick={handleOpen}
          className="fixed bottom-6 right-6 z-40 w-12 h-12 rounded-2xl bg-card border border-border flex items-center justify-center shadow-xl shadow-black/40 hover:border-[#F5A623]/40 hover:bg-[#F5A623]/10 transition-all duration-200 group"
          title="Team chat"
        >
          <ChatIcon className="w-5 h-5 text-muted-foreground group-hover:text-[#F5A623] transition-colors" />
          {unread > 0 && (
            <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#F5A623] text-[#080808] text-[10px] font-bold flex items-center justify-center shadow-lg">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <AdminGroupChatPanel
          currentUserId={userId}
          currentUserName={userName}
          currentUserRole={userRole}
          onClose={handleClose}
          onUnreadChange={handleUnreadChange}
        />
      )}
    </>
  )
}

function ChatIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 01-.825-.242m9.345-8.334a2.126 2.126 0 00-.476-.095 48.64 48.64 0 00-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0011.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
    </svg>
  )
}
