'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { completePasswordReset, type PasswordResetState } from '@/app/actions/password-reset'

const initialState: PasswordResetState = {}

export default function PasswordResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(completePasswordReset, initialState)

  return (
    <form action={action} className="join-form">
      <input type="hidden" name="token" value={token} />
      <div className="join-field">
        <label htmlFor="new-password">NOUVEAU MOT DE PASSE</label>
        <input
          id="new-password"
          name="password"
          className="join-input"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required
          placeholder="8 caractères minimum"
        />
      </div>
      {state.error && <p className="join-error" role="alert">{state.error}</p>}
      <button type="submit" className="join-submit" disabled={pending}>{pending ? 'ENREGISTREMENT...' : 'MODIFIER LE MOT DE PASSE'}</button>
      <p className="secondary-intro"><Link href="/login">Retour à la connexion</Link></p>
    </form>
  )
}
