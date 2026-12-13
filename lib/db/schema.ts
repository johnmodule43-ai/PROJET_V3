import { char, integer, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'

export const players = pgTable('players', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity({ startWith: 101, minValue: 101 }),
  pseudo: text('pseudo').notNull(),
  countryCode: char('country_code', { length: 2 }).notNull(),
  countryName: text('country_name').notNull(),
  email: text('email').notNull(),
  passwordHash: text('password_hash'),
  referrerId: integer('referrer_id'),
  sessionHash: text('session_hash').notNull(),
  dailyPoints: integer('daily_points').notNull().default(0),
  dailyPointsDay: char('daily_points_day', { length: 10 }).notNull().default('1970-01-01'),
  pointsBalance: integer('points_balance').notNull().default(0),
  gBalance: integer('g_balance').notNull().default(0),
  walletBalanceCents: integer('wallet_balance_cents').notNull().default(1500),
  playerLevel: integer('player_level').notNull().default(1),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex('players_email_unique').on(table.email)])

export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  playerId: integer('player_id').notNull().references(() => players.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
}, table => [
  uniqueIndex('password_reset_tokens_player_id_unique').on(table.playerId),
  uniqueIndex('password_reset_tokens_token_hash_unique').on(table.tokenHash),
])

export const chatMessages = pgTable('chat_messages', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  scope: text('scope').notNull(),
  groupKey: text('group_key').notNull(),
  playerId: integer('player_id').notNull(),
  body: text('body').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})
