import { getActiveConversionConfigs, getAssetsForCustomConversion } from '@/app/actions/conversions'
import { getUserKycStatus } from '@/app/actions/kyc'
import { requireAuth } from '@/lib/utils-auth'
import { ConversionForm } from '@/components/dashboard/conversion-form'
import { KycGate } from '@/components/dashboard/kyc-gate'
import type { KycStatus } from '@/lib/db/schema'

export const dynamic = 'force-dynamic'

export default async function ConvertPage() {
  const [configs, { assets: customAssets, defaultSpread }, kycSubmission, currentUser] = await Promise.all([
    getActiveConversionConfigs(),
    getAssetsForCustomConversion(),
    getUserKycStatus(),
    requireAuth(),
  ])

  const kycStatus = (
    kycSubmission?.status ?? (currentUser as { kycStatus?: string }).kycStatus ?? 'not_submitted'
  ) as KycStatus

  return (
    <div className="max-w-xl">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-foreground">Convert Crypto</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Swap one asset for another at live rates. The spread is built into the quoted price — no separate fees.
        </p>
      </div>
      <KycGate status={kycStatus}>
        <div className="border border-border rounded-xl bg-card p-6">
          <ConversionForm
            configs={configs}
            customAssets={customAssets}
            defaultSpread={defaultSpread}
          />
        </div>
      </KycGate>
    </div>
  )
}
