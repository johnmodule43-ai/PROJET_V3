import Link from 'next/link'
import BottomNav from '@/components/bottom-nav'
import PasswordResetRequestForm from '@/components/password-reset-request-form'

export const metadata = { title: 'Mot de passe oublié | Bounty Hunters' }

export default function ForgotPasswordPage() {
  return (
    <main className="game-page font-sans">
      <div className="game-frame secondary-frame">
        <div className="scene-background" aria-hidden="true" />
        <div className="secondary-content join-content">
          <span className="secondary-kicker">BOUNTY HUNTERS</span>
          <h1>Mot de passe oublié</h1>
          <p className="secondary-intro">Saisissez l’adresse e-mail de votre compte. Nous vous enverrons un lien valable 30 minutes.</p>
          <PasswordResetRequestForm />
          <p className="secondary-intro"><Link href="/login">Retour à la connexion</Link></p>
        </div>
        <div className="bottom-area"><BottomNav active="/" /></div>
      </div>
    </main>
  )
}
