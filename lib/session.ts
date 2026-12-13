import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { players } from '@/lib/db/schema'

export const SESSION_COOKIE = 'santa_session'
const SESSION_MAX_AGE = 60 * 60 * 72

export type CurrentPlayer = {
  id: number
  pseudo: string
  countryCode: string
  countryName: string
  dailyPoints: number
  dailyPointsDay: string
  pointsBalance: number
  gBalance: number
  walletBalanceCents: number
  playerLevel: number
  avatarUrl: string | null
}

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export async function createPlayerSession(playerId: number) {
  const token = randomBytes(32).toString('base64url')
  await db.update(players).set({ sessionHash: hashToken(token) }).where(eq(players.id, playerId))

  const isProduction = process.env.NODE_ENV === 'production'
  ;(await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  })
}

export const getCurrentPlayer = cache(async (): Promise<CurrentPlayer | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  if (!token) return null
  const [player] = await db
    .select({
      id: players.id,
      pseudo: players.pseudo,
      countryCode: players.countryCode,
      countryName: players.countryName,
      dailyPoints: players.dailyPoints,
      dailyPointsDay: players.dailyPointsDay,
      pointsBalance: players.pointsBalance,
      gBalance: players.gBalance,
      walletBalanceCents: players.walletBalanceCents,
      playerLevel: players.playerLevel,
      avatarUrl: players.avatarUrl,
    })
    .from(players)
    .where(eq(players.sessionHash, hashToken(token)))
    .limit(1)
  return player ?? null
})

export async function getPlayerById(id: number) {
  const [player] = await db
    .select({ id: players.id, pseudo: players.pseudo, countryCode: players.countryCode })
    .from(players)
    .where(eq(players.id, id))
    .limit(1)
  return player ?? null
}
