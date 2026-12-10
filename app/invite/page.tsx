import { UserPlus } from 'lucide-react'
import BottomNav from '@/components/bottom-nav'
import InviteActions from '@/components/invite-actions'

export default function InvitePage() {
  return (
    <main className="game-page font-sans">
      <div className="game-frame secondary-frame">
        <div className="scene-background" aria-hidden="true" />
        <div className="secondary-content invite-content">
          <span className="secondary-kicker">SANTA HUNT</span>
          <div className="invite-icon"><UserPlus size={30} aria-hidden="true" /></div>
          <h1>Invite friends</h1>
          <p className="secondary-intro">The hunt is more fun together. Share the village and invite your friends to play.</p>
          <InviteActions />
          <p className="secondary-note">This shares the game link. Referrals and rewards are not tracked in this demo.</p>
        </div>
        <div className="bottom-area"><BottomNav active="/invite" /></div>
      </div>
    </main>
  )
}
