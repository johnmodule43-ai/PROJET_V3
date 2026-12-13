'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { login, type LoginState } from '@/app/actions/auth'

const initialState: LoginState = {}

export default function LoginForm() {
  const [state, action, pending] = useActionState(login, initialState)

  return (
    <form action={action} className="join-form">
      <div className="join-field">
        <label htmlFor="login-email">EMAIL</label>
        <input id="login-email" name="email" className="join-input" type="email" autoComplete="email" required maxLength={254} />
      </div>
      <div className="join-field">
        <label htmlFor="login-password">MOT DE PASSE</label>
        <input id="login-password" name="password" className="join-input" type="password" autoComplete="current-password" required maxLength={128} />
      </div>
      {state.error && <p className="join-error" role="alert">{state.error}</p>}
      <button type="submit" className="join-submit" disabled={pending}>{pending ? 'CONNEXION...' : 'SE CONNECTER'}</button>
      <p className="secondary-intro"><Link href="/forgot-password">Mot de passe oublié ?</Link></p>
      <p className="secondary-intro">Pas encore de compte ? <Link href="/join">Rejoindre le village</Link></p>
    </form>
  )
}
