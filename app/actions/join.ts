'use server'

import { randomBytes } from 'node:crypto'
import { redirect } from 'next/navigation'
import { db } from '@/lib/db'
import { players } from '@/lib/db/schema'
import { getCountries } from '@/lib/countries'
import { hashPassword } from '@/lib/password'
import { createPlayerSession, getPlayerById, hashToken } from '@/lib/session'

export type JoinState = { error?: string; field?: 'pseudo' | 'country' | 'email' | 'password' }

const PSEUDO_PATTERN = /^[\p{L}\p{N}_.-]{2,5}$/u
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export async function joinVillage(_previous: JoinState, formData: FormData): Promise<JoinState> {
  const pseudo = String(formData.get('pseudo') ?? '').trim()
  const countryCode = String(formData.get('country') ?? '').trim().toUpperCase()
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const password = String(formData.get('password') ?? '')
  const referrerInput = String(formData.get('ref') ?? '').trim()

  if (!PSEUDO_PATTERN.test(pseudo)) {
    return { field: 'pseudo', error: 'Le pseudo doit contenir 2 à 5 caractères (lettres, chiffres, _ . -).' }
  }

  const countries = await getCountries()
  const country = countries.find(item => item.code === countryCode)
  if (!country) {
    return { field: 'country', error: countries.length === 0 ? 'La liste des pays est indisponible, réessayez.' : 'Choisissez votre pays.' }
  }

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return { field: 'email', error: 'Entrez une adresse email valide.' }
  }

  if (password.length < 8 || password.length > 128) {
    return { field: 'password', error: 'Le mot de passe doit contenir entre 8 et 128 caractères.' }
  }

  let referrerId: number | null = null
  if (/^\d{1,9}$/.test(referrerInput)) {
    const referrer = await getPlayerById(Number(referrerInput))
    referrerId = referrer?.id ?? null
  }

  try {
    const [player] = await db.insert(players).values({
      pseudo,
      countryCode: country.code,
      countryName: country.name,
      email,
      passwordHash: await hashPassword(password),
      referrerId,
      sessionHash: hashToken(randomBytes(32).toString('base64url')),
    }).returning({ id: players.id })
    if (!player) throw new Error('Player registration did not return a player row.')
    await createPlayerSession(player.id)
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code === '23505') return { field: 'email', error: 'Cette adresse email est déjà inscrite.' }
    throw error
  }

  redirect('/')
}
