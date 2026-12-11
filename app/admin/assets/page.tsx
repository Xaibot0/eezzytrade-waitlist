import { getAssetsWithRates } from '@/app/actions/admin'
import { getSession } from '@/lib/utils-auth'
import { AssetsManager } from '@/components/admin/assets-manager'

export default async function AdminAssetsPage() {
  const [assets, session] = await Promise.all([getAssetsWithRates(), getSession()])
  const role = (session?.user as { role?: string } | undefined)?.role ?? ''
  const readOnly = role === 'payments_admin'
  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Assets & Rates</h2>
          <p className="text-muted-foreground text-sm mt-1">
            Manage supported assets, buy/sell rates, and network fees — all in one place.
          </p>
        </div>
        {readOnly && (
          <span className="text-xs px-2.5 py-1 rounded-md border border-[#f97316]/20 bg-[#f97316]/10 text-[#f97316]">
            View only
          </span>
        )}
      </div>
      <AssetsManager assets={assets} readOnly={readOnly} />
    </div>
  )
}
