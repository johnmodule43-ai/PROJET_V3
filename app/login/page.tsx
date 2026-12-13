import { redirect } from 'next/navigation'
import BottomNav from '@/components/bottom-nav'
import LoginForm from '@/components/login-form'
import { getCurrentPlayer } from '@/lib/session'

export const metadata = { title: 'Connexion | Bounty Hunters' }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ passwordReset?: string }> }) {
  if (await getCurrentPlayer()) redirect('/')
  const { passwordReset } = await searchParams

  return (
    <main className="game-page font-sans">
      <div className="game-frame secondary-frame">
        <div className="scene-background" aria-hidden="true" />
        <div className="secondary-content join-content">
          <span className="secondary-kicker">BOUNTY HUNTERS</span>
          <h1>Bon retour !</h1>
          <p className="secondary-intro">Connectez-vous pour retrouver votre profil et vos soldes.</p>
          {passwordReset === '1' && <p className="join-success" role="status">Votre mot de passe a été modifié. Connectez-vous avec le nouveau.</p>}
          <LoginForm />
        </div>
        <div className="bottom-area"><BottomNav active="/" /></div>
      </div>
    </main>
  )
}
