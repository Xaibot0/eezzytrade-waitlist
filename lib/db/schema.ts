import { pgTable, text, timestamp } from 'drizzle-orm/pg-core'

export const waitlist = pgTable('waitlist', {
  id: text('id').primaryKey(),
  fullName: text('fullName').notNull(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export type Waitlist = typeof waitlist.$inferSelect
