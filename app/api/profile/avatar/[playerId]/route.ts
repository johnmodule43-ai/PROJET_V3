import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { players } from '@/lib/db/schema'

function avatarDirectory() {
  return process.env.AVATAR_STORAGE_DIR ?? path.join(process.cwd(), '.data', 'avatars')
}

export async function GET(request: Request, { params }: { params: Promise<{ playerId: string }> }) {
  const { playerId: playerIdText } = await params
  if (!/^\d{1,10}$/.test(playerIdText)) return new NextResponse(null, { status: 404 })

  const playerId = Number(playerIdText)
  const version = new URL(request.url).searchParams.get('v')
  if (!version || !/^[a-f0-9]{16}$/.test(version)) return new NextResponse(null, { status: 404 })
  const [player] = await db.select({ avatarUrl: players.avatarUrl })
    .from(players)
    .where(eq(players.id, playerId))
    .limit(1)
  if (!player?.avatarUrl || player.avatarUrl !== `/api/profile/avatar/${playerId}?v=${version}`) {
    return new NextResponse(null, { status: 404 })
  }

  try {
    const image = await readFile(path.join(avatarDirectory(), `${playerId}-${version}.webp`))
    return new NextResponse(image, {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return new NextResponse(null, { status: 404 })
    throw error
  }
}
