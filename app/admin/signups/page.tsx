import { getAccessRequests } from '@/app/actions/admin-access-requests'
import { AccessRequestList } from '@/components/admin/access-request-list'

export const dynamic = 'force-dynamic'

export default async function AdminSignupsPage() {
  const requests = await getAccessRequests()

  return (
    <div className="max-w-4xl flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Sign-ups</h2>
        <p className="text-muted-foreground text-sm mt-1">
          {requests.length === 1 ? '1 access request' : `${requests.length} access requests`} from the landing page.
        </p>
      </div>
      <AccessRequestList requests={requests} />
    </div>
  )
}
