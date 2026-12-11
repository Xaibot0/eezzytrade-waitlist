'use server'

import { requireAdminAuth } from '@/lib/utils-auth'
import { redirect } from 'next/navigation'
import { getReconciliationStats, getCompanyBalances } from '@/app/actions/reconciliation'
import { getAssetsWithRates } from '@/app/actions/orders'
import { ReconciliationDashboard } from '@/components/admin/reconciliation-dashboard'

export default async function ReconciliationPage() {
  const user = await requireAdminAuth()
  const role = (user as { role?: string }).role ?? ''
  if (!['reconciliation_admin', 'admin', 'super_admin', 'payments_admin'].includes(role)) redirect('/admin')
  const readOnly = role === 'payments_admin'

  const [stats, balances, assets] = await Promise.all([
    getReconciliationStats(),
    getCompanyBalances(),
    getAssetsWithRates(),
  ])

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Reconciliation</h2>
          <p className="text-muted-foreground text-sm mt-1">
            Track company balances, trade stats and financial position in real time.
          </p>
        </div>
        {readOnly && (
          <span className="text-xs px-2.5 py-1 rounded-md border border-[#f97316]/20 bg-[#f97316]/10 text-[#f97316]">
            View only
          </span>
        )}
      </div>
      <ReconciliationDashboard
        stats={stats}
        balances={balances}
        activeAssets={assets.map(a => ({ id: a.id, symbol: a.symbol }))}
        readOnly={readOnly}
      />
    </div>
  )
}
