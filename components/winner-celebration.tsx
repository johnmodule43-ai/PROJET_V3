'use client'

import { useState, type CSSProperties } from 'react'
import { Trophy } from 'lucide-react'

type Props = { name: string; points: number; villageNumber: number }
type Ribbon = {
  id: number
  kind: 'cannon' | 'rain'
  left: number
  color: string
  width: number
  height: number
  delay: number
  duration: number
  spin: number
  drift: number
  burstX: number
  burstY: number
}

const RIBBON_COLORS = ['#ffd84d', '#e8312a', '#2fbf71', '#4aa8ff', '#c77dff', '#ff8a3d', '#ffffff']
const CANNON_PER_SIDE = 18
const RAIN_COUNT = 90

const random = (min: number, max: number) => min + Math.random() * (max - min)

// Cannons fire from both bottom corners; the rain then falls across the whole scene for the rest of the 15 seconds.
function createRibbons(): Ribbon[] {
  const cannons = Array.from({ length: CANNON_PER_SIDE * 2 }, (_, id): Ribbon => {
    const fromLeft = id % 2 === 0
    return {
      id,
      kind: 'cannon',
      left: fromLeft ? 3 : 97,
      color: RIBBON_COLORS[id % RIBBON_COLORS.length],
      width: random(7, 12),
      height: random(18, 30),
      delay: random(0, 0.3),
      duration: random(2.8, 3.6),
      spin: random(-900, 900),
      drift: random(-40, 40),
      burstX: (fromLeft ? 1 : -1) * random(18, 48),
      burstY: -random(55, 85),
    }
  })
  const rain = Array.from({ length: RAIN_COUNT }, (_, index): Ribbon => ({
    id: CANNON_PER_SIDE * 2 + index,
    kind: 'rain',
    left: random(0, 100),
    color: RIBBON_COLORS[index % RIBBON_COLORS.length],
    width: random(6, 11),
    height: random(14, 28),
    delay: random(0.4, 11),
    duration: random(3.4, 5),
    spin: random(-720, 720),
    drift: random(-90, 90),
    burstX: 0,
    burstY: 0,
  }))
  return [...cannons, ...rain]
}

export default function WinnerCelebration({ name, points, villageNumber }: Props) {
  const [ribbons] = useState(createRibbons)

  return (
    <section className="winner-celebration" aria-labelledby="winner-title">
      <div className="winner-confetti" aria-hidden="true">
        {ribbons.map(ribbon => (
          <span
            key={ribbon.id}
            className={`winner-ribbon is-${ribbon.kind}`}
            style={{
              left: `${ribbon.left}%`,
              top: ribbon.kind === 'cannon' ? '92%' : '-8%',
              width: ribbon.width,
              height: ribbon.height,
              background: ribbon.color,
              animationDelay: `${ribbon.delay}s`,
              animationDuration: `${ribbon.duration}s`,
              '--bx': `${ribbon.burstX}vw`,
              '--by': `${ribbon.burstY}vh`,
              '--spin': `${ribbon.spin}deg`,
              '--drift': `${ribbon.drift}px`,
            } as CSSProperties}
          />
        ))}
      </div>
      <div className="winner-card">
        <span className="winner-shockwave" aria-hidden="true" />
        <p className="winner-kicker">Village #{villageNumber} champion</p>
        <h2 id="winner-title" className="winner-title">Congratulations!</h2>
        <Trophy className="winner-trophy" size={44} aria-hidden="true" />
        <p className="winner-name">{name}</p>
        <p className="winner-points">{points.toLocaleString('en-US')} pts</p>
      </div>
    </section>
  )
}
