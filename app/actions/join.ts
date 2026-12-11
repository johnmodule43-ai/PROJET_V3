'use server'

import { randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { db } from '@/lib/db'
import { players } from '@/lib/db/schema'
import { getCountries } from '@/lib/countries'
import { getPlayerById, hashToken, SESSION_COOKIE } from '@/lib/session'

export type JoinState = { error?: string; field?: 'pseudo' | 'country' | 'email' }

const PSEUDO_PATTERN = /^[\p{L}\p{N}_.-]{2,5}$/u
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const SESSION_MAX_AGE = 60 * 60 * 24 * 365

export async function joinVillage(_previous: JoinState, formData: FormData): Promise<JoinState> {
  const pseudo = String(formData.get('pseudo') ?? '').trim()
  const countryCode = String(formData.get('country') ?? '').trim().toUpperCase()
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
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

  let referrerId: number | null = null
  if (/^\d{1,9}$/.test(referrerInput)) {
    const referrer = await getPlayerById(Number(referrerInput))
    referrerId = referrer?.id ?? null
  }

  const token = randomBytes(32).toString('base64url')

  try {
    await db.insert(players).values({
      pseudo,
      countryCode: country.code,
      countryName: country.name,
      email,
      referrerId,
      sessionHash: hashToken(token),
    })
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code === '23505') return { field: 'email', error: 'Cette adresse email est déjà inscrite.' }
    throw error
  }

  const isProduction = process.env.NODE_ENV === 'production'
  ;(await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: isProduction ? 'lax' : 'none',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  })

  redirect('/')
}
