'use server'

import { db } from '@/lib/db'
import { adminDepositWallets, assets } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { requireSecureAdmin } from '@/lib/utils-auth'
import { sendPaymentAccountChangeAlert } from '@/lib/email'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { randomUUID } from 'crypto'

// Deposit wallets decide where customer crypto is sent, so only super_admins
// (with 2FA) may change them, and every change alerts the CEO.
async function requireWalletEditor() {
  return requireSecureAdmin(['super_admin'])
}

async function alertWalletChange(
  actor: { name?: string | null; email?: string | null; role?: string | null },
  action: 'created' | 'updated' | 'enabled' | 'disabled' | 'deleted',
  wallet: { label?: string | null; address?: string | null; network?: string | null },
) {
  const h = await headers()
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown'
  await sendPaymentAccountChangeAlert({
    action,
    actorName: actor.name ?? 'Unknown',
    actorEmail: actor.email ?? '',
    actorRole: actor.role ?? 'unknown',
    accountName: wallet.label ?? '—',
    accountNumber: wallet.address ?? '—',
    provider: wallet.network ?? '—',
    type: 'Crypto deposit wallet',
    ip,
  }).catch((err) => console.error('[deposit-wallet-alert] failed to send', err))
}

export async function getAdminDepositWallets() {
  return db
    .select({
      id: adminDepositWallets.id,
      assetId: adminDepositWallets.assetId,
      address: adminDepositWallets.address,
      network: adminDepositWallets.network,
      label: adminDepositWallets.label,
      isActive: adminDepositWallets.isActive,
      createdAt: adminDepositWallets.createdAt,
      assetSymbol: assets.symbol,
      assetName: assets.name,
      assetNetwork: assets.network,
    })
    .from(adminDepositWallets)
    .innerJoin(assets, eq(adminDepositWallets.assetId, assets.id))
    .orderBy(assets.symbol)
}

export async function getDepositWalletForAsset(assetId: string) {
  const [wallet] = await db
    .select({
      id: adminDepositWallets.id,
      address: adminDepositWallets.address,
      network: adminDepositWallets.network,
      label: adminDepositWallets.label,
    })
    .from(adminDepositWallets)
    .where(eq(adminDepositWallets.assetId, assetId))
    .limit(1)
  return wallet ?? null
}

export async function upsertAdminDepositWallet(data: {
  assetId: string
  address: string
  network: string
  label?: string
}) {
  const actor = await requireWalletEditor()

  const [existing] = await db
    .select({ id: adminDepositWallets.id })
    .from(adminDepositWallets)
    .where(eq(adminDepositWallets.assetId, data.assetId))
    .limit(1)

  if (existing) {
    await db
      .update(adminDepositWallets)
      .set({ address: data.address, network: data.network, label: data.label ?? null, updatedAt: new Date() })
      .where(eq(adminDepositWallets.id, existing.id))
  } else {
    await db.insert(adminDepositWallets).values({
      id: randomUUID(),
      assetId: data.assetId,
      address: data.address,
      network: data.network,
      label: data.label ?? null,
      isActive: true,
      createdBy: actor.id,
    })
  }

  await alertWalletChange(actor, existing ? 'updated' : 'created', data)
  revalidatePath('/admin/wallets')
}

export async function toggleDepositWalletStatus(id: string, isActive: boolean) {
  const actor = await requireWalletEditor()
  const [wallet] = await db
    .select({ label: adminDepositWallets.label, address: adminDepositWallets.address, network: adminDepositWallets.network })
    .from(adminDepositWallets)
    .where(eq(adminDepositWallets.id, id))
    .limit(1)
  await db
    .update(adminDepositWallets)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(adminDepositWallets.id, id))
  if (wallet) await alertWalletChange(actor, isActive ? 'enabled' : 'disabled', wallet)
  revalidatePath('/admin/wallets')
}

export async function deleteAdminDepositWallet(id: string) {
  const actor = await requireWalletEditor()
  const [wallet] = await db
    .select({ label: adminDepositWallets.label, address: adminDepositWallets.address, network: adminDepositWallets.network })
    .from(adminDepositWallets)
    .where(eq(adminDepositWallets.id, id))
    .limit(1)
  await db
    .delete(adminDepositWallets)
    .where(eq(adminDepositWallets.id, id))
  if (wallet) await alertWalletChange(actor, 'deleted', wallet)
  revalidatePath('/admin/wallets')
}
