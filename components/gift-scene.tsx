'use client'

import { useEffect, useRef, type CSSProperties } from 'react'
import { gsap } from 'gsap'

type Props = {
  size: number
  src: string
  tapKey: number
  opened: boolean
}

const random = (min: number, max: number) => min + Math.random() * (max - min)

export default function GiftScene({ size, src, tapKey, opened }: Props) {
  const art = useRef<HTMLImageElement>(null)

  useEffect(() => {
    if (!tapKey || !art.current) return
    gsap.fromTo(art.current, { scale: 0.93, rotate: random(-2, 2) }, { scale: 1, rotate: 0, duration: 0.3, ease: 'elastic.out(1,0.4)', overwrite: true })
  }, [tapKey])

  return (
    <div className={`pixi-gift ${opened ? 'gift-is-open' : ''}`} style={{ '--gift-size': `${size}px` } as CSSProperties}>
      <div className="gift-opening-glow" />
      <img ref={art} key={src} className="existing-gift-art" src={src} alt="" decoding="async" />
    </div>
  )
}
