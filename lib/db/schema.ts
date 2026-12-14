import { boolean, integer, numeric, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

// ─── Better Auth Tables ────────────────────────────────────────────────────
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  role: text('role').notNull().default('customer'), // customer | support | kyc_validator | reconciliation_admin | admin | super_admin
  accountType: text('accountType').notNull().default('individual'), // individual | business
  businessName: text('businessName'),
  kycStatus: text('kycStatus').notNull().default('not_submitted'), // not_submitted | pending | approved | rejected
  banned: boolean('banned').default(false),
  banReason: text('banReason'),
  banExpires: timestamp('banExpires'),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow(),
  updatedAt: timestamp('updatedAt').defaultNow(),
})

// ─── Pre-launch Waitlist ────────────────────────────────────────────────────
export const waitlist = pgTable('waitlist', {
  id: text('id').primaryKey(),
  fullName: text('fullName').notNull(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// ─── Private platform access requests (landing page "Sign in" modal) ────────
export const accessRequests = pgTable('access_requests', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  phone: text('phone').notNull(),
  preferSignal: boolean('preferSignal').notNull().default(false),
  source: text('source'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// ─── Rate limit counters (fallback when Upstash Redis isn't configured) ─────
export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull().default(0),
  expiresAt: timestamp('expiresAt', { withTimezone: true }).notNull(),
})

// ─── EezzyTrade App Tables ─────────────────────────────────────────────────
export const assets = pgTable('assets', {
  id: text('id').primaryKey(),
  symbol: text('symbol').notNull().unique(),
  name: text('name').notNull(),
  network: text('network'),
  icon: text('icon'),
  networkFee: numeric('networkFee', { precision: 18, scale: 8 }).default('0'), // USDT flat fee on buy orders
  isActive: boolean('isActive').notNull().default(true),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const rates = pgTable('rates', {
  id: text('id').primaryKey(),
  assetId: text('assetId').notNull(),
  buyRate: numeric('buyRate', { precision: 18, scale: 8 }).notNull(),
  sellRate: numeric('sellRate', { precision: 18, scale: 8 }).notNull(),
  currency: text('currency').notNull().default('GHS'),
  isActive: boolean('isActive').notNull().default(true),
  updatedBy: text('updatedBy').notNull(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const adminPaymentAccounts = pgTable('admin_payment_accounts', {
  id: text('id').primaryKey(),
  type: text('type').notNull(), // bank | momo
  accountName: text('accountName').notNull(),
  accountNumber: text('accountNumber').notNull(),
  provider: text('provider'), // e.g. MTN, Vodafone, GCB, Ecobank
  currency: text('currency').notNull().default('GHS'),
  isActive: boolean('isActive').notNull().default(true),
  createdBy: text('createdBy').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const userPaymentMethods = pgTable('user_payment_methods', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  type: text('type').notNull(), // bank | momo
  accountName: text('accountName').notNull(),
  accountNumber: text('accountNumber').notNull(),
  provider: text('provider'),
  isDefault: boolean('isDefault').notNull().default(false),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const orders = pgTable('orders', {
  id: text('id').primaryKey(),
  orderNumber: text('orderNumber').notNull().unique(),
  userId: text('userId').notNull(),
  assetId: text('assetId').notNull(),
  type: text('type').notNull(), // buy | sell
  assetAmount: numeric('assetAmount', { precision: 18, scale: 8 }).notNull(),
  fiatAmount: numeric('fiatAmount', { precision: 18, scale: 2 }).notNull(),
  rate: numeric('rate', { precision: 18, scale: 8 }).notNull(),
  currency: text('currency').notNull().default('GHS'),
  status: text('status').notNull().default('pending'), // pending | processing | awaiting_confirmation | completed | cancelled
  adminPaymentAccountId: text('adminPaymentAccountId'),
  walletAddress: text('walletAddress'),
  network: text('network'),
  userPaymentMethodId: text('userPaymentMethodId'),
  paymentProofUrl: text('paymentProofUrl'),
  transactionId: text('transactionId'),
  networkFee: numeric('networkFee', { precision: 18, scale: 8 }).default('0'), // USDT fee at time of order
  adminNote: text('adminNote'),
  assignedTo: text('assignedTo'),
  // Claim-based locking — prevents two admins processing the same order
  claimedBy: text('claimedBy'),
  claimedByName: text('claimedByName'),
  claimedAt: timestamp('claimedAt'),
  claimExpiresAt: timestamp('claimExpiresAt'),
  // Tracks exactly who completed this order — used to notify on reset
  completedBy: text('completedBy'),
  completedByName: text('completedByName'),
  completedByEmail: text('completedByEmail'),
  completedAt: timestamp('completedAt'),
  draftExpiresAt: timestamp('draftExpiresAt'), // null once promoted to pending; set when order is draft
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const chatMessages = pgTable('chat_messages', {
  id: text('id').primaryKey(),
  orderId: text('orderId').notNull(),
  senderId: text('senderId').notNull(),
  senderRole: text('senderRole').notNull(),
  message: text('message').notNull(),
  isRead: boolean('isRead').notNull().default(false),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('info'), // info | success | warning | error
  isRead: boolean('isRead').notNull().default(false),
  orderId: text('orderId'),
  ticketId: text('ticketId'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// ─── KYC Tables ────────────────────────────────────────────────────────────

export const kycSubmissions = pgTable('kyc_submissions', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull().unique(), // one KYC per user
  documentType: text('documentType').notNull(), // passport | ghana_card
  frontImagePath: text('frontImagePath').notNull(),   // blob pathname
  backImagePath: text('backImagePath'),               // blob pathname (optional for passport)
  status: text('status').notNull().default('pending'), // pending | approved | rejected
  reviewedBy: text('reviewedBy'),
  reviewNote: text('reviewNote'),
  reviewedAt: timestamp('reviewedAt'),
  submittedAt: timestamp('submittedAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

// ─── Reconciliation Tables ────────���─────────────────────────────────────────

export const companyBalances = pgTable('company_balances', {
  id: text('id').primaryKey(),
  type: text('type').notNull(), // ghs_bank | crypto_wallet | mobile_money
  assetId: text('assetId'),     // null for ghs_bank and mobile_money
  assetSymbol: text('assetSymbol'),
  balanceAmount: numeric('balanceAmount', { precision: 24, scale: 8 }).notNull().default('0'),
  walletAddress: text('walletAddress'), // bank account number or crypto wallet address
  mobileNumber: text('mobileNumber'),   // mobile money number (mobile_money type)
  topUpRef: text('topUpRef'),           // bank transaction ID, crypto tx hash, or momo reference for top-ups
  notes: text('notes'),
  lastUpdatedBy: text('lastUpdatedBy').notNull(),
  lastUpdatedAt: timestamp('lastUpdatedAt').notNull().defaultNow(),
})

export const companyBalanceHistory = pgTable('company_balance_history', {
  id: text('id').primaryKey(),
  balanceId: text('balanceId').notNull(),
  previousAmount: numeric('previousAmount', { precision: 24, scale: 8 }).notNull(),
  newAmount: numeric('newAmount', { precision: 24, scale: 8 }).notNull(),
  changedBy: text('changedBy').notNull(),       // userId or 'system'
  changedByName: text('changedByName').notNull(), // display name
  changeReason: text('changeReason').notNull(), // manual_update | auto_order
  orderId: text('orderId'),                     // populated for auto_order
  notes: text('notes'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// ─── Admin Login History ────────────────────────────────────────────────────

export const adminLoginHistory = pgTable('admin_login_history', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  loginAt: timestamp('loginAt').notNull().defaultNow(),
})

// Admin deposit wallets — one per asset, shown to users on sell orders
export const adminDepositWallets = pgTable('admin_deposit_wallets', {
  id: text('id').primaryKey(),
  assetId: text('assetId').notNull().unique(), // one wallet per asset
  address: text('address').notNull(),
  network: text('network').notNull(),
  label: text('label'),                         // optional memo e.g. "USDT TRC-20 hot wallet"
  isActive: boolean('isActive').notNull().default(true),
  createdBy: text('createdBy').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

// CSV export audit log — every reconciliation CSV download is logged here
export const csvDownloadLogs = pgTable('csv_download_logs', {
  id: text('id').primaryKey(),
  downloadedBy: text('downloadedBy').notNull(),     // userId
  downloadedByName: text('downloadedByName').notNull(),
  downloadedByEmail: text('downloadedByEmail').notNull(),
  role: text('role').notNull(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  rowCount: numeric('rowCount').notNull().default('0'), // how many trades were exported
  filters: text('filters'),                             // JSON string of any applied filters
  downloadedAt: timestamp('downloadedAt').notNull().defaultNow(),
})

// Admin activity log — every mutating action by admin (or any role) is logged here
export const adminActivityLog = pgTable('admin_activity_log', {
  id: text('id').primaryKey(),
  actorId: text('actorId').notNull(),
  actorName: text('actorName').notNull(),
  actorEmail: text('actorEmail').notNull(),
  actorRole: text('actorRole').notNull(),
  action: text('action').notNull(),        // e.g. 'update_order_status', 'upsert_rate'
  entity: text('entity').notNull(),        // e.g. 'order', 'asset', 'user'
  entityId: text('entityId'),             // the affected record id
  description: text('description').notNull(), // human-readable summary
  metadata: text('metadata'),             // JSON blob of before/after or extra context
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// Admin invites — invite-only for @eezzygroup.com emails
export const adminInvites = pgTable('admin_invites', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  role: text('role').notNull().default('support'), // support | admin
  token: text('token').notNull().unique(),
  invitedBy: text('invitedBy').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  acceptedAt: timestamp('acceptedAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const savedWallets = pgTable('saved_wallets', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  label: text('label').notNull(),       // user-given label e.g. "My BTC wallet"
  address: text('address').notNull(),
  network: text('network').notNull(),   // e.g. "ERC-20", "TRC-20", "Bitcoin"
  symbol: text('symbol').notNull(),     // e.g. "BTC", "USDT"
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const supportTickets = pgTable('support_tickets', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  subject: text('subject').notNull(),
  status: text('status').notNull().default('open'), // open | in_progress | resolved | closed
  priority: text('priority').notNull().default('normal'), // low | normal | high | urgent
  // Linked order — bridges support and payment admin views
  orderId: text('orderId'),
  // Claim-based locking — prevents two support admins handling the same ticket simultaneously
  claimedBy: text('claimedBy'),           // admin userId who claimed this ticket
  claimedByName: text('claimedByName'),   // display name for UI
  claimedAt: timestamp('claimedAt'),
  claimExpiresAt: timestamp('claimExpiresAt'), // auto-releases after 30 min of inactivity
  // Immutable close record — once closed, cannot be reopened
  closedBy: text('closedBy'),
  closedByName: text('closedByName'),
  closedAt: timestamp('closedAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const supportMessages = pgTable('support_messages', {
  id: text('id').primaryKey(),
  ticketId: text('ticketId').notNull(),
  senderId: text('senderId').notNull(),
  senderRole: text('senderRole').notNull(), // customer | support | admin
  message: text('message').notNull(),
  isRead: boolean('isRead').notNull().default(false),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// Admin group chat — internal team messaging visible to all admin roles
export const adminGroupChat = pgTable('admin_group_chat', {
  id: text('id').primaryKey(),
  senderId: text('senderId').notNull(),
  senderName: text('senderName').notNull(),
  senderRole: text('senderRole').notNull(),
  message: text('message').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

// ─── Types ───────────────────────────────────────────────────────────────���─
export type User = typeof user.$inferSelect
export type Waitlist = typeof waitlist.$inferSelect
export type Asset = typeof assets.$inferSelect
export type Rate = typeof rates.$inferSelect
export type Order = typeof orders.$inferSelect
export type AdminPaymentAccount = typeof adminPaymentAccounts.$inferSelect
export type UserPaymentMethod = typeof userPaymentMethods.$inferSelect
export type ChatMessage = typeof chatMessages.$inferSelect
export type Notification = typeof notifications.$inferSelect

export type AdminDepositWallet = typeof adminDepositWallets.$inferSelect
export type AdminInvite = typeof adminInvites.$inferSelect
export type SavedWallet = typeof savedWallets.$inferSelect
export type KycSubmission = typeof kycSubmissions.$inferSelect
export type CompanyBalance = typeof companyBalances.$inferSelect
export type CompanyBalanceHistory = typeof companyBalanceHistory.$inferSelect
export type AdminLoginHistory = typeof adminLoginHistory.$inferSelect
export type CsvDownloadLog = typeof csvDownloadLogs.$inferSelect
export type AdminActivityLog = typeof adminActivityLog.$inferSelect
export type AdminGroupChat = typeof adminGroupChat.$inferSelect
export type OrderStatus = 'pending' | 'processing' | 'awaiting_confirmation' | 'completed' | 'cancelled'

// ─── Conversion Tables ─────────────────────────────────────────────────────

export const conversionAssetConfigs = pgTable('conversion_asset_configs', {
  id: text('id').primaryKey(),
  fromAssetId: text('fromAssetId').notNull(),
  toAssetId: text('toAssetId').notNull(),
  fromAssetSymbol: text('fromAssetSymbol').notNull(),
  toAssetSymbol: text('toAssetSymbol').notNull(),
  // Deprecated static rates — rates are now live from Redis/CoinGecko
  fromUsdtRate: numeric('fromUsdtRate', { precision: 18, scale: 8 }).notNull().default('0'),
  toUsdtRate: numeric('toUsdtRate', { precision: 18, scale: 8 }).notNull().default('0'),
  depositWalletAddress: text('depositWalletAddress').notNull(),
  depositWalletNetwork: text('depositWalletNetwork').notNull(),
  estimatedMinutes: text('estimatedMinutes').notNull().default('30'),
  isActive: boolean('isActive').notNull().default(true),
  // Spread: % added to the exchange rate to cover volatility. Baked into quoted price, no separate fee shown.
  spreadPercent: numeric('spreadPercent', { precision: 5, scale: 2 }).notNull().default('1.5'),
  // If true, admin has set a fixed USDT rate override for this pair instead of live pricing
  useFixedRate: boolean('useFixedRate').notNull().default(false),
  createdBy: text('createdBy').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const conversions = pgTable('conversions', {
  id: text('id').primaryKey(),
  conversionNumber: text('conversionNumber').notNull().unique(),
  userId: text('userId').notNull(),
  configId: text('configId'), // nullable — null for custom conversions
  fromAssetId: text('fromAssetId').notNull(),
  toAssetId: text('toAssetId').notNull(),
  fromAssetSymbol: text('fromAssetSymbol').notNull(),
  toAssetSymbol: text('toAssetSymbol').notNull(),
  fromAmount: numeric('fromAmount', { precision: 18, scale: 8 }).notNull(),
  toAmount: numeric('toAmount', { precision: 18, scale: 8 }).notNull(),
  // Live prices at time of submission (snapshot)
  fromUsdtRate: numeric('fromUsdtRate', { precision: 18, scale: 8 }).notNull(),
  toUsdtRate: numeric('toUsdtRate', { precision: 18, scale: 8 }).notNull(),
  spreadPercent: numeric('spreadPercent', { precision: 5, scale: 2 }).notNull().default('0'),
  conversionType: text('conversionType').notNull().default('quick'), // quick | custom
  depositWalletAddress: text('depositWalletAddress').notNull(),
  depositWalletNetwork: text('depositWalletNetwork').notNull(),
  receiveWalletAddress: text('receiveWalletAddress').notNull(),
  receiveWalletNetwork: text('receiveWalletNetwork').notNull(),
  status: text('status').notNull().default('pending'), // pending | processing | completed | cancelled
  adminNote: text('adminNote'),
  txHash: text('txHash'),
  screenshotUrl: text('screenshotUrl'),
  completedAt: timestamp('completedAt'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

// Single-row global conversion settings — default spread for custom conversions
export const conversionGlobals = pgTable('conversion_globals', {
  id: text('id').primaryKey(), // always 'global'
  defaultSpreadPercent: numeric('defaultSpreadPercent', { precision: 5, scale: 2 }).notNull().default('1.5'),
  updatedBy: text('updatedBy').notNull(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

// ─── Sitewide Notices ──────────────────────────────────────────────────────

export const siteNotices = pgTable('site_notices', {
  id: text('id').primaryKey(),
  message: text('message').notNull(),
  type: text('type').notNull().default('info'), // 'info' | 'warning' | 'success' | 'critical'
  isActive: boolean('isActive').notNull().default(true),
  isDismissible: boolean('isDismissible').notNull().default(true),
  createdBy: text('createdBy').notNull(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export type SiteNotice = typeof siteNotices.$inferSelect
export type NoticeType = 'info' | 'warning' | 'success' | 'critical'

export type ConversionAssetConfig = typeof conversionAssetConfigs.$inferSelect
export type Conversion = typeof conversions.$inferSelect
export type ConversionGlobals = typeof conversionGlobals.$inferSelect
export type ConversionStatus = 'pending' | 'processing' | 'completed' | 'cancelled'
export type ConversionType = 'quick' | 'custom'
export type KycStatus = 'not_submitted' | 'pending' | 'approved' | 'rejected'
export type UserRole = 'customer' | 'support' | 'kyc_validator' | 'reconciliation_admin' | 'payments_admin' | 'admin' | 'super_admin'
export type SupportTicket = typeof supportTickets.$inferSelect
export type SupportMessage = typeof supportMessages.$inferSelect
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed'
export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent'
