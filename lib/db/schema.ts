import { char, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

export const players = pgTable('players', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity({ startWith: 101, minValue: 101 }),
  pseudo: text('pseudo').notNull(),
  countryCode: char('country_code', { length: 2 }).notNull(),
  countryName: text('country_name').notNull(),
  email: text('email').notNull(),
  referrerId: integer('referrer_id'),
  sessionHash: text('session_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const chatMessages = pgTable('chat_messages', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  scope: text('scope').notNull(),
  groupKey: text('group_key').notNull(),
  playerId: integer('player_id').notNull(),
  body: text('body').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})
