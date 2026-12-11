import { requireAdminAuth } from '@/lib/utils-auth'
import { AdminSidebar } from '@/components/admin/sidebar'
import { AdminTopbar } from '@/components/admin/topbar'
import { AdminContentWrapper } from '@/components/admin/content-wrapper'
import { AdminGroupChatTrigger } from '@/components/admin/group-chat-trigger'
import { InactivityGuard } from '@/components/admin/inactivity-guard'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminAuth()
  const role = (user as { role?: string }).role ?? 'support'

  return (
    <div className="min-h-screen bg-background flex">
      <AdminSidebar role={role} user={{ name: user.name, email: user.email }} />
      <AdminContentWrapper>
        <AdminTopbar user={{ name: user.name, role, email: user.email }} />
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </AdminContentWrapper>
      <AdminGroupChatTrigger
        userId={user.id}
        userName={user.name}
        userRole={role}
      />
      <InactivityGuard />
    </div>
  )
}
