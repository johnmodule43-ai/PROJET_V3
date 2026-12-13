import Link from 'next/link'
import { redirect } from 'next/navigation'
import BottomNav from '@/components/bottom-nav'
import JoinForm from '@/components/join-form'
import { getCountries } from '@/lib/countries'
import { getCurrentPlayer } from '@/lib/session'

export const metadata = { title: 'Rejoindre le village | Bounty Hunters' }

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  if (await getCurrentPlayer()) redirect('/')
  const [countries, params] = await Promise.all([getCountries(), searchParams])
  const referrerId = params.ref && /^\d{1,9}$/.test(params.ref) ? Number(params.ref) : undefined

  return (
    <main className="game-page font-sans">
      <div className="game-frame secondary-frame">
        <div className="scene-background" aria-hidden="true" />
        <div className="secondary-content join-content">
          <span className="secondary-kicker">BOUNTY HUNTERS</span>
          <h1>Rejoindre le village</h1>
          <p className="secondary-intro">Créez votre compte pour jouer et conserver vos soldes.</p>
          {referrerId !== undefined && <p className="join-referrer">Vous avez été invité par le joueur {referrerId}.</p>}
          {countries.length === 0 && <p className="join-error" role="alert">La liste des pays est momentanément indisponible.</p>}
          <JoinForm countries={countries} referrerId={referrerId} />
          <p className="secondary-intro">Déjà inscrit ? <Link href="/login">Se connecter</Link></p>
        </div>
        <div className="bottom-area"><BottomNav active="/" /></div>
      </div>
    </main>
  )
}
