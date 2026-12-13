'use client'

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { gsap } from 'gsap'
import { Check, Clock3, Coins, Gift, Sparkles, Volume2, VolumeX } from 'lucide-react'
import BottomNav from './bottom-nav'
import ChatDrawer from './chat-drawer'
import GiftScene from './gift-scene'
import GuidedTour from './guided-tour'
import ProfileMenu from './profile-menu'
import PlayerTag from './player-tag'
import RankingModal, { type RankedPlayer } from './ranking-modal'
import RoomPicker, { VillageStatus } from './room-picker'
import { useChristmasSounds } from './use-christmas-sounds'
import WinnerCelebration from './winner-celebration'

type Stage = 'intro' | 'lobby' | 'flight' | 'falling' | 'countdown' | 'playing' | 'reveal' | 'ranking' | 'winner' | 'finished' | 'registration' | 'launching'
type ScoreEffect = { id: number; x: number; y: number; dx: number; dy: number; label: string; isPenalty: boolean }
type TapTarget = { x: number; y: number }
type Bomb = { id: number; kind: 'large' | 'small'; x: number; startX: number; targetY?: number; fall: number }
type Coin = { id: number; x: number; y: number; dx: number; dy: number; delay: number }
type LocalWallet = { version: 1; day: string; dailyPoints: number; points: number; gPoints: number; walletBalanceCents?: number; playerLevel?: number }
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

export type GamePlayer = { id: number; pseudo: string; countryCode: string; countryName: string; avatarUrl: string | null }
type PlayerWallet = {
  dailyPoints: number
  dailyPointsDay: string
  pointsBalance: number
  gBalance: number
  walletBalanceCents: number
  playerLevel: number
}

const VILLAGE_SIZE = 10
const ROUND_MS = 20_000
const COIN_LANDING_MS = 1_900
const REVEAL_MS = COIN_LANDING_MS + 2_000
const RANKING_MS = 5_000
const WINNER_MS = 15_000
const SESSION_REGISTRATION_MS = 60_000
const SESSION_LAUNCH_DELAY_MS = 15_000
const COIN_COUNT = 10
const STARTING_WALLET_BALANCE_CENTS = 1_500
const VILLAGE_ENTRY_COST_CENTS = 100
const WINNER_SHARE_PERCENT = 80
const WINNER_PAYOUT_CENTS = (VILLAGE_SIZE * VILLAGE_ENTRY_COST_CENTS * WINNER_SHARE_PERCENT) / 100
const GIFT_SIZE = 200
const TAP_POINTS = 10
const DAILY_POINTS_LIMIT = 1000
const LARGE_BOMB_PENALTY = 10
const SMALL_BOMB_PENALTY = 5
const LOCAL_WALLET_KEY = 'santa-hunt-wallet-v1'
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
const GIFT_STAGES: Stage[] = ['intro', 'lobby', 'flight', 'falling', 'countdown', 'playing', 'reveal', 'ranking', 'winner', 'finished', 'registration', 'launching']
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
  '/coin-tb-emblem.webp',
  '/victory-frame.webp',
  ...GIFT_PHASES.flatMap(phase => [phase.closed, phase.cracked, phase.opened]),
]

const random = (min: number, max: number) => min + Math.random() * (max - min)
const utcDay = () => new Date().toISOString().slice(0, 10)

function isLocalWallet(value: unknown): value is LocalWallet {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return record.version === 1
    && typeof record.day === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(record.day)
    && Number.isSafeInteger(record.dailyPoints)
    && Number(record.dailyPoints) >= 0
    && Number(record.dailyPoints) <= DAILY_POINTS_LIMIT
    && Number.isSafeInteger(record.points)
    && Number(record.points) >= 0
    && Number.isSafeInteger(record.gPoints)
    && Number(record.gPoints) >= 0
    && (record.walletBalanceCents === undefined || (Number.isSafeInteger(record.walletBalanceCents) && Number(record.walletBalanceCents) >= 0))
    && (record.playerLevel === undefined || (Number.isSafeInteger(record.playerLevel) && Number(record.playerLevel) >= 1))
}

function AnimatedPoints({ value, decimalPlaces }: { value: number; decimalPlaces?: number }) {
  const formatted = decimalPlaces === undefined ? value.toLocaleString('fr-FR') : value.toFixed(decimalPlaces)
  return (
    <strong className="points-odometer" aria-label={`${formatted} points`}>
      {Array.from(formatted).map((digit, index) => digit === '\u202f' || digit === ' '
        ? <span key={`separator-${index}`} className="points-odometer-separator" aria-hidden="true">{digit}</span>
        : <span key={`window-${index}`} className="points-odometer-window" aria-hidden="true"><span key={digit} className="points-odometer-digit">{digit}</span></span>)}
    </strong>
  )
}

export default function SantaGame({ player, wallet: initialWallet }: { player: GamePlayer; wallet?: PlayerWallet }) {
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
  const [sessionBreakSeconds, setSessionBreakSeconds] = useState(SESSION_REGISTRATION_MS / 1000)
  const [elapsed, setElapsed] = useState(0)
  const [taps, setTaps] = useState(0)
  const [nextSessionJoined, setNextSessionJoined] = useState(false)
  const [isSpectating, setIsSpectating] = useState(false)
  const [dailyPoints, setDailyPoints] = useState(0)
  const [pointsBalance, setPointsBalance] = useState(0)
  const [gBalance, setGBalance] = useState(0)
  const [walletReady, setWalletReady] = useState(false)
  const [walletStorageWarning, setWalletStorageWarning] = useState('')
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
  const dailyPointsRef = useRef(0)
  const pointsBalanceRef = useRef(0)
  const gBalanceRef = useRef(0)
  const walletDayRef = useRef('')
  const walletWriteChain = useRef(Promise.resolve())
  const roundStartRef = useRef(0)
  const nextEffectId = useRef(0)
  const nextBombId = useRef(0)
  const nextSessionJoinedRef = useRef(false)
  const lastTapTarget = useRef<TapTarget>({ x: 50, y: 50 })
  const pendingTapTarget = useRef<{ target: TapTarget; capturedAt: number } | null>(null)
  const recentTapTargets = useRef<TapTarget[]>([])
  const frameRef = useRef<HTMLDivElement>(null)
  const sleighRef = useRef<HTMLDivElement>(null)
  const giftAreaRef = useRef<HTMLDivElement>(null)
  const giftLandingRef = useRef<HTMLDivElement>(null)
  const balanceRef = useRef<HTMLDivElement>(null)
  const sessionBalanceRef = useRef<HTMLDivElement>(null)
  const settledVillageRef = useRef<number | null>(null)

  const phase = GIFT_PHASES[roundIndex]
  const broken = giftLevel === 2
  const giftSrc = [phase.closed, phase.cracked, phase.opened][giftLevel]
  const sortedSeats = [...seats].sort((a, b) => b.points - a.points)
  const sessionScore = seats.find(seat => seat.isYou)?.points ?? 0
  const chatBots = useMemo(
    () => seats.filter(seat => !seat.isYou && seat.tag !== undefined).map(seat => ({ id: seat.id, name: seat.name, tag: seat.tag as number, countryCode: seat.countryCode })),
    [seats],
  )
  const playerWonRound = sortedSeats[0]?.isYou === true
  const prize = PRIZES[(village - 1) % PRIZES.length]
  const roundSecondsRemaining = stage === 'intro' ? 0 : Math.ceil(Math.max(0, ROUND_MS - elapsed) / 1000)
  const dailyGoalReached = dailyPoints >= DAILY_POINTS_LIMIT
  const isNextSessionPhase = stage === 'registration' || stage === 'launching'
  const displayedVillage = isNextSessionPhase ? village + 1 : village
  const displayedSeats = isNextSessionPhase ? (nextSessionJoined ? 1 : 0) : seats.length
  const giftIsVillageEntry = (stage === 'registration' && !nextSessionJoined) || (stage === 'intro' && dailyGoalReached)
  const giftIsDisabled = stage === 'intro'
    ? !walletReady || (dailyGoalReached && walletBalanceCents < VILLAGE_ENTRY_COST_CENTS)
    : stage === 'registration'
      ? nextSessionJoined || walletBalanceCents < VILLAGE_ENTRY_COST_CENTS
      : stage !== 'playing' || isSpectating
  const summaryVisible = SUMMARY_STAGES.includes(stage)
  const roundSceneVisible = ROUND_SCENE_STAGES.includes(stage)
  const showWaitingPanels = (stage === 'intro' && dailyGoalReached)
    || (stage !== 'intro' && !hasStartedPlaying && !roundSceneVisible)
    || stage === 'finished'
    || stage === 'registration'
    || stage === 'launching'
  const completeGuidedTour = useCallback(() => setShowGuidedTour(false), [])

  const statusCopy: Record<Stage, { title: string; text: string }> = {
    intro: { title: 'ENTRAÎNEMENT', text: 'Touchez le cadeau pour gagner vos points gratuits du jour.' },
    lobby: { title: isSpectating ? 'SESSION EN COURS' : 'SEATS FILLING', text: isSpectating ? 'Inscriptions fermées. Vous pourrez rejoindre le prochain village.' : assetsReady ? `${seats.length}/${VILLAGE_SIZE} explorers seated` : 'Loading the gifts...' },
    flight: { title: 'GET SET!', text: 'Santa is arriving!' },
    falling: { title: 'GET SET!', text: 'A gift is falling from the sky!' },
    countdown: { title: 'GET SET!', text: 'Get ready, the hunt begins!' },
    playing: { title: 'YOUR TURN!', text: 'Tap the gift to crack it open!' },
    reveal: { title: 'WELL DONE!', text: broken ? 'The gift is open!' : 'Round points secured!' },
    ranking: { title: 'RANKING', text: `Round ${roundIndex + 1} results` },
    winner: { title: 'CONGRATULATIONS!', text: 'We have a champion' },
    finished: { title: 'VILLAGE DONE!', text: 'Final ranking is in' },
    registration: {
      title: 'INSCRIPTIONS OUVERTES',
      text: nextSessionJoined ? 'Votre place est réservée pour la prochaine session.' : 'Rejoignez votre village avant la fermeture pour participer.',
    },
    launching: { title: 'PRÉPARATION DU VILLAGE', text: 'Les inscriptions sont fermées. La prochaine session démarre bientôt.' },
  }

  useEffect(() => {
    const today = utcDay()
    if (initialWallet) {
      const currentDayPoints = initialWallet.dailyPointsDay === today ? initialWallet.dailyPoints : 0
      dailyPointsRef.current = currentDayPoints
      pointsBalanceRef.current = initialWallet.pointsBalance
      gBalanceRef.current = initialWallet.gBalance
      walletDayRef.current = today
      setDailyPoints(currentDayPoints)
      setPointsBalance(initialWallet.pointsBalance)
      setGBalance(initialWallet.gBalance)
      setWalletBalanceCents(initialWallet.walletBalanceCents)
      setPlayerLevel(initialWallet.playerLevel)
      setWalletReady(true)
      return
    }

    let wallet: LocalWallet = { version: 1, day: today, dailyPoints: 0, points: 0, gPoints: 0 }

    try {
      const stored = window.localStorage.getItem(`${LOCAL_WALLET_KEY}:${player.id}`)
      if (stored) {
        const parsed: unknown = JSON.parse(stored)
        if (isLocalWallet(parsed)) {
          wallet = {
            ...parsed,
            day: today,
            dailyPoints: parsed.day === today ? parsed.dailyPoints : 0,
          }
        } else {
          console.error('Stored Santa Hunt wallet has an invalid shape.')
          setWalletStorageWarning('Le stockage local est invalide ; cette progression ne sera pas conservée.')
        }
      }
    } catch (error) {
      console.error('Unable to read the local Santa Hunt wallet.', error)
      setWalletStorageWarning('Le stockage local est indisponible ; cette progression ne sera pas conservée.')
    }

    dailyPointsRef.current = wallet.dailyPoints
    pointsBalanceRef.current = wallet.points
    gBalanceRef.current = wallet.gPoints
    walletDayRef.current = today
    setDailyPoints(wallet.dailyPoints)
    setPointsBalance(wallet.points)
    setGBalance(wallet.gPoints)
    setWalletBalanceCents(wallet.walletBalanceCents ?? STARTING_WALLET_BALANCE_CENTS)
    setPlayerLevel(wallet.playerLevel ?? 1)
    setWalletReady(true)
  }, [initialWallet, player.id])

  useEffect(() => {
    if (!walletReady) return
    if (initialWallet) {
      const timer = window.setTimeout(() => {
        const wallet = {
          dailyPoints,
          dailyPointsDay: walletDayRef.current || utcDay(),
          pointsBalance,
          gBalance,
          walletBalanceCents,
          playerLevel,
        }
        walletWriteChain.current = walletWriteChain.current.then(async () => {
          const response = await fetch('/api/wallet', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(wallet),
          })
          if (!response.ok) throw new Error(`Wallet save failed with status ${response.status}.`)
          setWalletStorageWarning('')
        }).catch(error => {
          console.error('Unable to save the Santa Hunt wallet to the account.', error)
          setWalletStorageWarning('Impossible de sauvegarder le solde du compte. Vérifiez votre connexion.')
        })
      }, 400)
      return () => window.clearTimeout(timer)
    }

    try {
      const wallet: LocalWallet = {
        version: 1,
        day: walletDayRef.current || utcDay(),
        dailyPoints,
        points: pointsBalance,
        gPoints: gBalance,
        walletBalanceCents,
        playerLevel,
      }
      window.localStorage.setItem(`${LOCAL_WALLET_KEY}:${player.id}`, JSON.stringify(wallet))
    } catch (error) {
      console.error('Unable to save the local Santa Hunt wallet.', error)
      setWalletStorageWarning('Le stockage local est indisponible ; cette progression ne sera pas conservée.')
    }
  }, [dailyPoints, gBalance, initialWallet, player.id, playerLevel, pointsBalance, walletBalanceCents, walletReady])

  useEffect(() => {
    if (!walletReady) return
    const checkUtcDay = () => {
      const today = utcDay()
      if (walletDayRef.current === today) return
      walletDayRef.current = today
      dailyPointsRef.current = 0
      setDailyPoints(0)
    }
    const timer = window.setInterval(checkUtcDay, 15_000)
    return () => window.clearInterval(timer)
  }, [walletReady])

  function changePointsBalance(amount: number) {
    const next = Math.max(0, pointsBalanceRef.current + amount)
    pointsBalanceRef.current = next
    setPointsBalance(next)
  }

  function changeGBalance(amount: number) {
    const next = Math.max(0, gBalanceRef.current + amount)
    gBalanceRef.current = next
    setGBalance(next)
  }

  function synchronizeUtcDay() {
    const today = utcDay()
    if (walletDayRef.current === today) return
    walletDayRef.current = today
    dailyPointsRef.current = 0
    setDailyPoints(0)
  }

  function addScoreEffect(event: MouseEvent<HTMLButtonElement>, label: string, isPenalty = false) {
    const frame = frameRef.current?.getBoundingClientRect()
    const target = event.currentTarget.getBoundingClientRect()
    const clientX = event.detail ? event.clientX : target.left + target.width / 2
    const clientY = event.detail ? event.clientY : target.top + target.height / 2
    const x = frame ? clientX - frame.left : 0
    const y = frame ? clientY - frame.top : 0
    let dx = 0
    let dy = isPenalty ? -48 : 0

    const balanceTarget = stage === 'playing' ? sessionBalanceRef.current : balanceRef.current
    if (!isPenalty && frame && balanceTarget) {
      const balance = balanceTarget.getBoundingClientRect()
      dx = balance.left + balance.width / 2 - frame.left - x
      dy = balance.top + balance.height / 2 - frame.top - y
    }

    setEffects(previous => [...previous.slice(-19), {
      id: nextEffectId.current++,
      x,
      y,
      dx,
      dy,
      label,
      isPenalty,
    }])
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
    lastTapTarget.current = { x: 50, y: 50 }
    pendingTapTarget.current = null
    recentTapTargets.current = []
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
    synchronizeUtcDay()
    if (stage !== 'intro' || !walletReady || dailyPointsRef.current < DAILY_POINTS_LIMIT || walletBalanceCents < VILLAGE_ENTRY_COST_CENTS) return
    setWalletBalanceCents(balance => balance - VILLAGE_ENTRY_COST_CENTS)
    setIsSpectating(false)
    setSeats([you])
    setRoundIndex(0)
    setClaimed(false)
    requestGameFullscreen()
    primeSound()
    setGuidedTourStep(0)
    setShowGuidedTour(true)
    setStage('lobby')
  }

  function startNextVillage(joined: boolean) {
    const nextVillage = village + 1
    setHasStartedPlaying(false)
    setIsSpectating(!joined)
    nextSessionJoinedRef.current = false
    setNextSessionJoined(false)
    setVillage(nextVillage)
    setSeats(joined ? [you] : [{
      id: `bot-${nextVillage}-0`,
      name: BOT_NAMES[BOT_NAMES.length - 1],
      tag: 1000 + nextVillage * 10,
      countryCode: BOT_COUNTRIES[BOT_COUNTRIES.length - 1].code,
      countryName: BOT_COUNTRIES[BOT_COUNTRIES.length - 1].name,
      points: 0,
    }])
    setRoundIndex(0)
    setClaimed(false)
    setStage('lobby')
  }

  function joinNextSession() {
    if (stage !== 'registration' || nextSessionJoinedRef.current || walletBalanceCents < VILLAGE_ENTRY_COST_CENTS) return
    setWalletBalanceCents(balance => balance - VILLAGE_ENTRY_COST_CENTS)
    nextSessionJoinedRef.current = true
    setNextSessionJoined(true)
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
    const gap = Math.round(pacing.every * 0.65)
    let lastLargeX = 50
    let largeTimer = 0
    let trapTimer = 0

    const spawnLargeBomb = () => {
      let x = random(8, 88)
      while (Math.abs(x - lastLargeX) < 22) x = random(8, 88)
      lastLargeX = x
      const largeBomb: Bomb = { id: nextBombId.current++, kind: 'large', x, startX: x, fall: pacing.fall }
      setBombs(previous => [...previous.slice(-9), largeBomb])
      largeTimer = window.setTimeout(spawnLargeBomb, gap * 2)
    }

    const spawnTrapWave = () => {
      const tapTargets = recentTapTargets.current.slice(-3).reverse()
      if (tapTargets.length > 0) {
        const count = Math.random() < 0.5 ? 2 : 3
        const wave = Array.from({ length: count }, (_, index): Bomb => {
          const startX = index % 2 === 0 ? 4 : 96
          const target = tapTargets[index % tapTargets.length] ?? lastTapTarget.current
          return {
            id: nextBombId.current++,
            kind: 'small',
            x: target.x,
            startX,
            targetY: target.y,
            fall: pacing.fall,
          }
        })
        setBombs(previous => [...previous.slice(-9), ...wave])
      }
      trapTimer = window.setTimeout(spawnTrapWave, random(1400, 3200))
    }

    largeTimer = window.setTimeout(spawnLargeBomb, gap)
    trapTimer = window.setTimeout(spawnTrapWave, random(gap, gap * 3))
    return () => {
      window.clearTimeout(largeTimer)
      window.clearTimeout(trapTimer)
    }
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
    const balance = sessionBalanceRef.current?.getBoundingClientRect()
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
      setSeats(previous => previous.map(seat => seat.isYou
        ? { ...seat, points: seat.points + bonus }
        : { ...seat, points: seat.points + bonus }))
      setCoins([])
      if (sessionBalanceRef.current) gsap.fromTo(sessionBalanceRef.current, { scale: 1.12 }, { scale: 1, duration: 0.4, ease: 'back.out(2)', overwrite: true })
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
          playSound('coin')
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

  useEffect(() => {
    if (stage !== 'finished') return
    if (settledVillageRef.current === village) return
    settledVillageRef.current = village
    const finalScore = seats.find(seat => seat.isYou)?.points ?? 0
    if (finalScore <= 0) {
      setCoins([])
      setSessionBreakSeconds(SESSION_REGISTRATION_MS / 1000)
      setStage('registration')
      return
    }

    const frame = frameRef.current?.getBoundingClientRect()
    const source = sessionBalanceRef.current?.getBoundingClientRect()
    const target = balanceRef.current?.getBoundingClientRect()
    if (frame && source && target) {
      const fromX = source.left + source.width / 2 - frame.left
      const fromY = source.top + source.height / 2 - frame.top
      const toX = target.left + target.width / 2 - frame.left
      const toY = target.top + target.height / 2 - frame.top
      setCoins(Array.from({ length: COIN_COUNT }, (_, index): Coin => {
        const x = fromX + random(-14, 14)
        const y = fromY + random(-10, 10)
        return {
          id: nextEffectId.current++,
          x,
          y,
          dx: toX - x,
          dy: toY - y,
          delay: index * 65,
        }
      }))
    }

    changePointsBalance(finalScore)
    playSound('coin')
    if (balanceRef.current) {
      gsap.fromTo(balanceRef.current, { scale: 1.16, filter: 'brightness(1.6)' }, {
        scale: 1,
        filter: 'brightness(1)',
        duration: 0.6,
        ease: 'back.out(2)',
        overwrite: true,
      })
    }

    const transferTimer = window.setTimeout(() => {
      setCoins([])
      setSessionBreakSeconds(SESSION_REGISTRATION_MS / 1000)
      setStage('registration')
    }, COIN_LANDING_MS + 250)
    return () => window.clearTimeout(transferTimer)
  }, [stage, village, seats, playSound])

  useEffect(() => {
    if (!isNextSessionPhase) return
    const phase = stage
    const duration = phase === 'registration' ? SESSION_REGISTRATION_MS : SESSION_LAUNCH_DELAY_MS
    const deadline = Date.now() + duration
    let lastSeconds = Math.ceil(duration / 1000)
    setSessionBreakSeconds(lastSeconds)

    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      if (remaining !== lastSeconds) {
        lastSeconds = remaining
        setSessionBreakSeconds(remaining)
      }
      if (remaining > 0) return

      window.clearInterval(timer)
      if (phase === 'registration') {
        setSessionBreakSeconds(SESSION_LAUNCH_DELAY_MS / 1000)
        setStage('launching')
      } else {
        startNextVillage(nextSessionJoinedRef.current)
      }
    }, 250)
    return () => window.clearInterval(timer)
  }, [stage])

  function removeBomb(id: number) {
    setBombs(previous => previous.filter(bomb => bomb.id !== id))
  }

  function getTapTarget(clientX: number, clientY: number): TapTarget | null {
    const frame = frameRef.current?.getBoundingClientRect()
    if (!frame || frame.width <= 0 || frame.height <= 0) return null
    return {
      x: Math.min(100, Math.max(0, ((clientX - frame.left) / frame.width) * 100)),
      y: Math.min(100, Math.max(0, ((clientY - frame.top) / frame.height) * 100)),
    }
  }

  function captureGiftPointer(event: ReactPointerEvent<HTMLButtonElement>) {
    if (stage !== 'playing' || event.button !== 0) return
    const target = getTapTarget(event.clientX, event.clientY)
    if (target) pendingTapTarget.current = { target, capturedAt: performance.now() }
  }

  function hitGrinchBomb(id: number, kind: Bomb['kind'], event: MouseEvent<HTMLButtonElement>) {
    removeBomb(id)
    const penalty = kind === 'small' ? SMALL_BOMB_PENALTY : LARGE_BOMB_PENALTY
    const shield = kind === 'small' ? Math.min(gBalanceRef.current, penalty) : 0
    const scorePenalty = penalty - shield
    if (shield > 0) changeGBalance(-shield)
    if (scorePenalty > 0) {
      pointsRef.current = Math.max(0, pointsRef.current - scorePenalty)
      setSeats(previous => previous.map(seat => seat.isYou ? { ...seat, points: Math.max(0, seat.points - scorePenalty) } : seat))
    }
    const penaltyLabel = shield > 0 && scorePenalty > 0
      ? `−${shield} G · −${scorePenalty}`
      : `−${penalty}${shield > 0 ? ' G' : ''}`
    addScoreEffect(event, penaltyLabel, true)
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([90, 40, 140, 50, 220])
    playSound(kind === 'small' ? 'trap' : 'fall')
  }

  function tapGift(event: MouseEvent<HTMLButtonElement>) {
    if (stage !== 'playing') return
    const target = event.currentTarget.getBoundingClientRect()
    const pending = pendingTapTarget.current
    pendingTapTarget.current = null
    const hasFreshPointerTarget = pending && performance.now() - pending.capturedAt < 1000
    const clickTarget = event.detail > 0 ? getTapTarget(event.clientX, event.clientY) : null
    const centerTarget = getTapTarget(target.left + target.width / 2, target.top + target.height / 2)
    const tapTarget = (hasFreshPointerTarget ? pending.target : null) ?? clickTarget ?? centerTarget
    if (tapTarget) {
      lastTapTarget.current = tapTarget
      recentTapTargets.current = [...recentTapTargets.current.slice(-4), tapTarget]
    }
    addScoreEffect(event, `+${TAP_POINTS}`)
    pointsRef.current += TAP_POINTS
    tapsRef.current += 1
    setTaps(tapsRef.current)
    setSeats(previous => previous.map(seat => seat.isYou ? { ...seat, points: seat.points + TAP_POINTS } : seat))
    if (sessionBalanceRef.current) gsap.fromTo(sessionBalanceRef.current, { scale: 1.08 }, { scale: 1, duration: 0.16, ease: 'power2.out', overwrite: true })
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8)
    playSound('tap')
  }

  function collectDailyPoints(event: MouseEvent<HTMLButtonElement>) {
    if (stage !== 'intro' || !walletReady) return
    synchronizeUtcDay()
    const remaining = DAILY_POINTS_LIMIT - dailyPointsRef.current
    if (remaining <= 0) return

    const awarded = Math.min(TAP_POINTS, remaining)
    dailyPointsRef.current += awarded
    setDailyPoints(dailyPointsRef.current)
    changePointsBalance(awarded)
    addScoreEffect(event, `+${awarded}`)
    playSound('tap')
  }

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    void navigator.serviceWorker.register('/sw.js').catch(() => {})
  }, [])

  return (
    <main className="game-page font-sans">
      <div className="game-frame" ref={frameRef}>
        <div className={`scene-background ${stage === 'intro' ? 'is-practice-scene' : ''}`} aria-hidden="true" />
        <div className="snow snow-one" aria-hidden="true" />
        <div className="snow snow-two" aria-hidden="true" />
        {(!summaryVisible || stage === 'finished') && (
          <div key={session} ref={sleighRef} className="sleigh-flight" aria-hidden="true"><img src="/sleigh.webp" alt="" decoding="async" /></div>
        )}
        {stage !== 'intro' && stage !== 'registration' && stage !== 'launching' && !isSpectating && (
          <div ref={sessionBalanceRef} className="session-score-badge" aria-label={`${sessionScore.toFixed(2)} points`}>
            <img className="coin-medal session-score-coin" src="/coin-tb-emblem.webp" alt="" aria-hidden="true" width="18" height="18" />
            <AnimatedPoints value={sessionScore} decimalPlaces={2} />
          </div>
        )}
        <div className={`score-effects ${stage === 'finished' ? 'is-transfer' : ''}`} aria-hidden="true">
          {effects.map(effect => (
            <div
              key={effect.id}
              className={`score-effect ${effect.isPenalty ? 'is-penalty' : ''}`}
              style={{ left: effect.x, top: effect.y, '--dx': `${effect.dx}px`, '--dy': `${effect.dy}px` } as CSSProperties}
              onAnimationEnd={() => setEffects(previous => previous.filter(item => item.id !== effect.id))}
            >
              {effect.isPenalty
                ? <span className="flying-coin is-penalty">!</span>
                : <img className="flying-coin is-points" src="/coin-tb-emblem.webp" alt="" aria-hidden="true" width="20" height="20" />}
              <strong>{effect.label}</strong>
            </div>
          ))}
          {coins.map(coin => (
            <img
              key={coin.id}
              className="point-coin"
              src="/coin-tb-emblem.webp"
              alt=""
              aria-hidden="true"
              width="22"
              height="22"
              draggable={false}
              style={{ left: coin.x, top: coin.y, animationDelay: `${coin.delay}ms`, '--dx': `${coin.dx}px`, '--dy': `${coin.dy}px` } as CSSProperties}
            />
          ))}
        </div>
        {stage === 'playing' && bombs.map(bomb => (
          <button
            key={bomb.id}
            type="button"
            className={`grinch-bomb ${bomb.kind === 'small' ? 'is-trap' : ''}`}
            style={(() => {
              const frame = frameRef.current?.getBoundingClientRect()
              const isTrap = bomb.kind === 'small'
              const startY = isTrap ? -42 : -58
              const bombHeight = isTrap ? 34 : 40
              const targetDy = ((bomb.targetY ?? 0) / 100) * (frame?.height ?? 0) - startY - bombHeight / 2
              const targetDx = (bomb.x - bomb.startX) * ((frame?.width ?? 0) / 100)
              return {
                left: `${bomb.startX}%`,
                '--bomb-dx': `${targetDx}px`,
                '--bomb-mid-dx': `${targetDx / 2}px`,
                '--bomb-dy': `${targetDy}px`,
                '--bomb-mid-dy': `${targetDy / 2}px`,
                '--bomb-fall': `${bomb.fall}ms`,
              } as CSSProperties
            })()}
            aria-label={`${bomb.kind === 'small' ? 'Small targeted Grinch trap' : 'Large Grinch bomb'}. Tapping it costs ${bomb.kind === 'small' ? SMALL_BOMB_PENALTY : LARGE_BOMB_PENALTY} points`}
            onAnimationEnd={event => { if (event.target === event.currentTarget) removeBomb(bomb.id) }}
            onClick={event => hitGrinchBomb(bomb.id, bomb.kind, event)}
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
          <ProfileMenu player={player} level={playerLevel} />
          <div className="header-balance-group">
            <div className="coins-chip panel" ref={balanceRef}><img className="coin-medal global-coin-medal" src="/coin-tb-emblem.webp" alt="" aria-hidden="true" width="28" height="28" /><AnimatedPoints value={pointsBalance} /><span className="coin-label">Points</span></div>
            <RoomPicker
              balance={walletBalanceCents / 100}
              onJoin={stage === 'registration' && !nextSessionJoined && walletBalanceCents >= VILLAGE_ENTRY_COST_CENTS
                ? joinNextSession
                : stage === 'intro' && giftIsVillageEntry && walletBalanceCents >= VILLAGE_ENTRY_COST_CENTS
                  ? startGame
                  : undefined}
            />
          </div>
        </header>

        <h1 className="sr-only">Bounty Hunters — chasse aux cadeaux</h1>
        <p className="sr-only">The hunt is open. Tap the gift as fast as you can for 10 points per tap.</p>

        <section className={`game-content ${showWaitingPanels ? 'is-waiting' : ''} ${stage === 'intro' && !dailyGoalReached ? 'is-practice' : ''} ${roundSceneVisible ? 'is-round' : ''} ${stage === 'finished' || stage === 'launching' || (stage === 'intro' && dailyGoalReached) ? 'is-finished' : ''} ${summaryVisible && stage !== 'finished' ? 'is-ranking' : ''}`} aria-label="Gift hunt">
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
                <VillageStatus village={displayedVillage} seats={displayedSeats} capacity={VILLAGE_SIZE} />
                <div className="phase-sign">
                  <span className="phase-icon"><Sparkles size={17} /></span>
                  <div><strong>{statusCopy[stage].title}</strong><span>{statusCopy[stage].text}</span></div>
                </div>
              </div>
            )}
          </div>
          <div className="countdown-space" aria-live="polite">
            {stage === 'registration' ? (
              <div className="session-countdown">
                <strong>{Math.floor(sessionBreakSeconds / 60)}:{String(sessionBreakSeconds % 60).padStart(2, '0')}</strong>
                <span>{nextSessionJoined ? 'PLACE RÉSERVÉE' : 'INSCRIPTIONS OUVERTES'}</span>
                <p>{nextSessionJoined
                  ? 'Votre place est réservée. Les inscriptions ferment à la fin du compte à rebours.'
                  : 'Rejoignez votre village avant la fermeture pour participer à la prochaine session.'}</p>
              </div>
            ) : stage === 'launching' ? (
              <div className="session-countdown is-launching">
                <strong>0:{String(sessionBreakSeconds).padStart(2, '0')}</strong>
                <span>INSCRIPTIONS FERMÉES</span>
                <p>Le village se prépare. La session démarre dans quelques instants.</p>
              </div>
            ) : stage === 'countdown' ? <div className="countdown"><span>{countdown}</span><small>READY?</small></div>
              : stage === 'playing' && taps === 0 ? <div className="go-label">LET&apos;S GO!</div>
              : stage === 'lobby' ? <div className="go-label">{assetsReady ? 'Waiting for players' : 'Loading...'}</div>
              : stage === 'intro' && dailyGoalReached ? <div className="go-label">Waiting for players</div>
              : stage === 'finished' ? <div className="go-label">Transfert des points...</div>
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
                    tapKey={stage === 'intro' ? dailyPoints : taps}
                    opened={broken}
                  />
                </div>
              )}
              <button
                type="button"
                className={`gift-hit ${giftIsVillageEntry ? 'is-village-entry' : ''}`}
                onPointerDown={captureGiftPointer}
                onPointerUp={captureGiftPointer}
                onPointerCancel={() => { pendingTapTarget.current = null }}
                aria-label={giftIsVillageEntry
                  ? 'Rejoignez le village pour prendre votre cadeau. Entrée : 1 dollar.'
                  : stage === 'intro' ? 'Touchez le cadeau pour collecter 10 points gratuits' : 'Tap the gift to earn 10 points'}
                disabled={giftIsDisabled}
                onClick={event => stage === 'registration'
                  ? joinNextSession()
                  : stage === 'intro'
                    ? dailyGoalReached ? startGame() : collectDailyPoints(event)
                    : tapGift(event)}
              />
              {(giftIsVillageEntry || (showGuidedTour && guidedTourStep === 2)) && (
                <div className="finished-entry-overlay">
                  <div className="entry-guide" aria-hidden="true">
                    {giftIsVillageEntry && <img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Main%20lev%C3%A9%20pointant%20vers%20le%20haut-1udZi82AdRODlrWIINuN0kxUoVEYEf.png" alt="" />}
                    <span>{stage === 'registration'
                      ? <>Réservez votre place<br />avant la fermeture</>
                      : <>Rejoignez le village<br />pour prendre votre <strong>CADEAU</strong></>}</span>
                  </div>
                  {walletBalanceCents < VILLAGE_ENTRY_COST_CENTS && (
                    <span className="entry-insufficient" role="status">Solde insuffisant</span>
                  )}
                </div>
              )}
            </div>
            {stage === 'intro' && !dailyGoalReached && (
              <div className="daily-progress" role="status" aria-live="polite">
                {dailyPoints}/{DAILY_POINTS_LIMIT}
              </div>
            )}
          </div>
          {roundSceneVisible && <p className="grinch-legend"><span className="grinch-dot">G</span>Piège : −5 G · grosse bombe : −10 points</p>}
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

        <div className="bottom-area">
          <div className="game-status-row">
            <div className="game-status-pill" aria-label={`Solde G : ${gBalance.toLocaleString('fr-FR')} points`}><span className="game-status-coin" aria-hidden="true">G</span><span><strong>{gBalance.toLocaleString('fr-FR')} G</strong></span></div>
            <div className="game-status-pill" aria-label={`Round timer: ${roundSecondsRemaining} seconds remaining`}><Clock3 size={17} aria-hidden="true" /><span>Round <strong>0:{String(roundSecondsRemaining).padStart(2, '0')}</strong></span></div>
          </div>
          {walletStorageWarning && <p className="local-wallet-warning" role="status">{walletStorageWarning}</p>}
          <div className="bottom-controls">
            <div className="prize-panel panel"><Gift size={26} fill="currentColor" /><div><span>Prize to win</span><strong>{prize.toLocaleString('en-US')}</strong></div></div>
            <button type="button" className="claim-button" disabled={stage !== 'finished' || claimed} onClick={() => setClaimed(true)}>{claimed && <Check size={18} strokeWidth={3} />}<span>{claimed ? 'Withdrawn' : 'Withdraw'}</span></button>
            <button type="button" className="icon-button panel" aria-label={sound ? 'Mute music and sound effects' : 'Turn on music and sound effects'} title={sound ? 'Mute music and sound effects' : 'Turn on music and sound effects'} aria-pressed={sound} onClick={toggleSound}>{sound ? <Volume2 size={19} /> : <VolumeX size={19} />}</button>
          </div>
          <BottomNav />
        </div>
        {stage !== 'intro' && <ChatDrawer playerId={player.id} village={village} bots={chatBots} avatarUrl={player.avatarUrl} soundEnabled={sound} />}
        <GuidedTour active={showGuidedTour} onComplete={completeGuidedTour} onStepChange={setGuidedTourStep} />
      </div>
      <div className="outside-note">A small hunt, lots of magic. <span>Playable demo</span></div>
    </main>
  )
}
