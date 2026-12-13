'use server'

import { randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { db } from '@/lib/db'
import { players } from '@/lib/db/schema'
import { verifyPassword } from '@/lib/password'
import { createPlayerSession, hashToken, SESSION_COOKIE } from '@/lib/session'

export type LoginState = { error?: string }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const password = String(formData.get('password') ?? '')
  if (email.length > 254 || !EMAIL_PATTERN.test(email) || password.length === 0 || password.length > 128) {
    return { error: 'Email ou mot de passe incorrect.' }
  }

  const [player] = await db.select({ id: players.id, passwordHash: players.passwordHash })
    .from(players)
    .where(eq(players.email, email))
    .limit(1)

  if (!player?.passwordHash || !await verifyPassword(password, player.passwordHash)) {
    return { error: 'Email ou mot de passe incorrect.' }
  }

  await createPlayerSession(player.id)
  redirect('/')
}

export async function logout() {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (token) {
    await db.update(players)
      .set({ sessionHash: hashToken(randomBytes(32).toString('base64url')) })
      .where(eq(players.sessionHash, hashToken(token)))
  }
  cookieStore.delete(SESSION_COOKIE)
  redirect('/login')
}
