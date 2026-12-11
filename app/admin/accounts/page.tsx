import { getAdminPaymentAccounts } from '@/app/actions/admin'
import { getSession } from '@/lib/utils-auth'
import { AccountsManager } from '@/components/admin/accounts-manager'

export default async function AdminAccountsPage() {
  const [accounts, session] = await Promise.all([getAdminPaymentAccounts(), getSession()])
  const role = (session?.user as { role?: string } | undefined)?.role ?? ''
  const readOnly = role === 'payments_admin'
  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Payment Accounts</h2>
          <p className="text-muted-foreground text-sm mt-1">
            Bank and mobile money accounts displayed to customers when they place buy orders.
          </p>
        </div>
        {readOnly && (
          <span className="text-xs px-2.5 py-1 rounded-md border border-[#f97316]/20 bg-[#f97316]/10 text-[#f97316]">
            View only
          </span>
        )}
      </div>
      <AccountsManager accounts={accounts} readOnly={readOnly} />
    </div>
  )
}
