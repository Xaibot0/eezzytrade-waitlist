import { requireRole } from '@/lib/utils-auth'
import { getAdminDepositWallets } from '@/app/actions/admin-wallets'
import { getActiveAssets } from '@/app/actions/admin'
import { DepositWalletsManager } from '@/components/admin/deposit-wallets-manager'

export default async function AdminWalletsPage() {
  await requireRole(['admin', 'super_admin'])

  const [wallets, allAssets] = await Promise.all([
    getAdminDepositWallets(),
    getActiveAssets(),
  ])

  return (
    <div className="max-w-3xl">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-white">Deposit Wallets</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Manage receiving wallets for each asset. Users see these when placing sell orders.
        </p>
      </div>
      <DepositWalletsManager wallets={wallets} assets={allAssets} />
    </div>
  )
}
