'use client'

import { useActionState } from 'react'
import { requestPasswordReset, type PasswordResetState } from '@/app/actions/password-reset'

const initialState: PasswordResetState = {}

export default function PasswordResetRequestForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, initialState)

  return (
    <form action={action} className="join-form">
      <div className="join-field">
        <label htmlFor="reset-email">ADRESSE E-MAIL</label>
        <input id="reset-email" name="email" className="join-input" type="email" autoComplete="email" required maxLength={254} />
      </div>
      {state.error && <p className="join-error" role="alert">{state.error}</p>}
      {state.message && <p className="join-success" role="status">{state.message}</p>}
      <button type="submit" className="join-submit" disabled={pending}>{pending ? 'ENVOI...' : 'ENVOYER LE LIEN'}</button>
    </form>
  )
}
