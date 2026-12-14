export const LEAD_SOURCES = [
  'X (Twitter)',
  'Instagram',
  'TikTok',
  'Facebook',
  'Telegram',
  'WhatsApp',
  'Google search',
  'Friend or referral',
  'Other',
] as const

export type LeadSource = (typeof LEAD_SOURCES)[number]

export function toLeadSource(value: unknown): LeadSource | null {
  return typeof value === 'string' && (LEAD_SOURCES as readonly string[]).includes(value)
    ? (value as LeadSource)
    : null
}
