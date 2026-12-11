import { redirect } from 'next/navigation'
import JoinForm from '@/components/join-form'
import PlayerTag from '@/components/player-tag'
import { getCountries } from '@/lib/countries'
import { getCurrentPlayer, getPlayerById } from '@/lib/session'

export const metadata = { title: 'Rejoindre le village | Santa Hunt' }

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ ref?: string | string[] }> }) {
  if (await getCurrentPlayer()) redirect('/')

  const { ref } = await searchParams
  const refValue = Array.isArray(ref) ? ref[0] : ref
  const [countries, referrer] = await Promise.all([
    getCountries(),
    refValue && /^\d{1,9}$/.test(refValue) ? getPlayerById(Number(refValue)) : Promise.resolve(null),
  ])

  return (
    <main className="game-page font-sans">
      <div className="game-frame secondary-frame">
        <div className="scene-background" aria-hidden="true" />
        <div className="secondary-content join-content">
          <span className="secondary-kicker">SANTA HUNT</span>
          <h1>Rejoignez le village</h1>
          {referrer ? (
            <p className="join-referrer">
              Invité par <PlayerTag name={referrer.pseudo} tag={referrer.id} countryCode={referrer.countryCode} />
            </p>
          ) : (
            <p className="secondary-intro">Créez votre profil en quelques secondes pour entrer dans la chasse.</p>
          )}
          <JoinForm countries={countries} referrerId={referrer?.id} />
        </div>
      </div>
    </main>
  )
}
