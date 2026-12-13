'use client'

import { useEffect, useState } from 'react'
import { Copy, Share2 } from 'lucide-react'

export default function InviteActions({ playerId }: { playerId: number }) {
  const [link, setLink] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    setLink(`${window.location.origin}/join?ref=${playerId}`)
  }, [playerId])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link)
      setMessage('Link copied!')
    } catch {
      setMessage('Copy the link from the field above.')
    }
  }

  async function shareLink() {
    if (!navigator.share) {
      await copyLink()
      return
    }
    try {
      await navigator.share({ title: 'Bounty Hunters', text: 'Rejoins-moi sur Bounty Hunters !', url: link })
      setMessage('Share completed.')
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      setMessage('Unable to share. You can copy the link instead.')
    }
  }

  return (
    <div className="invite-actions">
      <label htmlFor="invite-link">Game link</label>
      <div className="invite-link-row">
        <input id="invite-link" readOnly value={link} onFocus={event => event.currentTarget.select()} />
        <button type="button" onClick={copyLink} disabled={!link} aria-label="Copy game link"><Copy size={18} aria-hidden="true" /></button>
      </div>
      <button type="button" className="share-button" onClick={shareLink} disabled={!link}><Share2 size={18} aria-hidden="true" /> Share with friends</button>
      <p className="share-status" role="status">{message}</p>
    </div>
  )
}
