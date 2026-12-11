import { getAllUsers } from '@/app/actions/admin'
import { UsersManager } from '@/components/admin/users-manager'
import { getSession } from '@/lib/utils-auth'

export default async function AdminUsersPage() {
  const [users, session] = await Promise.all([
    getAllUsers(),
    getSession(),
  ])

  const isSuperAdmin = (session?.user as { role?: string } | undefined)?.role === 'super_admin'

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Users</h2>
        <p className="text-muted-foreground text-sm mt-1">{users.length} registered customers.</p>
      </div>
      <UsersManager users={users} isSuperAdmin={isSuperAdmin} />
    </div>
  )
}
