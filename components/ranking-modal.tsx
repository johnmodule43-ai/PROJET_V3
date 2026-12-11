import type { CSSProperties, ReactNode } from 'react'
import { Trophy } from 'lucide-react'

import PlayerTag from './player-tag'

export type RankedPlayer = {
  id: string
  name: string
  points: number
  isYou?: boolean
  tag?: number
  countryCode?: string
  countryName?: string
}

type Props = { eyebrow: string; title: string; players: RankedPlayer[]; action?: ReactNode }

export default function RankingModal({ eyebrow, title, players, action }: Props) {
  return (
    <section className="ranking-modal" aria-labelledby="ranking-title">
      <p className="ranking-eyebrow">{eyebrow}</p>
      <h2 id="ranking-title">{title}</h2>
      <ol className="ranking-list">
        {players.map((player, index) => (
          <li
            key={player.id}
            className={`ranking-row ${player.isYou ? 'is-you' : ''}`}
            style={{ '--row-delay': `${index * 70 + 180}ms` } as CSSProperties}
          >
            <span className="ranking-rank">{index === 0 ? <Trophy size={12} /> : index + 1}</span>
            <span className="ranking-name">
              <PlayerTag compact name={player.name} tag={player.tag} countryCode={player.countryCode} countryName={player.countryName} />
              {player.isYou && <small>You</small>}
            </span>
            <strong className="ranking-points">{player.points.toLocaleString('en-US')} pts</strong>
          </li>
        ))}
      </ol>
      {action}
    </section>
  )
}
