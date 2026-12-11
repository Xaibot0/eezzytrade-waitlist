import { requireRole } from '@/lib/utils-auth'
import { getAllConversionConfigs, getAllConversions, getConversionGlobals } from '@/app/actions/conversions'
import { ConversionConfigManager } from '@/components/admin/conversion-config-manager'
import { ConversionRequestsTable } from '@/components/admin/conversion-requests-table'

export const dynamic = 'force-dynamic'

export default async function AdminConversionsPage() {
  const actor = await requireRole(['admin', 'super_admin', 'payments_admin'])
  const isSuperAdmin = (actor as { role?: string }).role === 'super_admin'

  // Config management is super_admin only — payments_admin only sees requests
  const [requests, configs, globals] = await Promise.all([
    getAllConversions(),
    isSuperAdmin ? getAllConversionConfigs() : Promise.resolve([]),
    isSuperAdmin ? getConversionGlobals() : Promise.resolve(null),
  ])

  return (
    <div className="max-w-5xl space-y-10">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Conversions</h2>
        <p className="text-muted-foreground text-sm mt-1">
          {isSuperAdmin
            ? 'Manage conversion pairs, rates, and review incoming user conversion requests with payment proof.'
            : 'Review and process incoming user conversion requests.'}
        </p>
      </div>
      <ConversionRequestsTable requests={requests} />
      {isSuperAdmin && globals && (
        <div>
          <h3 className="text-lg font-semibold text-foreground mb-4">Conversion Pair Config</h3>
          <ConversionConfigManager configs={configs} globals={globals} />
        </div>
      )}
    </div>
  )
}
