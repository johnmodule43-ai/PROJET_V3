import 'server-only'
import { createHash } from 'node:crypto'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { players } from '@/lib/db/schema'

export const SESSION_COOKIE = 'santa_session'

export type CurrentPlayer = {
  id: number
  pseudo: string
  countryCode: string
  countryName: string
}

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export const getCurrentPlayer = cache(async (): Promise<CurrentPlayer | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  if (!token) return null
  const [player] = await db
    .select({ id: players.id, pseudo: players.pseudo, countryCode: players.countryCode, countryName: players.countryName })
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
