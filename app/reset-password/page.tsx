import Link from 'next/link'
import BottomNav from '@/components/bottom-nav'
import PasswordResetForm from '@/components/password-reset-form'

export const metadata = { title: 'Nouveau mot de passe | Bounty Hunters' }

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams
  const validToken = token && /^[a-f0-9]{64}$/i.test(token) ? token : null

  return (
    <main className="game-page font-sans">
      <div className="game-frame secondary-frame">
        <div className="scene-background" aria-hidden="true" />
        <div className="secondary-content join-content">
          <span className="secondary-kicker">BOUNTY HUNTERS</span>
          <h1>Nouveau mot de passe</h1>
          {validToken
            ? <PasswordResetForm token={validToken} />
            : <><p className="join-error" role="alert">Ce lien est invalide. Demandez un nouveau lien de réinitialisation.</p><p className="secondary-intro"><Link href="/forgot-password">Demander un nouveau lien</Link></p></>}
        </div>
        <div className="bottom-area"><BottomNav active="/" /></div>
      </div>
    </main>
  )
}
