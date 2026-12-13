'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type Sound = 'sleigh' | 'fall' | 'land' | 'ready' | 'tap' | 'trap' | 'coin' | 'win'
type Note = { frequency: number; delay: number; duration: number; volume: number }

const MUSIC_VOLUME = 0.28

const sounds: Record<Sound, Note[]> = {
  sleigh: [
    { frequency: 784, delay: 0, duration: .28, volume: .075 },
    { frequency: 988, delay: .14, duration: .3, volume: .065 },
    { frequency: 1175, delay: .28, duration: .4, volume: .065 },
  ],
  fall: [
    { frequency: 1175, delay: 0, duration: .22, volume: .055 },
    { frequency: 988, delay: .13, duration: .22, volume: .05 },
    { frequency: 784, delay: .26, duration: .3, volume: .055 },
  ],
  land: [
    { frequency: 523, delay: 0, duration: .26, volume: .065 },
    { frequency: 784, delay: .08, duration: .35, volume: .055 },
  ],
  ready: [
    { frequency: 784, delay: 0, duration: .18, volume: .055 },
    { frequency: 1047, delay: .13, duration: .3, volume: .06 },
  ],
  tap: [{ frequency: 1047, delay: 0, duration: .16, volume: .045 }],
  trap: [
    { frequency: 260, delay: 0, duration: .12, volume: .075 },
    { frequency: 185, delay: .08, duration: .2, volume: .07 },
  ],
  coin: [
    { frequency: 1318, delay: 0, duration: .12, volume: .075 },
    { frequency: 1760, delay: .08, duration: .22, volume: .065 },
  ],
  win: [
    { frequency: 523, delay: 0, duration: .3, volume: .07 },
    { frequency: 659, delay: .12, duration: .3, volume: .07 },
    { frequency: 784, delay: .24, duration: .34, volume: .07 },
    { frequency: 1047, delay: .39, duration: .55, volume: .075 },
  ],
}

export function useChristmasSounds() {
  const [enabled, setEnabled] = useState(false)
  const enabledRef = useRef(false)
  const contextRef = useRef<AudioContext | null>(null)
  const outputRef = useRef<GainNode | null>(null)
  const musicRef = useRef<HTMLAudioElement | null>(null)
  const activationRef = useRef(0)
  const winnerSongRef = useRef<HTMLAudioElement | null>(null)
  const coinSoundRef = useRef<HTMLAudioElement | null>(null)

  const playBubblePop = useCallback((context: AudioContext, output: GainNode) => {
    const t = context.currentTime
    const osc = context.createOscillator()
    const gain = context.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(680, t)
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.09)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
    osc.connect(gain).connect(output)
    osc.start(t)
    osc.stop(t + 0.13)
    osc.onended = () => { osc.disconnect(); gain.disconnect() }

    const length = Math.max(1, Math.floor(context.sampleRate * 0.03))
    const buffer = context.createBuffer(1, length, context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2
    const noise = context.createBufferSource()
    const noiseGain = context.createGain()
    const filter = context.createBiquadFilter()
    noise.buffer = buffer
    filter.type = 'bandpass'
    filter.frequency.value = 1400
    filter.Q.value = 0.7
    noiseGain.gain.setValueAtTime(0.11, t)
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03)
    noise.connect(filter).connect(noiseGain).connect(output)
    noise.start(t)
    noise.stop(t + 0.04)
    noise.onended = () => { noise.disconnect(); filter.disconnect(); noiseGain.disconnect() }
  }, [])

  const play = useCallback((sound: Sound) => {
    const context = contextRef.current
    const output = outputRef.current
    if (!enabledRef.current || !context || !output || context.state !== 'running') return

    if (sound === 'coin') {
      const coinSound = coinSoundRef.current ?? new Audio('/audio/wallet-reward.mp3')
      coinSoundRef.current = coinSound
      coinSound.currentTime = 0
      coinSound.volume = 0.6
      void coinSound.play().catch(error => console.error('Unable to play the coin reward sound.', error))
      return
    }

    if (sound === 'tap') {
      playBubblePop(context, output)
      return
    }

    const start = context.currentTime
    for (const note of sounds[sound]) {
      const at = start + note.delay
      for (const [ratio, level] of [[1, 1], [2.01, .22]] as const) {
        const oscillator = context.createOscillator()
        const envelope = context.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime(note.frequency * ratio, at)
        envelope.gain.setValueAtTime(.0001, at)
        envelope.gain.exponentialRampToValueAtTime(note.volume * level, at + .008)
        envelope.gain.exponentialRampToValueAtTime(.0001, at + note.duration)
        oscillator.connect(envelope).connect(output)
        oscillator.start(at)
        oscillator.stop(at + note.duration + .01)
        oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect() }
      }
    }
  }, [playBubblePop])

  const prime = useCallback(() => {
    try {
      const context = contextRef.current ?? new AudioContext()
      contextRef.current = context
      const output = outputRef.current ?? context.createGain()
      if (!outputRef.current) output.connect(context.destination)
      outputRef.current = output
      output.gain.setValueAtTime(1, context.currentTime)
      enabledRef.current = true
      setEnabled(true)
      const music = musicRef.current ?? new Audio('/jingle-bells.mp3')
      musicRef.current = music
      music.loop = true
      music.volume = MUSIC_VOLUME
      const start = () => { void music.play().catch(() => {}) }
      if (context.state === 'running') start()
      else void context.resume().then(start).catch(() => {})
    } catch {
      enabledRef.current = false
      setEnabled(false)
    }
  }, [])

  const toggle = useCallback(() => {
    if (enabledRef.current) {
      activationRef.current++
      enabledRef.current = false
      setEnabled(false)
      musicRef.current?.pause()
      winnerSongRef.current?.pause()
      coinSoundRef.current?.pause()
      if (contextRef.current && outputRef.current) {
        const gain = outputRef.current.gain
        gain.cancelScheduledValues(contextRef.current.currentTime)
        gain.setValueAtTime(0, contextRef.current.currentTime)
      }
      return
    }

    try {
      const context = contextRef.current ?? new AudioContext()
      contextRef.current = context
      const output = outputRef.current ?? context.createGain()
      if (!outputRef.current) output.connect(context.destination)
      outputRef.current = output
      output.gain.setValueAtTime(1, context.currentTime)
      enabledRef.current = true
      setEnabled(true)
      const activation = ++activationRef.current
      const music = musicRef.current ?? new Audio('/jingle-bells.mp3')
      musicRef.current = music
      music.loop = true
      music.volume = MUSIC_VOLUME
      void music.play().catch(() => {
        if (activationRef.current === activation) {
          enabledRef.current = false
          setEnabled(false)
        }
      })
      const start = () => {
        if (enabledRef.current && activationRef.current === activation) play('sleigh')
      }
      if (context.state === 'running') start()
      else void context.resume().then(start).catch(() => {})
    } catch {
      enabledRef.current = false
      setEnabled(false)
    }
  }, [play])

  useEffect(() => () => {
    activationRef.current++
    enabledRef.current = false
    musicRef.current?.pause()
    musicRef.current = null
    winnerSongRef.current?.pause()
    winnerSongRef.current = null
    coinSoundRef.current?.pause()
    coinSoundRef.current = null
    if (contextRef.current && contextRef.current.state !== 'closed') void contextRef.current.close().catch(() => {})
    contextRef.current = null
    outputRef.current = null
  }, [])

  const pauseMusic = useCallback(() => {
    musicRef.current?.pause()
  }, [])

  const resumeMusic = useCallback(() => {
    if (enabledRef.current) void musicRef.current?.play().catch(() => {})
  }, [])

  const playWinnerSong = useCallback(() => {
    if (!enabledRef.current) return
    const song = winnerSongRef.current ?? new Audio('/audio/fin-de-feu.mp3')
    winnerSongRef.current = song
    song.volume = MUSIC_VOLUME
    song.currentTime = 0
    void song.play().catch(() => {})
  }, [])

  const stopWinnerSong = useCallback(() => {
    winnerSongRef.current?.pause()
  }, [])

  return { enabled, toggle, play, prime, pauseMusic, resumeMusic, playWinnerSong, stopWinnerSong }
}
