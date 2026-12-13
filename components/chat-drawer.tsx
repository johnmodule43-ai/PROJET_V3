'use client'

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { ChevronsLeft, ChevronsRight, MessageCircle, Send, Users, X } from 'lucide-react'

import PlayerTag from './player-tag'

type Scope = 'village' | 'team'

type ChatMessage = {
  id: number | string
  playerId: number | null
  pseudo: string
  countryCode?: string
  avatarUrl?: string | null
  body: string
  createdAt: string
}

type ChatPayload = Record<Scope, ChatMessage[]>

export type ChatBot = { id: string; name: string; tag: number; countryCode?: string }

type ChatDrawerProps = {
  playerId: number
  village: number
  bots: ChatBot[]
  avatarUrl: string | null
  soundEnabled: boolean
}

const SCOPES: { value: Scope; label: string }[] = [
  { value: 'village', label: 'Village' },
  { value: 'team', label: 'Ma team' },
]

const BOT_PHRASES = ['Bonne chance à tous !', 'Let’s go !', 'On gagne ensemble', 'Prêt pour le prochain cadeau', 'Joyeux Noël !', 'Je vise la première place', 'Tapez vite !']

const fetcher = async (url: string): Promise<ChatPayload> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error('chat unavailable')
  return response.json()
}

const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export default function ChatDrawer({ playerId, village, bots, avatarUrl, soundEnabled }: ChatDrawerProps) {
  const [open, setOpen] = useState(false)
  const [scope, setScope] = useState<Scope>('village')
  const [unread, setUnread] = useState<Record<Scope, number>>({ village: 0, team: 0 })
  const [botMessages, setBotMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const knownIds = useRef(new Set<string>())
  const initialised = useRef(false)
  const botsRef = useRef(bots)
  const listRef = useRef<HTMLUListElement>(null)
  const sendSoundRef = useRef<HTMLAudioElement | null>(null)

  const { data, mutate } = useSWR<ChatPayload>(`/api/chat?village=${village}`, fetcher, { refreshInterval: 3000 })

  useEffect(() => {
    botsRef.current = bots
  }, [bots])

  useEffect(() => {
    knownIds.current.clear()
    initialised.current = false
    setBotMessages([])
    setUnread({ village: 0, team: 0 })
  }, [village])

  useEffect(() => {
    if (!data) return
    const isFirstLoad = !initialised.current
    initialised.current = true
    const fresh: Record<Scope, number> = { village: 0, team: 0 }
    for (const { value } of SCOPES) {
      for (const message of data[value]) {
        const key = `${value}:${message.id}`
        if (knownIds.current.has(key)) continue
        knownIds.current.add(key)
        if (!isFirstLoad && message.playerId !== playerId) fresh[value] += 1
      }
    }
    if (fresh.village > 0 || fresh.team > 0) {
      setUnread(previous => ({ village: previous.village + fresh.village, team: previous.team + fresh.team }))
    }
  }, [data, playerId])

  useEffect(() => {
    if (bots.length === 0) return
    let timer = 0
    const schedule = (delay: number) => {
      timer = window.setTimeout(() => {
        const pool = botsRef.current
        if (pool.length > 0) {
          const bot = pool[Math.floor(Math.random() * pool.length)]
          const body = BOT_PHRASES[Math.floor(Math.random() * BOT_PHRASES.length)]
          const message: ChatMessage = { id: `bot-${Date.now()}`, playerId: bot.tag, pseudo: bot.name, countryCode: bot.countryCode, body, createdAt: new Date().toISOString() }
          setBotMessages(previous => [...previous.slice(-29), message])
          setUnread(previous => ({ ...previous, village: previous.village + 1 }))
        }
        schedule(9000 + Math.random() * 8000)
      }, delay)
    }
    schedule(6000)
    return () => window.clearTimeout(timer)
  }, [bots.length, village])

  useEffect(() => {
    if (open && unread[scope] > 0) setUnread(previous => ({ ...previous, [scope]: 0 }))
  }, [open, scope, unread])

  const messages = useMemo(() => {
    const stored = data?.[scope] ?? []
    if (scope !== 'village') return stored
    return [...stored, ...botMessages].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }, [data, scope, botMessages])

  useEffect(() => {
    const list = listRef.current
    if (open && list) list.scrollTop = list.scrollHeight
  }, [open, scope, messages.length])

  const totalUnread = unread.village + unread.team

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = draft.trim()
    if (!body || sending) return
    setSending(true)
    setError(null)
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope, village, body }),
      })
      if (response.status === 429) throw new Error('Trop de messages, patientez un instant.')
      if (!response.ok) throw new Error('Message non envoyé, réessayez.')
      const message: ChatMessage = await response.json()
      knownIds.current.add(`${scope}:${message.id}`)
      await mutate(current => (current ? { ...current, [scope]: [...current[scope], message] } : current), { revalidate: false })
      setDraft('')
      if (soundEnabled) {
        const sendSound = sendSoundRef.current ?? new Audio('/audio/chat-send.mp3')
        sendSoundRef.current = sendSound
        sendSound.currentTime = 0
        void sendSound.play().catch(error => console.error('Unable to play the chat send sound.', error))
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Message non envoyé, réessayez.')
    } finally {
      setSending(false)
    }
  }

  return (
    <aside className={`chat-drawer ${open ? 'is-open' : ''}`} aria-label="Messagerie">
      <button
        type="button"
        className="chat-handle"
        aria-expanded={open}
        aria-controls="chat-panel"
        aria-label={open ? 'Fermer la messagerie' : totalUnread > 0 ? `Ouvrir la messagerie, ${totalUnread} nouveaux messages` : 'Ouvrir la messagerie'}
        onClick={() => setOpen(value => !value)}
      >
        {totalUnread > 0 && <span className="chat-badge" aria-hidden="true">+{totalUnread > 99 ? '99' : totalUnread}</span>}
        <MessageCircle size={20} strokeWidth={2.4} aria-hidden="true" />
        {open ? <ChevronsRight size={14} aria-hidden="true" /> : <ChevronsLeft size={14} aria-hidden="true" />}
      </button>

      <div id="chat-panel" className="chat-panel" inert={!open}>
        <div className="chat-head">
          <div className="chat-tabs" role="tablist" aria-label="Canal de discussion">
            {SCOPES.map(item => (
              <button
                key={item.value}
                type="button"
                role="tab"
                id={`chat-tab-${item.value}`}
                aria-selected={scope === item.value}
                aria-controls="chat-messages"
                className="chat-tab"
                onClick={() => setScope(item.value)}
              >
                {item.value === 'team' && <Users size={13} aria-hidden="true" />}
                <span>{item.label}</span>
                {scope !== item.value && unread[item.value] > 0 && <b className="chat-tab-count">+{unread[item.value]}</b>}
              </button>
            ))}
          </div>
          <button type="button" className="chat-close" aria-label="Fermer la messagerie" onClick={() => setOpen(false)}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <p className="chat-context">{scope === 'village' ? `Village ${village}` : 'Vos filleuls et votre parrain'}</p>

        <ul id="chat-messages" ref={listRef} className="chat-messages" role="tabpanel" aria-labelledby={`chat-tab-${scope}`} aria-live="polite">
          {messages.length === 0 && (
            <li className="chat-empty">{scope === 'village' ? 'Aucun message pour le moment. Dites bonjour au village !' : 'Invitez vos amis pour discuter en équipe.'}</li>
          )}
          {messages.map(message => {
            const mine = message.playerId === playerId
            return (
              <li key={message.id} className={`chat-message ${mine ? 'is-mine' : ''}`}>
                {mine ? (
                  <img className="chat-avatar" src={message.avatarUrl ?? avatarUrl ?? '/player-avatar-photo.jpg'} alt="" width={28} height={28} />
                ) : (
                  <span className="chat-avatar is-initial" style={{ backgroundColor: `hsl(${((message.playerId ?? 0) * 47) % 360} 55% 38%)` }} aria-hidden="true">
                    {message.pseudo.charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="chat-bubble-wrap">
                  <div className="chat-meta">
                    <PlayerTag name={message.pseudo} tag={message.playerId ?? undefined} countryCode={message.countryCode} />
                    <time dateTime={message.createdAt}>{timeLabel(message.createdAt)}</time>
                  </div>
                  <p className="chat-bubble">{message.body}</p>
                </div>
              </li>
            )
          })}
        </ul>

        <form className="chat-form" onSubmit={sendMessage}>
          {error && <p className="chat-error" role="alert">{error}</p>}
          <div className="chat-compose">
            <label className="sr-only" htmlFor="chat-input">Écrivez un message</label>
            <input
              id="chat-input"
              className="chat-input"
              type="text"
              value={draft}
              maxLength={200}
              autoComplete="off"
              placeholder="Écrivez un message..."
              onChange={event => setDraft(event.target.value)}
            />
            <button type="submit" className="chat-send" aria-label="Envoyer le message" disabled={sending || draft.trim().length === 0}>
              <Send size={16} aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </aside>
  )
}
