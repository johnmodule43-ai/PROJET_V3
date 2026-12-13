import { NextResponse } from 'next/server'
import { and, count, desc, eq, gt } from 'drizzle-orm'
import { db } from '@/lib/db'
import { chatMessages, players } from '@/lib/db/schema'
import { getCurrentPlayer } from '@/lib/session'

const HISTORY_LIMIT = 50
const MAX_BODY_LENGTH = 200
const RATE_WINDOW_MS = 10_000
const RATE_MAX_MESSAGES = 5

type Scope = 'village' | 'team'

function parseVillage(value: unknown) {
  const number = Number(value)
  return Number.isInteger(number) && number >= 1 && number <= 100000 ? number : 1
}

async function resolveGroups(playerId: number, village: number) {
  const [row] = await db.select({ referrerId: players.referrerId }).from(players).where(eq(players.id, playerId)).limit(1)
  return { village: `village:${village}`, team: `team:${row?.referrerId ?? playerId}` } satisfies Record<Scope, string>
}

async function loadMessages(scope: Scope, groupKey: string) {
  const rows = await db
    .select({
      id: chatMessages.id,
      playerId: chatMessages.playerId,
      body: chatMessages.body,
      createdAt: chatMessages.createdAt,
      pseudo: players.pseudo,
      countryCode: players.countryCode,
      avatarUrl: players.avatarUrl,
    })
    .from(chatMessages)
    .innerJoin(players, eq(players.id, chatMessages.playerId))
    .where(and(eq(chatMessages.scope, scope), eq(chatMessages.groupKey, groupKey)))
    .orderBy(desc(chatMessages.id))
    .limit(HISTORY_LIMIT)
  return rows.reverse().map(row => ({ ...row, createdAt: row.createdAt.toISOString() }))
}

export async function GET(request: Request) {
  const player = await getCurrentPlayer()
  if (!player) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const village = parseVillage(new URL(request.url).searchParams.get('village'))
  const groups = await resolveGroups(player.id, village)
  const [villageMessages, teamMessages] = await Promise.all([
    loadMessages('village', groups.village),
    loadMessages('team', groups.team),
  ])
  return NextResponse.json({ village: villageMessages, team: teamMessages })
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && new URL(origin).host !== request.headers.get('host')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const player = await getCurrentPlayer()
  if (!player) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const payload = await request.json().catch(() => null)
  const scope: Scope | null = payload?.scope === 'village' || payload?.scope === 'team' ? payload.scope : null
  const body = typeof payload?.body === 'string' ? payload.body.trim() : ''
  if (!scope || body.length === 0 || body.length > MAX_BODY_LENGTH) {
    return NextResponse.json({ error: 'Invalid message' }, { status: 400 })
  }

  const [{ recent }] = await db
    .select({ recent: count() })
    .from(chatMessages)
    .where(and(eq(chatMessages.playerId, player.id), gt(chatMessages.createdAt, new Date(Date.now() - RATE_WINDOW_MS))))
  if (recent >= RATE_MAX_MESSAGES) {
    return NextResponse.json({ error: 'Too many messages' }, { status: 429 })
  }

  const groups = await resolveGroups(player.id, parseVillage(payload?.village))
  const [message] = await db
    .insert(chatMessages)
    .values({ scope, groupKey: groups[scope], playerId: player.id, body })
    .returning({ id: chatMessages.id, createdAt: chatMessages.createdAt })

  return NextResponse.json({
    id: message.id,
    playerId: player.id,
    body,
    createdAt: message.createdAt.toISOString(),
    pseudo: player.pseudo,
    countryCode: player.countryCode,
    avatarUrl: player.avatarUrl,
  })
}
