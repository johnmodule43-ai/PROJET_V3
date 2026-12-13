import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { players } from '@/lib/db/schema'
import { getCurrentPlayer } from '@/lib/session'

const INTEGER_MAX = 2_147_483_647
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return Number.isInteger(value) && Number(value) >= min && Number(value) <= max
}

export async function PUT(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && new URL(origin).host !== request.headers.get('host')) {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 })
  }

  const player = await getCurrentPlayer()
  if (!player) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 })
  }

  if (typeof payload !== 'object' || payload === null) {
    return NextResponse.json({ error: 'Invalid wallet payload.' }, { status: 400 })
  }
  const wallet = payload as Record<string, unknown>
  if (
    !isIntegerInRange(wallet.dailyPoints, 0, 1000)
    || typeof wallet.dailyPointsDay !== 'string'
    || !DAY_PATTERN.test(wallet.dailyPointsDay)
    || !isIntegerInRange(wallet.pointsBalance, 0, INTEGER_MAX)
    || !isIntegerInRange(wallet.gBalance, 0, INTEGER_MAX)
    || !isIntegerInRange(wallet.walletBalanceCents, 0, INTEGER_MAX)
    || !isIntegerInRange(wallet.playerLevel, 1, INTEGER_MAX)
  ) {
    return NextResponse.json({ error: 'Wallet values are outside the allowed range.' }, { status: 400 })
  }

  const updated = await db.update(players).set({
    dailyPoints: wallet.dailyPoints,
    dailyPointsDay: wallet.dailyPointsDay,
    pointsBalance: wallet.pointsBalance,
    gBalance: wallet.gBalance,
    walletBalanceCents: wallet.walletBalanceCents,
    playerLevel: wallet.playerLevel,
  }).where(eq(players.id, player.id)).returning({ id: players.id })

  if (updated.length === 0) return NextResponse.json({ error: 'Player account no longer exists.' }, { status: 404 })
  return new NextResponse(null, { status: 204 })
}
