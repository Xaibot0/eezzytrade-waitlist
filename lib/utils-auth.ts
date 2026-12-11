import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { eq } from 'drizzle-orm'
import type { UserRole } from '@/lib/db/schema'
import { db, pool } from '@/lib/db'
import { user as userTable } from '@/lib/db/schema'

const ADMIN_ROLES: UserRole[] = ['admin', 'super_admin', 'support', 'kyc_validator', 'reconciliation_admin', 'payments_admin']

export async function getSession() {
  return auth.api.getSession({ headers: await headers() })
}

export async function getUserId() {
  const session = await getSession()
  if (!session?.user) throw new Error('Unauthorized')
  return session.user.id
}

export async function requireAuth(redirectTo = '/sign-in') {
  const session = await getSession()
  if (!session?.user) redirect(redirectTo)
  return session.user
}

export async function requireRole(roles: UserRole[], redirectTo = '/dashboard') {
  const sessionUser = await requireAuth()

  // For admin roles: always do a fresh DB lookup so a stale/forged session token
  // cannot grant elevated access, and verify ADMIN_PROMOTION_SECRET is present.
  const isAdminRole = roles.some(r => ADMIN_ROLES.includes(r))
  if (isAdminRole) {
    const secret = process.env.ADMIN_PROMOTION_SECRET
    if (!secret || secret.trim().length < 16) {
      console.error('[admin] ADMIN_PROMOTION_SECRET missing or too short — access denied')
      redirect(redirectTo)
    }

    // Fresh DB role read — do not trust the JWT role for admin actions
    const [dbUser] = await db
      .select({ id: userTable.id, role: userTable.role, banned: userTable.banned })
      .from(userTable)
      .where(eq(userTable.id, sessionUser.id))
      .limit(1)

    if (!dbUser || !roles.includes(dbUser.role as UserRole) || dbUser.banned) {
      redirect(redirectTo)
    }

    return { ...sessionUser, role: dbUser.role } as typeof sessionUser
  }

  // For non-admin roles, session check is sufficient
  const userRole = (sessionUser as { role?: string }).role as UserRole
  if (!roles.includes(userRole)) redirect(redirectTo)
  return sessionUser
}

// For money-routing changes (deposit accounts, wallet addresses): page-level
// 2FA enforcement can be bypassed by calling the server action directly, so
// re-check TOTP enrollment here against the database.
export async function requireSecureAdmin(roles: UserRole[]) {
  const adminUser = await requireRole(roles)
  const { rows } = await pool.query<{ twoFactorEnabled: boolean }>(
    `SELECT "twoFactorEnabled" FROM "user" WHERE id = $1 LIMIT 1`,
    [adminUser.id],
  )
  if (!rows[0]?.twoFactorEnabled) {
    throw new Error('Two-factor authentication is required for this action.')
  }
  return adminUser
}

export async function requireAdminAuth() {
  const session = await getSession()
  if (!session?.user) redirect('/admin/login')

  // ADMIN_PROMOTION_SECRET guard
  const secret = process.env.ADMIN_PROMOTION_SECRET
  if (!secret || secret.trim().length < 16) {
    console.error('[admin] ADMIN_PROMOTION_SECRET missing or too short — access denied')
    redirect('/admin/login')
  }

  // Fresh DB role + 2FA read — do not trust the JWT for page-level admin auth
  const { rows } = await pool.query<{ role: string; banned: boolean; twoFactorEnabled: boolean }>(
    `SELECT role, banned, "twoFactorEnabled" FROM "user" WHERE id = $1 LIMIT 1`,
    [session.user.id],
  )
  const dbUser = rows[0]

  if (!dbUser || !ADMIN_ROLES.includes(dbUser.role as UserRole) || dbUser.banned) {
    redirect('/admin/login')
  }

  // 2FA enforcement — every admin must have TOTP enabled.
  // Exempt the settings page so they can enroll without being stuck in a redirect loop.
  const hdrs = await headers()
  const pathname = hdrs.get('x-pathname') ?? hdrs.get('next-url') ?? ''
  const isSettingsPage = pathname.startsWith('/admin/settings')
  if (!dbUser.twoFactorEnabled && !isSettingsPage) {
    redirect('/admin/settings?setup2fa=1')
  }

  return { ...session.user, role: dbUser.role, twoFactorEnabled: dbUser.twoFactorEnabled } as typeof session.user
}

export function isAdmin(role: string) {
  return ['admin', 'super_admin'].includes(role)
}

export function isSupport(role: string) {
  return ['support', 'admin', 'super_admin'].includes(role)
}

export function isSuperAdmin(role: string) {
  return role === 'super_admin'
}
