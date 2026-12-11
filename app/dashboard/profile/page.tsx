import { requireAuth } from '@/lib/utils-auth'
import { getUserPaymentMethods } from '@/app/actions/orders'
import { getSavedWallets } from '@/app/actions/wallets'
import { ProfileSettings } from '@/components/dashboard/profile-settings'
import { TwoFactorSettings } from '@/components/dashboard/two-factor-settings'
import { SavedWalletsSettings } from '@/components/dashboard/saved-wallets-settings'
import { PasswordUpdateSettings } from '@/components/dashboard/password-update-settings'

export default async function ProfilePage() {
  const user = await requireAuth()
  const [paymentMethods, savedWallets] = await Promise.all([
    getUserPaymentMethods(),
    getSavedWallets(),
  ])

  return (
    <div className="max-w-2xl">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-white">Profile & Settings</h2>
        <p className="text-muted-foreground text-sm mt-1">Manage your account and payment methods.</p>
      </div>
      <div className="space-y-6">
        <ProfileSettings user={{ id: user.id, name: user.name, email: user.email }} paymentMethods={paymentMethods} />
        <SavedWalletsSettings wallets={savedWallets} />
        <PasswordUpdateSettings twoFactorEnabled={!!(user as { twoFactorEnabled?: boolean }).twoFactorEnabled} />
        <TwoFactorSettings twoFactorEnabled={!!(user as { twoFactorEnabled?: boolean }).twoFactorEnabled} />
      </div>
    </div>
  )
}
