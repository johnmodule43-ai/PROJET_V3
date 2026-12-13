import SantaGame from '@/components/santa-game'
import { getCurrentPlayer } from '@/lib/session'
import { redirect } from 'next/navigation'

export default async function Page() {
  let player
  try {
    player = await getCurrentPlayer()
  } catch (error) {
    if (process.env.NODE_ENV === 'production') throw error
    console.error('Unable to load the Santa Hunt player in development.', error)
  }
  if (!player && process.env.NODE_ENV === 'production') redirect('/join')

  return (
    <SantaGame
      player={player ?? {
        id: 101,
        pseudo: 'Joueur',
        countryCode: 'FR',
        countryName: 'France',
        avatarUrl: null,
      }}
      wallet={player ? {
        dailyPoints: player.dailyPoints,
        dailyPointsDay: player.dailyPointsDay,
        pointsBalance: player.pointsBalance,
        gBalance: player.gBalance,
        walletBalanceCents: player.walletBalanceCents,
        playerLevel: player.playerLevel,
      } : undefined}
    />
  )
}
