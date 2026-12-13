'use client'

import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Camera, LogOut } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { logout } from '@/app/actions/auth'
import PlayerTag from './player-tag'

const MAX_AVATAR_SIZE = 5 * 1024 * 1024
const DEFAULT_AVATAR = '/player-avatar-photo.jpg'

export default function ProfileMenu({
  player,
  level,
}: {
  player: { id: number; pseudo: string; countryCode: string; countryName: string; avatarUrl: string | null }
  level: number
}) {
  const [open, setOpen] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState(player.avatarUrl ?? DEFAULT_AVATAR)
  const [message, setMessage] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  async function uploadAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    if (file.size > MAX_AVATAR_SIZE) {
      setMessage('La photo doit faire 5 Mo maximum.')
      return
    }

    setUploading(true)
    setMessage('')
    try {
      const formData = new FormData()
      formData.set('avatar', file)
      const response = await fetch('/api/profile/avatar', { method: 'POST', body: formData })
      const result = await response.json() as { avatarUrl?: string; error?: string }
      if (!response.ok || !result.avatarUrl) throw new Error(result.error ?? 'La photo n’a pas pu être enregistrée.')
      setAvatarUrl(`${result.avatarUrl}&v=${Date.now()}`)
      setMessage('Photo de profil mise à jour.')
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'La photo n’a pas pu être enregistrée.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="profile-menu-wrap" ref={menuRef}>
      <button
        type="button"
        className="player-chip profile-trigger panel"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Options du profil de ${player.pseudo}`}
        onClick={() => { setOpen(value => !value); setMessage('') }}
      >
        <span className="avatar"><img src={avatarUrl} alt="" width="44" height="44" /></span>
        <span className="player-copy">
          <strong><PlayerTag name={player.pseudo} tag={player.id} countryCode={player.countryCode} countryName={player.countryName} /></strong>
          <span>Niv. {level}</span>
        </span>
      </button>
      {open && (
        <div className="profile-menu" role="menu" aria-label="Options du profil">
          <button type="button" className="profile-menu-item" role="menuitem" disabled={uploading} onClick={() => fileInput.current?.click()}>
            <Camera size={16} aria-hidden="true" />
            <span>{uploading ? 'Enregistrement...' : 'Changer ma photo'}</span>
          </button>
          <input ref={fileInput} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadAvatar} />
          {message && <p className="profile-menu-message" role="status">{message}</p>}
          <form action={logout}>
            <button type="submit" className="profile-menu-item is-logout" role="menuitem">
              <LogOut size={16} aria-hidden="true" />
              <span>Se déconnecter</span>
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
