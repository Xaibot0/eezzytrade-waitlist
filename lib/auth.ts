import { betterAuth } from 'better-auth'
import { twoFactor, emailOTP } from 'better-auth/plugins'
import { pool, db } from '@/lib/db'
import { adminLoginHistory } from '@/lib/db/schema'
import { sendWelcomeEmail, sendAdminNewUserAlert, sendOtpEmail } from '@/lib/email'
import { randomUUID } from 'crypto'

const ADMIN_ROLES = ['support', 'kyc_validator', 'reconciliation_admin', 'admin', 'super_admin']

export const auth = betterAuth({
  appName: 'EezzyTrade',
  database: pool,
  baseURL:
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : process.env.V0_RUNTIME_URL ??
          'http://localhost:3000'),
  trustedOrigins: [
    // production domain — both www and bare
    'https://eezzytrade.co',
    'https://www.eezzytrade.co',
    // v0 preview iframes run on *.vercel.run
    'https://*.vercel.run',
    // local dev
    'http://localhost:3000',
    'http://localhost:3001',
    ...(process.env.V0_RUNTIME_URL ? [process.env.V0_RUNTIME_URL] : []),
    ...(process.env.NEXT_PUBLIC_APP_URL ? [process.env.NEXT_PUBLIC_APP_URL] : []),
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
      : []),
  ],
  plugins: [
    twoFactor({
      issuer: 'EezzyTrade',
    }),
    emailOTP({
      otpLength: 6,
      expiresIn: 600, // 10 minutes
      sendVerificationOnSignUp: true,
      async sendVerificationOTP({ email, otp, type }) {
        await sendOtpEmail({ to: email, otp, type })
      },
    }),
  ],
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  user: {
    additionalFields: {
      role: { type: 'string', defaultValue: 'customer' },
      accountType: { type: 'string', defaultValue: 'individual' },
      businessName: { type: 'string', required: false },
      banned: { type: 'boolean', defaultValue: false },
      banReason: { type: 'string', required: false },
      banExpires: { type: 'date', required: false },
    },
  },
  // Fire emails after a new user row is created
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await Promise.allSettled([
            sendWelcomeEmail({ name: user.name, email: user.email }),
            sendAdminNewUserAlert({ name: user.name, email: user.email }),
          ])
        },
      },
    },
    session: {
      create: {
        after: async (session) => {
          try {
            const { rows } = await pool.query(
              'SELECT role, name, email FROM "user" WHERE id = $1',
              [session.userId]
            )
            const u = rows[0]
            if (u && ADMIN_ROLES.includes(u.role)) {
              // Log admin login
              await db.insert(adminLoginHistory).values({
                id: randomUUID(),
                userId: session.userId,
                email: u.email,
                name: u.name,
                role: u.role,
                ipAddress: session.ipAddress ?? null,
                userAgent: session.userAgent ?? null,
                loginAt: new Date(),
              })

              // Super admin: enforce single concurrent session —
              // revoke every other active session so only this login remains.
              if (u.role === 'super_admin') {
                await pool.query(
                  'DELETE FROM session WHERE "userId" = $1 AND id != $2',
                  [session.userId, session.id]
                )
              }

              // All admin roles: cap session to 8 hours regardless of global expiry
              const adminExpiry = new Date(Date.now() + 8 * 60 * 60 * 1000)
              await pool.query(
                'UPDATE session SET "expiresAt" = $1 WHERE id = $2',
                [adminExpiry, session.id]
              ).catch(() => {})
            }
          } catch {
            // Never block login if history/session cleanup fails
          }
        },
      },
    },
  },
  // Force cross-site cookies — required for v0 preview iframe
  advanced: {
    defaultCookieAttributes: {
      sameSite: 'none' as const,
      secure: true,
    },
  },
})
