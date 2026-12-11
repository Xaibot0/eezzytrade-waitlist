import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { inArray } from 'drizzle-orm'

export const TRADE_ALERT_ROLES = ['payments_admin', 'admin', 'super_admin']
export const SUPPORT_ALERT_ROLES = ['support', 'admin', 'super_admin']

/** Emails of every staff member holding one of `roles`, plus the shared ADMIN_EMAIL inbox, de-duplicated. */
export async function getAdminAlertRecipients(roles: string[]): Promise<string[]> {
  const rows = await db.select({ email: user.email }).from(user).where(inArray(user.role, roles))
  const emails = new Set<string>()
  for (const r of rows) if (r.email) emails.add(r.email.toLowerCase())
  if (process.env.ADMIN_EMAIL) emails.add(process.env.ADMIN_EMAIL.toLowerCase())
  return [...emails]
}
