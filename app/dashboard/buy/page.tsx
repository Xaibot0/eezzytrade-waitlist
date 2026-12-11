import { getAssetsWithRates, getActiveAdminPaymentAccounts } from '@/app/actions/orders'
import { getSavedWallets } from '@/app/actions/wallets'
import { getUserKycStatus } from '@/app/actions/kyc'
import { requireAuth } from '@/lib/utils-auth'
import { BuyForm } from '@/components/dashboard/buy-form'
import { KycGate } from '@/components/dashboard/kyc-gate'
import type { KycStatus } from '@/lib/db/schema'

export default async function BuyPage() {
  const [assetsWithRates, paymentAccounts, savedWallets, kycSubmission, currentUser] = await Promise.all([
    getAssetsWithRates(),
    getActiveAdminPaymentAccounts(),
    getSavedWallets(),
    getUserKycStatus(),
    requireAuth(),
  ])

  const kycStatus = (kycSubmission?.status ?? (currentUser as { kycStatus?: string }).kycStatus ?? 'not_submitted') as KycStatus

  return (
    <div className="max-w-xl">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-white">Buy Crypto</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Lock your rate, complete payment, and receive crypto to your wallet.
        </p>
      </div>
      <KycGate status={kycStatus}>
        <BuyForm
          assets={assetsWithRates.map(a => ({ ...a, currency: a.currency ?? 'GHS' }))}
          paymentAccounts={paymentAccounts}
          savedWallets={savedWallets}
        />
      </KycGate>
    </div>
  )
}
