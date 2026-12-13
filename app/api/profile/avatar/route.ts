import { randomBytes } from 'node:crypto'
import { mkdir, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { players } from '@/lib/db/schema'
import { getCurrentPlayer } from '@/lib/session'

const MAX_AVATAR_SIZE = 5 * 1024 * 1024
const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp'])

function isSameOrigin(request: Request) {
  const origin = request.headers.get('origin')
  return !origin || new URL(origin).host === request.headers.get('host')
}

function avatarDirectory() {
  return process.env.AVATAR_STORAGE_DIR ?? path.join(process.cwd(), '.data', 'avatars')
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Requête refusée.' }, { status: 403 })

  const player = await getCurrentPlayer()
  if (!player) return NextResponse.json({ error: 'Connectez-vous pour modifier votre photo.' }, { status: 401 })

  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > MAX_AVATAR_SIZE + 64 * 1024) {
    return NextResponse.json({ error: 'La photo doit faire 5 Mo maximum.' }, { status: 413 })
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: 'Fichier image invalide.' }, { status: 400 })
  }
  const file = formData.get('avatar')
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_AVATAR_SIZE) {
    return NextResponse.json({ error: 'Choisissez une image de 5 Mo maximum.' }, { status: 400 })
  }

  const input = Buffer.from(await file.arrayBuffer())
  const image = sharp(input, { limitInputPixels: 40_000_000 })
  const metadata = await image.metadata()
  if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format) || !metadata.width || !metadata.height) {
    return NextResponse.json({ error: 'Choisissez une image JPG, PNG ou WebP valide.' }, { status: 400 })
  }

  const directory = avatarDirectory()
  const version = randomBytes(8).toString('hex')
  const filename = `${player.id}-${version}.webp`
  const destination = path.join(directory, filename)
  const temporary = path.join(directory, `${filename}.tmp.webp`)
  await mkdir(directory, { recursive: true })
  try {
    await image.rotate().resize(512, 512, { fit: 'cover', position: 'attention' }).webp({ quality: 82 }).toFile(temporary)
    await rename(temporary, destination)
    const avatarUrl = `/api/profile/avatar/${player.id}?v=${version}`
    const updated = await db.update(players)
      .set({ avatarUrl })
      .where(eq(players.id, player.id))
      .returning({ id: players.id })
    if (updated.length !== 1) throw new Error('Player account no longer exists.')
  } catch (error) {
    await rm(temporary, { force: true })
    await rm(destination, { force: true })
    throw error
  }

  if (player.avatarUrl) {
    const previousVersion = new URL(player.avatarUrl, 'https://bountyhunters.site').searchParams.get('v')
    if (previousVersion && /^[a-f0-9]{16}$/.test(previousVersion)) {
      try {
        await rm(path.join(directory, `${player.id}-${previousVersion}.webp`), { force: true })
      } catch (error) {
        console.error('Unable to remove a replaced Bounty Hunters profile photo.', error)
      }
    }
  }
  return NextResponse.json({ avatarUrl: `/api/profile/avatar/${player.id}?v=${version}` })
}
