'use client'

import { useActionState, useEffect, useState, type KeyboardEvent } from 'react'
import { joinVillage, type JoinState } from '@/app/actions/join'
import CountryPicker from './country-picker'

type JoinFormProps = {
  countries: { code: string; name: string }[]
  referrerId?: number
}

type Step = 'pseudo' | 'country' | 'email' | 'password' | 'submit'

const initialState: JoinState = {}
const PSEUDO_PATTERN = /^[\p{L}\p{N}_.-]{2,5}$/u
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const STEPS: Step[] = ['pseudo', 'country', 'email', 'password', 'submit']

export default function JoinForm({ countries, referrerId }: JoinFormProps) {
  const [state, action, pending] = useActionState(joinVillage, initialState)
  const [step, setStep] = useState<Step>('pseudo')
  const [pseudo, setPseudo] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [countryPickerOpen, setCountryPickerOpen] = useState(false)

  const reached = (target: Step) => STEPS.indexOf(step) >= STEPS.indexOf(target)
  const errorFor = (field: NonNullable<JoinState['field']>) => (state.field === field ? state.error : undefined)
  const pseudoValid = PSEUDO_PATTERN.test(pseudo.trim())
  const emailValid = EMAIL_PATTERN.test(email.trim())
  const passwordValid = password.length >= 8 && password.length <= 128

  useEffect(() => {
    if (step !== 'pseudo' || !pseudoValid) return
    const timer = window.setTimeout(() => setStep('country'), pseudo.trim().length >= 5 ? 250 : 900)
    return () => window.clearTimeout(timer)
  }, [step, pseudo, pseudoValid])

  useEffect(() => {
    if (step !== 'email' || !emailValid) return
    const timer = window.setTimeout(() => setStep('password'), 800)
    return () => window.clearTimeout(timer)
  }, [step, emailValid])

  useEffect(() => {
    if (step !== 'password' || !passwordValid) return
    const timer = window.setTimeout(() => setStep('submit'), 500)
    return () => window.clearTimeout(timer)
  }, [step, passwordValid])

  function advanceOnEnter(event: KeyboardEvent<HTMLInputElement>, valid: boolean, next: Step) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
    if (step !== 'submit') event.preventDefault()
    if (valid && STEPS.indexOf(step) < STEPS.indexOf(next)) setStep(next)
  }

  return (
    <form action={action} className="join-form" noValidate>
      {referrerId !== undefined && <input type="hidden" name="ref" value={referrerId} />}

      <div className="join-field is-revealed">
        <label htmlFor="pseudo">PSEUDO</label>
        <input
          id="pseudo"
          name="pseudo"
          className="join-input"
          type="text"
          autoComplete="nickname"
          autoCapitalize="none"
          minLength={2}
          maxLength={5}
          required
          value={pseudo}
          placeholder="Votre pseudo"
          onChange={event => setPseudo(event.target.value)}
          onKeyDown={event => advanceOnEnter(event, pseudoValid, 'country')}
          aria-invalid={Boolean(errorFor('pseudo'))}
          aria-describedby={errorFor('pseudo') ? 'pseudo-error' : 'pseudo-hint'}
        />
        <p id="pseudo-hint" className="join-hint">2 à 5 caractères, il sera suivi de votre numéro unique.</p>
        {errorFor('pseudo') && <p id="pseudo-error" className="join-error" role="alert">{errorFor('pseudo')}</p>}
      </div>

      {reached('country') && (
        <div className={`join-field is-revealed${countryPickerOpen ? ' is-country-open' : ''}`}>
          <span id="country-label">PAYS</span>
          <CountryPicker
            countries={countries}
            invalid={Boolean(errorFor('country'))}
            describedBy={errorFor('country') ? 'country-error' : undefined}
            onOpenChange={setCountryPickerOpen}
            onSelect={() => setStep(current => (current === 'country' ? 'email' : current))}
          />
          {errorFor('country') && <p id="country-error" className="join-error" role="alert">{errorFor('country')}</p>}
        </div>
      )}

      {reached('email') && (
        <div className="join-field is-revealed">
          <label htmlFor="email">EMAIL</label>
          <input
            id="email"
            name="email"
            className="join-input"
            type="email"
            autoComplete="email"
            autoFocus
            required
            value={email}
            placeholder="vous@exemple.com"
            onChange={event => setEmail(event.target.value)}
            onKeyDown={event => advanceOnEnter(event, emailValid, 'password')}
            aria-invalid={Boolean(errorFor('email'))}
            aria-describedby={errorFor('email') ? 'email-error' : undefined}
          />
          {errorFor('email') && <p id="email-error" className="join-error" role="alert">{errorFor('email')}</p>}
        </div>
      )}

      {reached('password') && (
        <div className="join-field is-revealed">
          <label htmlFor="password">MOT DE PASSE</label>
          <input
            id="password"
            name="password"
            className="join-input"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
            value={password}
            placeholder="8 caractères minimum"
            onChange={event => setPassword(event.target.value)}
            onKeyDown={event => advanceOnEnter(event, passwordValid, 'submit')}
            aria-invalid={Boolean(errorFor('password'))}
            aria-describedby={errorFor('password') ? 'password-error' : 'password-hint'}
          />
          <p id="password-hint" className="join-hint">Votre mot de passe est haché de manière sécurisée, jamais stocké en clair.</p>
          {errorFor('password') && <p id="password-error" className="join-error" role="alert">{errorFor('password')}</p>}
        </div>
      )}

      {reached('submit') && (
        <button type="submit" className="join-submit is-revealed" disabled={pending}>{pending ? 'INSCRIPTION...' : 'REJOINDRE LE VILLAGE'}</button>
      )}
    </form>
  )
}
