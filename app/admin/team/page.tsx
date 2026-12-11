import { getTeamMembersWithLastLogin, getPendingInvites } from '@/app/actions/admin'
import { TeamManager } from '@/components/admin/team-manager'

export default async function AdminTeamPage() {
  const [members, pendingInvites] = await Promise.all([getTeamMembersWithLastLogin(), getPendingInvites()])
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Team Management</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Invite team members via their <span className="text-white font-medium">@eezzygroup.com</span> email address.
        </p>
      </div>
      <TeamManager members={members} pendingInvites={pendingInvites} />
    </div>
  )
}
