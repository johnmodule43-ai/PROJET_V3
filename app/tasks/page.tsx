import Link from 'next/link'
import { ArrowRight, Gift, UserPlus } from 'lucide-react'
import BottomNav from '@/components/bottom-nav'

export default function TasksPage() {
  return (
    <main className="game-page font-sans">
      <div className="game-frame secondary-frame">
        <div className="scene-background" aria-hidden="true" />
        <div className="secondary-content">
          <span className="secondary-kicker">BOUNTY HUNTERS</span>
          <h1>Tasks</h1>
          <p className="secondary-intro">A little more magic awaits. Pick an adventure to get started.</p>
          <div className="task-list">
            <Link className="task-card" href="/">
              <span className="task-icon"><Gift size={22} aria-hidden="true" /></span>
              <span className="task-copy"><strong>Join the gift hunt</strong><span>Play a round and collect points.</span></span>
              <ArrowRight size={19} aria-hidden="true" />
            </Link>
            <Link className="task-card" href="/invite">
              <span className="task-icon"><UserPlus size={22} aria-hidden="true" /></span>
              <span className="task-copy"><strong>Invite a friend</strong><span>Share the village with someone.</span></span>
              <ArrowRight size={19} aria-hidden="true" />
            </Link>
          </div>
          <p className="secondary-note">Task progress and rewards are not tracked in this demo.</p>
        </div>
        <div className="bottom-area"><BottomNav active="/tasks" /></div>
      </div>
    </main>
  )
}
