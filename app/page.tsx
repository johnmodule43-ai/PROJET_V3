import { redirect } from 'next/navigation'
import SantaGame from '@/components/santa-game'
import { getCurrentPlayer } from '@/lib/session'

export default async function Page({ searchParams }: { searchParams: Promise<{ ref?: string | string[] }> }) {
  const player = await getCurrentPlayer()
  if (!player) {
    const { ref } = await searchParams
    const refValue = Array.isArray(ref) ? ref[0] : ref
    redirect(refValue && /^\d{1,9}$/.test(refValue) ? `/join?ref=${refValue}` : '/join')
  }
  return <SantaGame player={player} />
}
