'use server'

import { randomBytes } from 'node:crypto'
import { and, eq, gt } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { db } from '@/lib/db'
import { passwordResetTokens, players } from '@/lib/db/schema'
import { sendPasswordResetEmail, isSmtpConfigured } from '@/lib/email'
import { hashPassword } from '@/lib/password'
import { hashToken, SESSION_COOKIE } from '@/lib/session'

export type PasswordResetState = { error?: string; message?: string }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const RESET_COOLDOWN_MS = 60_000
const RESET_TOKEN_LIFETIME_MS = 30 * 60_000
const GENERIC_REQUEST_MESSAGE = 'Si cette adresse correspond à un compte, un lien de réinitialisation va être envoyé.'

export async function requestPasswordReset(_previous: PasswordResetState, formData: FormData): Promise<PasswordResetState> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return { error: 'Entrez une adresse e-mail valide.' }
  }
  if (!isSmtpConfigured()) {
    return { error: 'La récupération par e-mail n’est pas encore configurée. Contactez support@bountyhunters.site.' }
  }

  const [player] = await db.select({ id: players.id })
    .from(players)
    .where(eq(players.email, email))
    .limit(1)
  if (!player) return { message: GENERIC_REQUEST_MESSAGE }

  const now = new Date()
  const [recentRequest] = await db.select({ createdAt: passwordResetTokens.createdAt })
    .from(passwordResetTokens)
    .where(and(
      eq(passwordResetTokens.playerId, player.id),
      gt(passwordResetTokens.createdAt, new Date(now.getTime() - RESET_COOLDOWN_MS)),
    ))
    .limit(1)
  if (recentRequest) return { message: GENERIC_REQUEST_MESSAGE }

  const token = randomBytes(32).toString('hex')
  const tokenHash = hashToken(token)
  await db.insert(passwordResetTokens).values({
    playerId: player.id,
    tokenHash,
    createdAt: now,
    expiresAt: new Date(now.getTime() + RESET_TOKEN_LIFETIME_MS),
  }).onConflictDoUpdate({
    target: passwordResetTokens.playerId,
    set: {
      tokenHash,
      createdAt: now,
      expiresAt: new Date(now.getTime() + RESET_TOKEN_LIFETIME_MS),
    },
  })

  const resetUrl = new URL('/reset-password', process.env.APP_BASE_URL ?? 'https://bountyhunters.site')
  resetUrl.searchParams.set('token', token)

  try {
    await sendPasswordResetEmail(email, resetUrl.toString())
  } catch (error) {
    console.error('Unable to send a Bounty Hunters password reset email.', error)
    await db.delete(passwordResetTokens)
      .where(and(eq(passwordResetTokens.playerId, player.id), eq(passwordResetTokens.tokenHash, tokenHash)))
    return { error: 'Impossible d’envoyer l’e-mail de réinitialisation pour le moment. Réessayez plus tard.' }
  }

  return { message: GENERIC_REQUEST_MESSAGE }
}

export async function completePasswordReset(_previous: PasswordResetState, formData: FormData): Promise<PasswordResetState> {
  const token = String(formData.get('token') ?? '')
  const password = String(formData.get('password') ?? '')
  if (!/^[a-f0-9]{64}$/i.test(token)) return { error: 'Ce lien de réinitialisation est invalide ou expiré.' }
  if (password.length < 8 || password.length > 128) {
    return { error: 'Le mot de passe doit contenir entre 8 et 128 caractères.' }
  }

  const tokenHash = hashToken(token)
  const [existingToken] = await db.select({ expiresAt: passwordResetTokens.expiresAt })
    .from(passwordResetTokens)
    .where(eq(passwordResetTokens.tokenHash, tokenHash))
    .limit(1)
  if (!existingToken || existingToken.expiresAt.getTime() <= Date.now()) {
    return { error: 'Ce lien de réinitialisation est invalide ou expiré. Demandez-en un nouveau.' }
  }

  const result = await db.transaction(async transaction => {
    const [reset] = await transaction.select({
      playerId: passwordResetTokens.playerId,
      expiresAt: passwordResetTokens.expiresAt,
    })
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, tokenHash))
      .for('update')

    if (!reset) return 'invalid'
    if (reset.expiresAt.getTime() <= Date.now()) {
      await transaction.delete(passwordResetTokens).where(eq(passwordResetTokens.playerId, reset.playerId))
      return 'expired'
    }

    const newPasswordHash = await hashPassword(password)
    const updated = await transaction.update(players)
      .set({
        passwordHash: newPasswordHash,
        sessionHash: hashToken(randomBytes(32).toString('base64url')),
      })
      .where(eq(players.id, reset.playerId))
      .returning({ id: players.id })
    await transaction.delete(passwordResetTokens).where(eq(passwordResetTokens.playerId, reset.playerId))
    return updated.length === 1 ? 'success' : 'invalid'
  })

  if (result !== 'success') return { error: 'Ce lien de réinitialisation est invalide ou expiré. Demandez-en un nouveau.' }
  ;(await cookies()).delete(SESSION_COOKIE)
  redirect('/login?passwordReset=1')
}
