/**
 * Wallet address validation by network.
 * Uses regex patterns that match the vast majority of valid addresses
 * for each chain. Not a substitute for on-chain verification but catches
 * obvious typos and wrong-network pastes instantly.
 */

const EVM_PATTERN = /^0x[0-9a-fA-F]{40}$/
const TRON_PATTERN = /^T[a-zA-Z0-9]{33}$/

/**
 * Map of normalised network keyword → validation regex.
 * Keys are checked via String.includes() after stripping hyphens/spaces
 * and uppercasing the network value from the DB.
 * e.g. "ERC-20" → "ERC20", "BEP-20" → "BEP20", "Bitcoin" → "BITCOIN"
 */
const PATTERNS: Array<{ keywords: string[]; pattern: RegExp; label: string }> = [
  // Bitcoin
  { keywords: ['BTC', 'BITCOIN'], pattern: /^(1[a-km-zA-HJ-NP-Z1-9]{25,34}|3[a-km-zA-HJ-NP-Z1-9]{25,34}|bc1[a-z0-9]{6,87})$/, label: 'BTC' },
  // Tron / TRC-20 — must be checked BEFORE EVM since TRON ≠ 0x
  { keywords: ['TRC20', 'TRC-20', 'TRX', 'TRON'], pattern: TRON_PATTERN, label: 'TRC-20' },
  // All EVM-compatible chains (ETH, ERC-20, BEP-20, BNB, MATIC, ARB, OP, AVAX…)
  { keywords: ['ETH', 'ERC20', 'ERC-20', 'BNB', 'BEP20', 'BEP-20', 'BSC', 'MATIC', 'ARB', 'OP', 'AVAX', 'EVM'], pattern: EVM_PATTERN, label: 'EVM (0x...)' },
  // Solana
  { keywords: ['SOL', 'SOLANA'], pattern: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/, label: 'SOL' },
  // XRP
  { keywords: ['XRP', 'RIPPLE'], pattern: /^r[0-9a-zA-Z]{24,33}$/, label: 'XRP' },
  // Litecoin
  { keywords: ['LTC', 'LITECOIN'], pattern: /^(L[a-km-zA-HJ-NP-Z1-9]{25,34}|M[a-km-zA-HJ-NP-Z1-9]{25,34}|ltc1[a-z0-9]{6,87})$/, label: 'LTC' },
  // Dogecoin
  { keywords: ['DOGE', 'DOGECOIN'], pattern: /^D[5-9A-HJ-NP-U]{1}[1-9A-HJ-NP-Za-km-z]{32}$/, label: 'DOGE' },
  // Cardano
  { keywords: ['ADA', 'CARDANO'], pattern: /^addr1[a-z0-9]{50,103}$/, label: 'ADA' },
]

export type WalletValidationResult =
  | { valid: true }
  | { valid: false; reason: string }

/**
 * Validate a wallet address against a known network string.
 * The network string is matched case-insensitively and by substring
 * so "Ethereum (ERC-20)" still resolves to the ETH pattern.
 */
export function validateWalletAddress(
  address: string,
  network: string | null | undefined,
): WalletValidationResult {
  const trimmed = address.trim()
  if (!trimmed) return { valid: false, reason: 'Address is required' }

  if (!network) {
    if (trimmed.length < 10) return { valid: false, reason: 'Address is too short' }
    return { valid: true }
  }

  // Normalise: uppercase + strip hyphens/spaces so "ERC-20" → "ERC20", "BEP-20" → "BEP20"
  const normalised = network.toUpperCase().replace(/[-\s]/g, '')

  const entry = PATTERNS.find(({ keywords }) =>
    keywords.some((kw) => normalised.includes(kw)),
  )

  if (!entry) {
    // Truly unknown network — basic sanity check only
    if (trimmed.length < 10) return { valid: false, reason: 'Address is too short' }
    return { valid: true }
  }

  if (!entry.pattern.test(trimmed)) {
    return {
      valid: false,
      reason: `Invalid ${entry.label} address. Please double-check and try again.`,
    }
  }

  return { valid: true }
}
