'use server'

import { db } from '@/lib/db'
import { savedWallets } from '@/lib/db/schema'
import { eq, and } from 'drizzle-orm'
import { getUserId } from '@/lib/utils-auth'
import { revalidatePath } from 'next/cache'
import { randomUUID } from 'crypto'

export async function saveWalletAddress(data: {
  label: string
  address: string
  network: string
  symbol: string
}) {
  const userId = await getUserId()

  // Prevent duplicates — same user + same address + same network
  const existing = await db
    .select({ id: savedWallets.id })
    .from(savedWallets)
    .where(
      and(
        eq(savedWallets.userId, userId),
        eq(savedWallets.address, data.address),
        eq(savedWallets.network, data.network),
      ),
    )
    .limit(1)

  if (existing.length > 0) return { saved: false, reason: 'already_exists' }

  await db.insert(savedWallets).values({
    id: randomUUID(),
    userId,
    label: data.label,
    address: data.address,
    network: data.network,
    symbol: data.symbol,
    createdAt: new Date(),
  })

  revalidatePath('/dashboard/profile')
  return { saved: true }
}

export async function getSavedWallets() {
  const userId = await getUserId()
  return db
    .select()
    .from(savedWallets)
    .where(eq(savedWallets.userId, userId))
    .orderBy(savedWallets.createdAt)
}

export async function deleteSavedWallet(id: string) {
  const userId = await getUserId()
  await db
    .delete(savedWallets)
    .where(and(eq(savedWallets.id, id), eq(savedWallets.userId, userId)))
  revalidatePath('/dashboard/profile')
}
