'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

type GuidedTourProps = { active: boolean; onComplete: () => void; onStepChange: (step: number) => void }
type TourStep = { selector: string; text: string; position: 'below' | 'above' }
type Spotlight = { x: number; y: number; width: number; height: number; radius: number }
type DialogPosition = { left: number; top: number }

const HAND_IMAGE = 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Main%20lev%C3%A9%20pointant%20vers%20le%20haut-1udZi82AdRODlrWIINuN0kxUoVEYEf.png'
const STEP_DURATION_MS = 5_500
const DIALOG_WIDTH = 280
const DIALOG_HEIGHT = 150

const steps: TourStep[] = [
  { selector: '.player-chip', text: 'Changez votre photo de profil ici.', position: 'below' },
  { selector: '.wallet-pill', text: 'Le bouton + vous permet de rejoindre un autre village après la partie.', position: 'below' },
  { selector: '.entry-guide', text: 'Rejoignez le village pour prendre votre CADEAU.', position: 'above' },
  { selector: '.claim-button', text: 'Retirez vos gains avec le bouton Withdraw.', position: 'above' },
  { selector: '.gift-area', text: 'Tapotez le cadeau pendant la chasse pour gagner des points.', position: 'above' },
]

export default function GuidedTour({ active, onComplete, onStepChange }: GuidedTourProps) {
  const [stepIndex, setStepIndex] = useState(0)
  const [viewport, setViewport] = useState({ width: 1, height: 1 })
  const [spotlight, setSpotlight] = useState<Spotlight>({ x: 0, y: 0, width: 1, height: 1, radius: 14 })
  const [dialogPosition, setDialogPosition] = useState<DialogPosition>({ left: 12, top: 12 })
  const nextButtonRef = useRef<HTMLButtonElement>(null)
  const maskId = useId().replace(/:/g, '')
  const step = steps[stepIndex]

  useLayoutEffect(() => {
    if (!active) return

    const updatePosition = () => {
      const width = window.innerWidth
      const height = window.innerHeight
      const target = document.querySelector<HTMLElement>(step.selector)
      const rect = target?.getBoundingClientRect()
      const targetRect = rect ?? new DOMRect(width / 2 - 32, height / 2 - 32, 64, 64)
      // Padding stays under half the 6px gap between header chips so a neighbour never falls inside the frame.
      const pad = 2
      const targetX = Math.max(0, targetRect.left - pad)
      const targetY = Math.max(0, targetRect.top - pad)
      const targetWidth = Math.min(width - targetX, targetRect.width + pad * 2)
      const targetHeight = Math.min(height - targetY, targetRect.height + pad * 2)
      const targetRadius = target
        ? Math.min(parseFloat(getComputedStyle(target).borderTopLeftRadius) || 14, targetHeight / 2, targetWidth / 2) + pad
        : 14
      const cardWidth = Math.min(DIALOG_WIDTH, width - 24)
      const left = Math.max(12, Math.min(width - cardWidth - 12, targetRect.left + targetRect.width / 2 - cardWidth / 2))
      const preferredTop = step.position === 'below'
        ? targetRect.bottom + 72
        : targetRect.top - DIALOG_HEIGHT - 20
      const top = Math.max(12, Math.min(height - DIALOG_HEIGHT - 12, preferredTop))

      setViewport({ width, height })
      setSpotlight({ x: targetX, y: targetY, width: targetWidth, height: targetHeight, radius: targetRadius })
      setDialogPosition({ left, top })
    }

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [active, step])

  useEffect(() => {
    if (!active) return
    const timer = window.setTimeout(() => {
      if (stepIndex === steps.length - 1) onComplete()
      else {
        onStepChange(stepIndex + 1)
        setStepIndex(index => index + 1)
      }
    }, STEP_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [active, onComplete, onStepChange, stepIndex])

  useEffect(() => {
    if (active) nextButtonRef.current?.focus()
  }, [active, stepIndex])

  if (!active) return null

  function advanceStep() {
    if (stepIndex === steps.length - 1) onComplete()
    else {
      onStepChange(stepIndex + 1)
      setStepIndex(index => index + 1)
    }
  }

  return (
    <div className="guided-tour" role="dialog" aria-modal="true" aria-label="Guide de démarrage">
      <svg
        className="guided-tour-shade"
        width={viewport.width}
        height={viewport.height}
        viewBox={`0 0 ${viewport.width} ${viewport.height}`}
        aria-hidden="true"
      >
        <defs>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={viewport.width} height={viewport.height}>
            <rect width={viewport.width} height={viewport.height} fill="white" />
            <rect x={spotlight.x} y={spotlight.y} width={spotlight.width} height={spotlight.height} rx={spotlight.radius} fill="black" />
          </mask>
        </defs>
        <rect width={viewport.width} height={viewport.height} fill="#06102b" fillOpacity=".78" mask={`url(#${maskId})`} />
        <rect x={spotlight.x} y={spotlight.y} width={spotlight.width} height={spotlight.height} rx={spotlight.radius} fill="none" stroke="#ffdc62" strokeWidth="2" />
      </svg>
      <img
        className="guided-tour-target-hand"
        src={HAND_IMAGE}
        alt=""
        aria-hidden="true"
        style={{ left: Math.max(0, Math.min(viewport.width - 52, spotlight.x + spotlight.width - 12)), top: Math.max(0, Math.min(viewport.height - 52, spotlight.y + spotlight.height - 8)) }}
      />
      <section className="guided-tour-card" style={{ left: dialogPosition.left, top: dialogPosition.top }}>
        <p className="guided-tour-count" aria-live="polite">{stepIndex + 1}/5</p>
        <p className="guided-tour-text">{step.text}</p>
        <div className="guided-tour-actions">
          <button className="guided-tour-skip" type="button" onClick={onComplete}>Skip</button>
          <button ref={nextButtonRef} className="guided-tour-next" type="button" onClick={advanceStep}>Next</button>
        </div>
      </section>
    </div>
  )
}
