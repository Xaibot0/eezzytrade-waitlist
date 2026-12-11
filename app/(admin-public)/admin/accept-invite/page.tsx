import { redirect } from 'next/navigation'
import { getInviteByToken, acceptInvite } from '@/app/actions/admin'

export default async function AcceptInvitePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams
  if (!token) redirect('/admin/login')

  const invite = await getInviteByToken(token)
  if (!invite) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-sm text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h1 className="text-foreground text-xl font-bold">Invite Invalid or Expired</h1>
          <p className="text-muted-foreground text-sm">This invite link is no longer valid. Ask your admin to send a new one.</p>
          <a href="/admin/login" className="inline-block text-[#F5A623] text-sm hover:underline">Back to Admin Login</a>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-[#F5A623]/10 border border-[#F5A623]/20 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6 text-[#F5A623]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
            </svg>
          </div>
          <div>
            <h1 className="text-foreground text-xl font-bold">You&apos;ve been invited</h1>
            <p className="text-muted-foreground text-sm mt-1">
              You&apos;re invited to join EezzyTrade as <span className="text-foreground capitalize">{invite.role.replace('_', ' ')}</span>.
            </p>
          </div>
        </div>

        {/* Invite card */}
        <div className="bg-card border border-border rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Invited email</span>
            <span className="text-foreground font-mono">{invite.email}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Role</span>
            <span className="text-[#F5A623] capitalize font-medium">{invite.role.replace('_', ' ')}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Expires</span>
            <span className="text-foreground">{new Date(invite.expiresAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
          </div>
        </div>

        {/* Instructions */}
        <div className="bg-sidebar border border-border rounded-lg p-4 space-y-2">
          <p className="text-foreground text-sm font-medium">How to accept this invite</p>
          <ol className="text-muted-foreground text-xs space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>Register a new account at <a href="/sign-up" className="text-[#F5A623] hover:underline">/sign-up</a> using <span className="text-foreground font-mono">{invite.email}</span></li>
            <li>Return to this page after registering</li>
            <li>Click &quot;Activate my account&quot; below</li>
          </ol>
        </div>

        <AcceptInviteButton token={token} />

        <p className="text-center text-muted-foreground/60 text-xs">
          Already registered?{' '}
          <a href={`/admin/accept-invite?token=${token}`} className="text-muted-foreground hover:text-foreground">
            Click Activate below
          </a>
        </p>
      </div>
    </div>
  )
}

// Client button for the server action
function AcceptInviteButton({ token }: { token: string }) {
  return (
    <form action={async () => {
      'use server'
      await acceptInvite(token)
      redirect('/admin/login?activated=1')
    }}>
      <button
        type="submit"
        className="w-full py-3 bg-[#F5A623] text-[#080808] font-semibold rounded-md text-sm hover:bg-[#d9921e] transition-colors"
      >
        Activate my account
      </button>
    </form>
  )
}
