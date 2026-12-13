import { UserPlus } from 'lucide-react'
import { redirect } from 'next/navigation'
import BottomNav from '@/components/bottom-nav'
import InviteActions from '@/components/invite-actions'
import { getCurrentPlayer } from '@/lib/session'

export default async function InvitePage() {
  let player
  try {
    player = await getCurrentPlayer()
  } catch (error) {
    if (process.env.NODE_ENV === 'production') throw error
    console.error('Unable to load the Santa Hunt player in development.', error)
  }
  if (!player && process.env.NODE_ENV === 'production') redirect('/login')
  const demoPlayer = player ?? { id: 101 }

  return (
    <main className="game-page font-sans">
      <div className="game-frame secondary-frame">
        <div className="scene-background" aria-hidden="true" />
        <div className="secondary-content invite-content">
          <span className="secondary-kicker">BOUNTY HUNTERS</span>
          <div className="invite-icon"><UserPlus size={30} aria-hidden="true" /></div>
          <h1>Invite friends</h1>
          <p className="secondary-intro">The hunt is more fun together. Share your personal link: friends who join through it are linked to your profile.</p>
          <InviteActions playerId={demoPlayer.id} />
          <p className="secondary-note">Referrals are recorded when a friend signs up with your link.</p>
        </div>
        <div className="bottom-area"><BottomNav active="/invite" /></div>
      </div>
    </main>
  )
}
