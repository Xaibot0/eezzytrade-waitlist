'use server'

import { db } from '@/lib/db'
import { kycSubmissions, user } from '@/lib/db/schema'
import { eq, desc, and } from 'drizzle-orm'
import { getUserId, requireRole } from '@/lib/utils-auth'
import { revalidatePath } from 'next/cache'
import { randomUUID } from 'crypto'
import { sendKycApprovedEmail, sendKycRejectedEmail } from '@/lib/email'

// ─── User actions ──────────────────────────────────────────────────────────

export async function submitKyc({
  documentType,
  frontImagePath,
  backImagePath,
}: {
  documentType: 'passport' | 'ghana_card'
  frontImagePath: string
  backImagePath?: string
}) {
  const userId = await getUserId()

  // Upsert — allow resubmission after rejection
  await db
    .insert(kycSubmissions)
    .values({
      id: randomUUID(),
      userId,
      documentType,
      frontImagePath,
      backImagePath: backImagePath ?? null,
      status: 'pending',
      submittedAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: kycSubmissions.userId,
      set: {
        documentType,
        frontImagePath,
        backImagePath: backImagePath ?? null,
        status: 'pending',
        reviewedBy: null,
        reviewNote: null,
        reviewedAt: null,
        updatedAt: new Date(),
        submittedAt: new Date(),
      },
    })

  // Update kycStatus on user row
  await db.update(user).set({ kycStatus: 'pending', updatedAt: new Date() }).where(eq(user.id, userId))

  revalidatePath('/dashboard')
  revalidatePath('/dashboard/kyc')
}

export async function getUserKycStatus() {
  const userId = await getUserId()
  const [submission] = await db
    .select()
    .from(kycSubmissions)
    .where(eq(kycSubmissions.userId, userId))
    .limit(1)
  return submission ?? null
}

// ─── Admin / KYC Validator actions ────────────────────────────────────────

export async function getPendingKycSubmissions() {
  await requireRole(['kyc_validator', 'admin', 'super_admin'])
  return db
    .select({
      id: kycSubmissions.id,
      userId: kycSubmissions.userId,
      userName: user.name,
      userEmail: user.email,
      documentType: kycSubmissions.documentType,
      frontImagePath: kycSubmissions.frontImagePath,
      backImagePath: kycSubmissions.backImagePath,
      status: kycSubmissions.status,
      submittedAt: kycSubmissions.submittedAt,
      reviewNote: kycSubmissions.reviewNote,
      reviewedAt: kycSubmissions.reviewedAt,
    })
    .from(kycSubmissions)
    .leftJoin(user, eq(kycSubmissions.userId, user.id))
    .orderBy(desc(kycSubmissions.submittedAt))
}

export async function reviewKyc({
  submissionId,
  decision,
  note,
}: {
  submissionId: string
  decision: 'approved' | 'rejected'
  note?: string
}) {
  const reviewer = await requireRole(['kyc_validator', 'admin', 'super_admin'])

  const [submission] = await db
    .select()
    .from(kycSubmissions)
    .where(eq(kycSubmissions.id, submissionId))
    .limit(1)

  if (!submission) throw new Error('KYC submission not found')

  await db
    .update(kycSubmissions)
    .set({
      status: decision,
      reviewedBy: reviewer.id,
      reviewNote: note ?? null,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(kycSubmissions.id, submissionId))

  // Sync kycStatus to user row
  await db
    .update(user)
    .set({ kycStatus: decision, updatedAt: new Date() })
    .where(eq(user.id, submission.userId))

  // Fire-and-forget email to the user
  const [userRow] = await db
    .select({ email: user.email, name: user.name })
    .from(user)
    .where(eq(user.id, submission.userId))
    .limit(1)

  if (userRow) {
    if (decision === 'approved') {
      sendKycApprovedEmail({ to: userRow.email, userName: userRow.name ?? userRow.email }).catch(() => {})
    } else {
      sendKycRejectedEmail({ to: userRow.email, userName: userRow.name ?? userRow.email, reason: note ?? null }).catch(() => {})
    }
  }

  revalidatePath('/admin/kyc')
}

export async function getKycStats() {
  await requireRole(['kyc_validator', 'admin', 'super_admin'])
  const all = await db.select({ status: kycSubmissions.status }).from(kycSubmissions)
  return {
    total: all.length,
    pending: all.filter(r => r.status === 'pending').length,
    approved: all.filter(r => r.status === 'approved').length,
    rejected: all.filter(r => r.status === 'rejected').length,
  }
}
