import { getAssetsWithRates, getUserPaymentMethods } from '@/app/actions/orders'
import { getAdminDepositWallets } from '@/app/actions/admin-wallets'
import { getUserKycStatus } from '@/app/actions/kyc'
import { requireAuth } from '@/lib/utils-auth'
import { SellForm } from '@/components/dashboard/sell-form'
import { KycGate } from '@/components/dashboard/kyc-gate'
import type { KycStatus } from '@/lib/db/schema'

export default async function SellPage() {
  const [assetsWithRates, paymentMethods, depositWallets, kycSubmission, currentUser] = await Promise.all([
    getAssetsWithRates(),
    getUserPaymentMethods(),
    getAdminDepositWallets(),
    getUserKycStatus(),
    requireAuth(),
  ])

  const kycStatus = (kycSubmission?.status ?? (currentUser as { kycStatus?: string }).kycStatus ?? 'not_submitted') as KycStatus

  // Build a map of assetId → deposit wallet address for quick lookup
  const depositWalletMap = Object.fromEntries(
    depositWallets.filter(w => w.isActive).map(w => [w.assetId, { address: w.address, network: w.network, label: w.label }])
  )

  // Only offer assets for which an admin has configured an active deposit wallet —
  // users can't sell a token if there's nowhere for admin to receive it.
  const sellableAssets = assetsWithRates.filter(a => depositWalletMap[a.id])

  return (
    <div className="max-w-xl">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-white">Sell Crypto</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Send us crypto and receive cash directly to your bank or mobile money.
        </p>
      </div>
      <KycGate status={kycStatus}>
        <SellForm
          assets={sellableAssets.map(a => ({ ...a, currency: a.currency ?? 'GHS' }))}
          paymentMethods={paymentMethods}
          depositWalletMap={depositWalletMap}
        />
      </KycGate>
    </div>
  )
}
