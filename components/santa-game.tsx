'use client'

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { gsap } from 'gsap'
import { Check, Clock3, Coins, Gift, Sparkles, Star, Volume2, VolumeX } from 'lucide-react'
import BottomNav from './bottom-nav'
import ChatDrawer from './chat-drawer'
import GiftScene from './gift-scene'
import GuidedTour from './guided-tour'
import PlayerTag from './player-tag'
import RankingModal, { type RankedPlayer } from './ranking-modal'
import RoomPicker, { VillageStatus } from './room-picker'
import { useChristmasSounds } from './use-christmas-sounds'
import WinnerCelebration from './winner-celebration'

type Stage = 'intro' | 'lobby' | 'flight' | 'falling' | 'countdown' | 'playing' | 'reveal' | 'ranking' | 'winner' | 'finished'
type ScoreEffect = { id: number; x: number; y: number; dx: number; dy: number }
type Bomb = { id: number; kind: 'large' | 'small'; x: number; fall: number }
type Coin = { id: number; x: number; y: number; dx: number; dy: number; delay: number }
type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => void
  msRequestFullscreen?: () => void
}
type GiftPhase = {
  closed: string
  cracked: string
  opened: string
  reward: { points: number; label: string }
}

export type GamePlayer = { id: number; pseudo: string; countryCode: string; countryName: string }

const VILLAGE_SIZE = 10
const ROUND_MS = 20_000
const COIN_LANDING_MS = 1_900
const REVEAL_MS = COIN_LANDING_MS + 2_000
const RANKING_MS = 5_000
const WINNER_MS = 15_000
const COIN_COUNT = 10
const STARTING_WALLET_BALANCE_CENTS = 1_500
const VILLAGE_ENTRY_COST_CENTS = 100
const WINNER_SHARE_PERCENT = 80
const WINNER_PAYOUT_CENTS = (VILLAGE_SIZE * VILLAGE_ENTRY_COST_CENTS * WINNER_SHARE_PERCENT) / 100
const GIFT_SIZE = 200
const TAP_POINTS = 10
const LARGE_BOMB_PENALTY = 10
const SMALL_BOMB_PENALTY = 5
const PRIZES = [250, 500, 1000]
const BOT_NAMES = ['Snowy', 'Elfie', 'Frost', 'Mia', 'Noel', 'Hugo', 'Pine', 'Olaf', 'Nina']
const BOT_COUNTRIES = [
  { code: 'FR', name: 'France' },
  { code: 'CA', name: 'Canada' },
  { code: 'CI', name: "Côte d'Ivoire" },
  { code: 'BE', name: 'Belgique' },
  { code: 'SN', name: 'Sénégal' },
  { code: 'CH', name: 'Suisse' },
  { code: 'MA', name: 'Maroc' },
  { code: 'DE', name: 'Allemagne' },
  { code: 'BR', name: 'Brésil' },
]
const GIFT_STAGES: Stage[] = ['lobby', 'falling', 'countdown', 'playing', 'reveal', 'ranking', 'winner', 'finished']
const ROUND_SCENE_STAGES: Stage[] = ['falling', 'countdown', 'playing', 'reveal']
const SUMMARY_STAGES: Stage[] = ['ranking', 'winner', 'finished']
const GIFT_FALL_MS = 2800

const GIFT_PHASES: GiftPhase[] = [
  {
    closed: '/gift-blue-closed.webp',
    cracked: '/gift-blue-cracked.webp',
    opened: '/gift-blue-open.webp',
    reward: { points: 50, label: '+50 Points' },
  },
  {
    closed: '/images/red-closed.webp',
    cracked: '/images/red-cracked.webp',
    opened: '/images/red-burst.webp',
    reward: { points: 50, label: '+50 Points' },
  },
  {
    closed: '/images/purple-closed.webp',
    cracked: '/images/purple-cracked.webp',
    opened: '/images/purple-burst-optimized.webp',
    reward: { points: 100, label: '+100 Points' },
  },
]

// Grinch bombs: spawn interval and fall duration (ms) per round. Speed rises each round, round length stays fixed.
const BOMB_PACING = [
  { every: 1800, fall: 5200 },
  { every: 1200, fall: 3300 },
  { every: 700, fall: 1900 },
]

const PRELOAD_IMAGES = [
  '/sleigh.webp',
  '/victory-frame.webp',
  ...GIFT_PHASES.flatMap(phase => [phase.closed, phase.cracked, phase.opened]),
]

const random = (min: number, max: number) => min + Math.random() * (max - min)

export default function SantaGame({ player }: { player: GamePlayer }) {
  const you = useMemo<RankedPlayer>(
    () => ({ id: 'you', name: player.pseudo, tag: player.id, countryCode: player.countryCode, countryName: player.countryName, points: 0, isYou: true }),
    [player],
  )
  const [stage, setStage] = useState<Stage>('intro')
  const [hasStartedPlaying, setHasStartedPlaying] = useState(false)
  const [assetsReady, setAssetsReady] = useState(false)
  const [village, setVillage] = useState(1)
  const [seats, setSeats] = useState<RankedPlayer[]>([you])
  const [playerLevel, setPlayerLevel] = useState(1)
  const [roundIndex, setRoundIndex] = useState(0)
  const [session, setSession] = useState(0)
  const [countdown, setCountdown] = useState(3)
  const [elapsed, setElapsed] = useState(0)
  const [taps, setTaps] = useState(0)
  const [banked, setBanked] = useState(0)
  const [walletBalanceCents, setWalletBalanceCents] = useState(STARTING_WALLET_BALANCE_CENTS)
  const [effects, setEffects] = useState<ScoreEffect[]>([])
  const [bombs, setBombs] = useState<Bomb[]>([])
  const [giftLevel, setGiftLevel] = useState(0)
  const [coins, setCoins] = useState<Coin[]>([])
  const [claimed, setClaimed] = useState(false)
  const [showGuidedTour, setShowGuidedTour] = useState(false)
  const [guidedTourStep, setGuidedTourStep] = useState(0)
  const { enabled: sound, toggle: toggleSound, play: playSound, prime: primeSound, pauseMusic, resumeMusic, playWinnerSong, stopWinnerSong } = useChristmasSounds()
  const pointsRef = useRef(0)
  const tapsRef = useRef(0)
  const roundStartRef = useRef(0)
  const nextEffectId = useRef(0)
  const nextBombId = useRef(0)
  const lastTapXPercent = useRef(50)
  const frameRef = useRef<HTMLDivElement>(null)
  const sleighRef = useRef<HTMLDivElement>(null)
  const giftAreaRef = useRef<HTMLDivElement>(null)
  const giftLandingRef = useRef<HTMLDivElement>(null)
  const balanceRef = useRef<HTMLDivElement>(null)

  const phase = GIFT_PHASES[roundIndex]
  const broken = giftLevel === 2
  const giftSrc = [phase.closed, phase.cracked, phase.opened][giftLevel]
  const sortedSeats = [...seats].sort((a, b) => b.points - a.points)
  const chatBots = useMemo(
    () => seats.filter(seat => !seat.isYou && seat.tag !== undefined).map(seat => ({ id: seat.id, name: seat.name, tag: seat.tag as number, countryCode: seat.countryCode })),
    [seats],
  )
  const playerWonRound = sortedSeats[0]?.isYou === true
  const prize = PRIZES[(village - 1) % PRIZES.length]
  const summaryVisible = SUMMARY_STAGES.includes(stage)
  const roundSceneVisible = ROUND_SCENE_STAGES.includes(stage)
  const showWaitingPanels = (!hasStartedPlaying && !roundSceneVisible) || stage === 'finished'
  const completeGuidedTour = useCallback(() => setShowGuidedTour(false), [])

  const statusCopy: Record<Stage, { title: string; text: string }> = {
    intro: { title: 'SANTA HUNT', text: 'Mise de 1 $ pour entrer dans le village' },
    lobby: { title: 'SEATS FILLING', text: assetsReady ? `${seats.length}/${VILLAGE_SIZE} explorers seated` : 'Loading the gifts...' },
    flight: { title: 'GET SET!', text: 'Santa is arriving!' },
    falling: { title: 'GET SET!', text: 'A gift is falling from the sky!' },
    countdown: { title: 'GET SET!', text: 'Get ready, the hunt begins!' },
    playing: { title: 'YOUR TURN!', text: 'Tap the gift to crack it open!' },
    reveal: { title: 'WELL DONE!', text: broken ? 'The gift is open!' : 'Round points secured!' },
    ranking: { title: 'RANKING', text: `Round ${roundIndex + 1} results` },
    winner: { title: 'CONGRATULATIONS!', text: 'We have a champion' },
    finished: { title: 'VILLAGE DONE!', text: 'Final ranking is in' },
  }

  // Preload every gift image and decode it so the first round never waits on the network.
  useEffect(() => {
    let cancelled = false
    Promise.all(PRELOAD_IMAGES.map(src => {
      const image = new Image()
      image.src = src
      return image.decode().catch(() => undefined)
    })).then(() => {
      if (!cancelled) setAssetsReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const beginRound = useCallback(() => {
    pointsRef.current = 0
    tapsRef.current = 0
    setTaps(0)
    setElapsed(0)
    setBombs([])
    setGiftLevel(0)
    setCoins([])
    setCountdown(3)
    setSession(previous => previous + 1)
    setStage('flight')
  }, [])

  function requestGameFullscreen() {
    const elem = document.documentElement as FullscreenElement
    if (document.fullscreenElement) return
    if (elem.requestFullscreen) {
      void elem.requestFullscreen().catch(() => {})
    } else if (elem.webkitRequestFullscreen) {
      elem.webkitRequestFullscreen()
    } else if (elem.msRequestFullscreen) {
      elem.msRequestFullscreen()
    }
  }

  function startGame() {
    if (stage !== 'intro' || walletBalanceCents < VILLAGE_ENTRY_COST_CENTS) return
    setWalletBalanceCents(balance => balance - VILLAGE_ENTRY_COST_CENTS)
    requestGameFullscreen()
    primeSound()
    setGuidedTourStep(0)
    setShowGuidedTour(true)
    setStage('lobby')
  }

  function startNextVillage() {
    setHasStartedPlaying(false)
    setVillage(previous => previous + 1)
    setSeats([you])
    setRoundIndex(0)
    setClaimed(false)
    setStage('lobby')
  }

  function enterNextVillage() {
    if (stage !== 'finished' || walletBalanceCents < VILLAGE_ENTRY_COST_CENTS) return
    setWalletBalanceCents(balance => balance - VILLAGE_ENTRY_COST_CENTS)
    startNextVillage()
  }

  // Seats fill with other explorers one by one; the round starts once the village is full and assets are ready.
  useEffect(() => {
    if (stage !== 'lobby' || !assetsReady || showGuidedTour) return
    const timer = window.setTimeout(() => {
      if (seats.length < VILLAGE_SIZE) {
        const index = seats.length
        const country = BOT_COUNTRIES[(index - 1 + village) % BOT_COUNTRIES.length]
        setSeats(previous => [
          ...previous,
          {
            id: `bot-${village}-${index}`,
            name: BOT_NAMES[(index - 1) % BOT_NAMES.length],
            tag: 1000 + village * 10 + index,
            countryCode: country.code,
            countryName: country.name,
            points: 0,
          },
        ])
      } else {
        beginRound()
      }
    }, random(280, 480))
    return () => window.clearTimeout(timer)
  }, [stage, seats.length, village, assetsReady, beginRound, showGuidedTour])

  useEffect(() => {
    if (stage === 'flight') { resumeMusic(); playSound('sleigh') }
    else if (stage === 'falling') playSound('fall')
    else if (stage === 'countdown') playSound('land')
    else if (stage === 'playing') playSound('ready')
  }, [stage, playSound, resumeMusic])

  useEffect(() => {
    if (stage === 'flight') {
      const timer = window.setTimeout(() => setStage('falling'), 3000)
      return () => window.clearTimeout(timer)
    }
    if (stage === 'falling') {
      const timer = window.setTimeout(() => setStage('countdown'), GIFT_FALL_MS)
      return () => window.clearTimeout(timer)
    }
    if (stage === 'countdown') {
      const timer = window.setTimeout(() => {
        if (countdown > 1) setCountdown(value => value - 1)
        else {
          setHasStartedPlaying(true)
          setStage('playing')
        }
      }, 1000)
      return () => window.clearTimeout(timer)
    }
  }, [stage, countdown])

  useLayoutEffect(() => {
    if (stage !== 'falling' || !giftLandingRef.current || !sleighRef.current) return
    const gift = giftLandingRef.current
    const giftRect = gift.getBoundingClientRect()
    const sleighRect = sleighRef.current.getBoundingClientRect()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const animation = gsap.fromTo(gift, {
      x: sleighRect.left + sleighRect.width * 0.3 - (giftRect.left + giftRect.width / 2),
      y: sleighRect.top + sleighRect.height * 0.55 - (giftRect.top + giftRect.height / 2),
      scale: 0.45,
      rotation: -20,
    }, {
      x: 0, y: 0, scale: 1, rotation: 0,
      duration: (GIFT_FALL_MS - 200) / 1000,
      ease: 'power1.in',
    })
    return () => { animation.kill(); gsap.set(gift, { clearProps: 'transform' }) }
  }, [stage, session])

  // Each round lasts a fixed minute, measured from a timestamp so the clock stays accurate.
  useEffect(() => {
    if (stage !== 'playing') return
    roundStartRef.current = Date.now()
    const timer = window.setInterval(() => {
      const ms = Math.min(Date.now() - roundStartRef.current, ROUND_MS)
      setElapsed(ms)
      if (ms >= ROUND_MS / 2 && tapsRef.current > 0) setGiftLevel(level => (level === 0 ? 1 : level))
      if (ms >= ROUND_MS) {
        window.clearInterval(timer)
        setStage('reveal')
      }
    }, 100)
    return () => window.clearInterval(timer)
  }, [stage])

  useEffect(() => {
    if (stage !== 'playing') return
    const timer = window.setInterval(() => {
      setSeats(previous => previous.map(seat => seat.isYou
        ? seat
        : { ...seat, points: seat.points + Math.floor(random(1, 6)) * TAP_POINTS }))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [stage])

  useEffect(() => {
    if (stage !== 'playing') return
    const pacing = BOMB_PACING[roundIndex]
    // One scheduler for both kinds, same fall speed: bombs arrive strictly one after another, evenly spaced.
    const gap = Math.round(pacing.every * 0.65)
    let nextIsTrap = false
    let lastLargeX = 50
    const timer = window.setInterval(() => {
      const id = nextBombId.current++
      if (nextIsTrap) {
        setBombs(previous => [...previous.slice(-9), { id, kind: 'small', x: lastTapXPercent.current, fall: pacing.fall }])
      } else {
        let x = random(8, 88)
        while (Math.abs(x - lastLargeX) < 22) x = random(8, 88)
        lastLargeX = x
        setBombs(previous => [...previous.slice(-9), { id, kind: 'large', x, fall: pacing.fall }])
      }
      nextIsTrap = !nextIsTrap
    }, gap)
    return () => window.clearInterval(timer)
  }, [stage, roundIndex])

  // Reveal: only the bonus points fly into the balance; the gift stays in place.
  // The final break and the bonus only happen when the player tapped during the round.
  useEffect(() => {
    if (stage !== 'reveal') return
    const current = GIFT_PHASES[roundIndex]
    const didBreak = tapsRef.current > 0
    const bonus = didBreak ? current.reward.points : 0
    if (didBreak) setGiftLevel(2)

    const frame = frameRef.current?.getBoundingClientRect()
    const gift = giftAreaRef.current?.getBoundingClientRect()
    const balance = balanceRef.current?.getBoundingClientRect()
    if (didBreak && frame && gift && balance) {
      const fromX = gift.left + gift.width / 2 - frame.left
      const fromY = gift.top + gift.height * 0.45 - frame.top
      const toX = balance.left + balance.width / 2 - frame.left - fromX
      const toY = balance.top + balance.height / 2 - frame.top - fromY
      setCoins(Array.from({ length: COIN_COUNT }, (_, index) => ({
        id: index,
        x: fromX + random(-30, 30),
        y: fromY + random(-24, 24),
        dx: toX + random(-12, 12),
        dy: toY + random(-8, 8),
        delay: index * 70,
      })))
    }

    const landing = window.setTimeout(() => {
      if (bonus > 0) setBanked(previous => previous + bonus)
      setSeats(previous => previous.map(seat => seat.isYou
        ? { ...seat, points: seat.points + bonus }
        : { ...seat, points: seat.points + bonus }))
      setCoins([])
      if (balanceRef.current) gsap.fromTo(balanceRef.current, { scale: 1.12 }, { scale: 1, duration: 0.4, ease: 'back.out(2)', overwrite: true })
    }, COIN_LANDING_MS)
    const toRanking = window.setTimeout(() => setStage('ranking'), REVEAL_MS)
    return () => {
      window.clearTimeout(landing)
      window.clearTimeout(toRanking)
    }
  }, [stage, roundIndex, session])

  // Ranking: music pauses behind a fanfare, then the sleigh returns for the next round or the village ends.
  useEffect(() => {
    if (stage !== 'ranking') return
    pauseMusic()
    playSound('win')
    const timer = window.setTimeout(() => {
      if (playerWonRound) setPlayerLevel(level => level + 1)
      if (roundIndex < GIFT_PHASES.length - 1) {
        setRoundIndex(roundIndex + 1)
        beginRound()
      } else {
        if (playerWonRound) {
          setWalletBalanceCents(balance => balance + WINNER_PAYOUT_CENTS)
        }
        setStage('winner')
      }
    }, RANKING_MS)
    return () => window.clearTimeout(timer)
  }, [stage, roundIndex, pauseMusic, playSound, beginRound, playerWonRound])

  useEffect(() => {
    if (stage !== 'winner') return
    pauseMusic()
    playWinnerSong()
    const timer = window.setTimeout(() => setStage('finished'), WINNER_MS)
    return () => {
      window.clearTimeout(timer)
      stopWinnerSong()
    }
  }, [stage, pauseMusic, playWinnerSong, stopWinnerSong])

  function removeBomb(id: number) {
    setBombs(previous => previous.filter(bomb => bomb.id !== id))
  }

  function hitGrinchBomb(id: number, kind: Bomb['kind']) {
    removeBomb(id)
    const penalty = kind === 'small' ? SMALL_BOMB_PENALTY : LARGE_BOMB_PENALTY
    pointsRef.current = Math.max(0, pointsRef.current - penalty)
    setBanked(previous => Math.max(0, previous - penalty))
    setSeats(previous => previous.map(seat => seat.isYou ? { ...seat, points: Math.max(0, seat.points - penalty) } : seat))
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([90, 40, 140, 50, 220])
    playSound('fall')
  }

  function tapGift(event: MouseEvent<HTMLButtonElement>) {
    if (stage !== 'playing') return
    const frame = frameRef.current?.getBoundingClientRect()
    const balance = balanceRef.current?.getBoundingClientRect()
    const target = event.currentTarget.getBoundingClientRect()
    if (frame && frame.width > 0) {
      const tapX = event.detail ? event.clientX : target.left + target.width / 2
      lastTapXPercent.current = Math.min(92, Math.max(8, ((tapX - frame.left) / frame.width) * 100))
    }
    if (frame && balance && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const x = (event.detail ? event.clientX : target.left + target.width / 2) - frame.left
      const y = (event.detail ? event.clientY : target.top + target.height / 2) - frame.top
      const dx = balance.left + balance.width / 2 - frame.left - x
      const dy = balance.top + balance.height / 2 - frame.top - y
      setEffects(previous => [...previous.slice(-19), { id: nextEffectId.current++, x, y, dx, dy }])
    }
    pointsRef.current += TAP_POINTS
    tapsRef.current += 1
    setTaps(tapsRef.current)
    setBanked(previous => previous + TAP_POINTS)
    setSeats(previous => previous.map(seat => seat.isYou ? { ...seat, points: seat.points + TAP_POINTS } : seat))
    if (balanceRef.current) gsap.fromTo(balanceRef.current, { scale: 1.08 }, { scale: 1, duration: 0.16, ease: 'power2.out', overwrite: true })
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8)
    playSound('tap')
  }

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    void navigator.serviceWorker.register('/sw.js').catch(() => {})
  }, [])

  return (
    <main className="game-page font-sans">
      <div className="game-frame" ref={frameRef}>
        <div className="scene-background" aria-hidden="true" />
        <div className="snow snow-one" aria-hidden="true" />
        <div className="snow snow-two" aria-hidden="true" />
        {(!summaryVisible || stage === 'finished') && (
          <div key={session} ref={sleighRef} className="sleigh-flight" aria-hidden="true"><img src="/sleigh.webp" alt="" decoding="async" /></div>
        )}
        <div className="score-effects" aria-hidden="true">
          {effects.map(effect => (
            <div
              key={effect.id}
              className="score-effect"
              style={{ left: effect.x, top: effect.y, '--dx': `${effect.dx}px`, '--dy': `${effect.dy}px` } as CSSProperties}
              onAnimationEnd={() => setEffects(previous => previous.filter(item => item.id !== effect.id))}
            >
              <span className="flying-coin">★</span><strong>+10</strong>
            </div>
          ))}
          {coins.map(coin => (
            <span
              key={coin.id}
              className="tb-coin"
              style={{ left: coin.x, top: coin.y, animationDelay: `${coin.delay}ms`, '--dx': `${coin.dx}px`, '--dy': `${coin.dy}px` } as CSSProperties}
            >
              TB
            </span>
          ))}
        </div>
        {stage === 'playing' && bombs.map(bomb => (
          <button
            key={bomb.id}
            type="button"
            className={`grinch-bomb ${bomb.kind === 'small' ? 'is-trap' : ''}`}
            style={{ left: `${bomb.x}%`, '--bomb-fall': `${bomb.fall}ms` } as CSSProperties}
            aria-label={`${bomb.kind === 'small' ? 'Small targeted bomb' : 'Large Grinch bomb'}. Tapping it costs ${bomb.kind === 'small' ? SMALL_BOMB_PENALTY : LARGE_BOMB_PENALTY} points`}
            onAnimationEnd={event => { if (event.target === event.currentTarget) removeBomb(bomb.id) }}
            onClick={() => hitGrinchBomb(bomb.id, bomb.kind)}
          >
            {bomb.kind === 'small' ? (
              <img className="grinch-trap-image" src="/icons/devil-trap.png" alt="" width={96} height={96} draggable={false} />
            ) : (
              <>
                <span className="bomb-fuse"><span className="bomb-spark" /></span>
                <span className="bomb-cap" />
                <span className="bomb-body"><span className="bomb-shine" /><span className="bomb-badge">10</span></span>
              </>
            )}
          </button>
        ))}
        <header className="top-bar">
          <div className="player-chip panel">
            <div className="avatar"><img src="/player-avatar-photo.jpg" alt="" width="44" height="44" /></div>
            <div className="player-copy">
              <strong><PlayerTag name={player.pseudo} tag={player.id} countryCode={player.countryCode} countryName={player.countryName} /></strong>
              <span>Niv. {playerLevel}</span>
            </div>
          </div>
          <div className="header-balance-group">
            <div className="coins-chip panel" ref={balanceRef}><span className="coin"><Star size={15} fill="currentColor" /></span><strong>{banked.toLocaleString('en-US')}</strong><span className="coin-label">points</span></div>
            <RoomPicker
              balance={walletBalanceCents / 100}
              onJoin={stage === 'finished' && walletBalanceCents >= VILLAGE_ENTRY_COST_CENTS ? enterNextVillage : undefined}
            />
          </div>
        </header>

        <h1 className="sr-only">Santa Hunt — Gift Hunt</h1>
        <p className="sr-only">The hunt is open. Tap the gift as fast as you can for 10 points per tap.</p>

        <section className={`game-content ${showWaitingPanels ? 'is-waiting' : ''} ${roundSceneVisible ? 'is-round' : ''} ${stage === 'finished' ? 'is-finished' : ''} ${summaryVisible && stage !== 'finished' ? 'is-ranking' : ''}`} aria-label="Gift hunt">
          <div className={`game-overview ${roundSceneVisible ? 'has-live-scores' : ''}`}>
            {roundSceneVisible && (
              <aside className={`live-scores ${stage === 'falling' || stage === 'countdown' ? 'is-hidden' : ''}`} aria-label="Live demo scores">
                <strong className="live-scores-title">LIVE <Coins size={13} aria-hidden="true" /></strong>
                <ul>
                  {sortedSeats.map(player => (
                    <li key={player.id} className={player.isYou ? 'is-you' : undefined}>
                      <span><PlayerTag name={player.name} tag={player.tag} /></span>
                      <b>{player.points.toLocaleString('en-US')}</b>
                    </li>
                  ))}
                </ul>
              </aside>
            )}
            {stage !== 'ranking' && stage !== 'winner' && (
              <div className="story-row">
                <VillageStatus village={village} seats={seats.length} capacity={VILLAGE_SIZE} />
                <div className="phase-sign">
                  <span className="phase-icon"><Sparkles size={17} /></span>
                  <div><strong>{statusCopy[stage].title}</strong><span>{statusCopy[stage].text}</span></div>
                </div>
              </div>
            )}
          </div>
          <div className="countdown-space" aria-live="polite">
            {stage === 'countdown' ? <div className="countdown"><span>{countdown}</span><small>READY?</small></div>
              : stage === 'playing' && taps === 0 ? <div className="go-label">LET&apos;S GO!</div>
              : stage === 'lobby' ? <div className="go-label">{assetsReady ? 'Waiting for players' : 'Loading...'}</div>
              : stage === 'finished' ? <div className="go-label">Waiting for players</div>
              : null}
          </div>
          <div className="gift-area" ref={giftAreaRef}>
            <div className="gift-main">
              {GIFT_STAGES.includes(stage) && (
                <div className="gift-landing" ref={giftLandingRef}>
                  <GiftScene
                    key={session}
                    size={GIFT_SIZE}
                    src={giftSrc}
                    tapKey={taps}
                    opened={broken}
                  />
                </div>
              )}
              <button
                type="button"
                className={`gift-hit ${stage === 'finished' ? 'is-village-entry' : ''}`}
                aria-label={stage === 'finished' ? 'Rejoignez le village pour prendre votre cadeau. Entrée : 1 dollar.' : 'Tap the gift to earn 10 points'}
                disabled={(stage !== 'playing' && stage !== 'finished') || (stage === 'finished' && walletBalanceCents < VILLAGE_ENTRY_COST_CENTS)}
                onClick={event => stage === 'finished' ? enterNextVillage() : tapGift(event)}
              />
              {(stage === 'finished' || (showGuidedTour && guidedTourStep === 2)) && (
                <div className="finished-entry-overlay">
                  <div className="entry-guide" aria-hidden="true">
                    {stage === 'finished' && <img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Main%20lev%C3%A9%20pointant%20vers%20le%20haut-1udZi82AdRODlrWIINuN0kxUoVEYEf.png" alt="" />}
                    <span>Rejoignez le village<br />pour prendre votre <strong>CADEAU</strong></span>
                  </div>
                  {walletBalanceCents < VILLAGE_ENTRY_COST_CENTS && (
                    <span className="entry-insufficient" role="status">Solde insuffisant</span>
                  )}
                </div>
              )}
            </div>
          </div>
          {roundSceneVisible && <p className="grinch-legend"><span className="grinch-dot">G</span>Small −5 · Large −10</p>}
        </section>

        {stage === 'winner' && (
          <WinnerCelebration
            name={`${sortedSeats[0].name}#${sortedSeats[0].tag}`}
            points={sortedSeats[0].points}
            villageNumber={village}
          />
        )}

        {stage === 'ranking' && (
          <div className="ranking-overlay">
            <RankingModal eyebrow={`Round ${roundIndex + 1} of ${GIFT_PHASES.length}`} title="Ranking" players={sortedSeats} />
          </div>
        )}

        {stage === 'intro' && (
          <div className="start-screen">
            <p className="start-kicker">Santa Hunt</p>
            <h2>La chasse aux cadeaux</h2>
            <p>Trois cadeaux, 20 secondes chacun. Tape pour gagner des points.</p>
            <button id="bouton-jouer" type="button" className="play-button" disabled={walletBalanceCents < VILLAGE_ENTRY_COST_CENTS} onClick={startGame}>JOUER — 1 $</button>
            {walletBalanceCents < VILLAGE_ENTRY_COST_CENTS && <p className="entry-insufficient">Solde insuffisant</p>}
            <p className="start-credits">Music: <a href="https://incompetech.com/music/royalty-free/" target="_blank" rel="noreferrer">Jingle Bells, Kevin MacLeod</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
          </div>
        )}

        {stage !== 'intro' && (
          <div className="bottom-area">
            <div className="game-status-row">
              <div className="game-status-pill" aria-label={`G balance: ${banked.toLocaleString('en-US')} G`}><span className="game-status-coin" aria-hidden="true">G</span><span><strong>{banked.toLocaleString('en-US')} G</strong></span></div>
              <div className="game-status-pill" aria-label={`Round timer: ${Math.ceil(Math.max(0, ROUND_MS - elapsed) / 1000)} seconds remaining`}><Clock3 size={17} aria-hidden="true" /><span>Round <strong>0:{String(Math.ceil(Math.max(0, ROUND_MS - elapsed) / 1000)).padStart(2, '0')}</strong></span></div>
            </div>
            <div className="bottom-controls">
              <div className="prize-panel panel"><Gift size={26} fill="currentColor" /><div><span>Prize to win</span><strong>{prize.toLocaleString('en-US')}</strong></div></div>
              <button type="button" className="claim-button" disabled={stage !== 'finished' || claimed} onClick={() => setClaimed(true)}>{claimed && <Check size={18} strokeWidth={3} />}<span>{claimed ? 'Withdrawn' : 'Withdraw'}</span></button>
              <button type="button" className="icon-button panel" aria-label={sound ? 'Mute music and sound effects' : 'Turn on music and sound effects'} title={sound ? 'Mute music and sound effects' : 'Turn on music and sound effects'} aria-pressed={sound} onClick={toggleSound}>{sound ? <Volume2 size={19} /> : <VolumeX size={19} />}</button>
            </div>
            <BottomNav />
          </div>
        )}
        {stage !== 'intro' && <ChatDrawer playerId={player.id} village={village} bots={chatBots} />}
        <GuidedTour active={showGuidedTour} onComplete={completeGuidedTour} onStepChange={setGuidedTourStep} />
      </div>
      <div className="outside-note">A small hunt, lots of magic. <span>Playable demo</span></div>
    </main>
  )
}
