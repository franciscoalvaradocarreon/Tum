import { ArrowUp, MessageSquare, Plus, Users } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '../types'
import { api } from '../lib/api'
import { useWorkspace } from '../store/store'
import { Avatar, useToast } from './ui'

export function Chat({ onCreateTask }: { onCreateTask: (title: string) => void }) {
  const { data } = useWorkspace()
  const notify = useToast()
  const [withUserId, setWithUserId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const contacts = data.members.filter((member) => member.id !== data.currentUserId)
  const selected = contacts.find((member) => member.id === withUserId) ?? null

  useEffect(() => {
    let active = true
    const load = () => {
      void api.chatMessages(withUserId)
        .then((result) => { if (active) setMessages(result) })
        .catch(() => undefined)
    }
    setMessages([])
    load()
    const timer = window.setInterval(load, 4000)
    return () => { active = false; window.clearInterval(timer) }
  }, [withUserId])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages])

  async function send() {
    const body = draft.trim()
    if (!body || sending) return
    setSending(true)
    try {
      await api.sendChat(withUserId, body)
      setDraft('')
      setMessages(await api.chatMessages(withUserId))
    } catch {
      notify('No se pudo enviar el mensaje')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="page">
      <div className="page__inner">
        <div className="page-head">
          <div>
            <p className="kicker">{data.workspace.name} <span className="kicker__sep">/</span> Comunicación</p>
            <h1>Chat</h1>
            <p className="page-head__sub">Un canal para todo el espacio y mensajes directos con cualquier integrante.</p>
          </div>
        </div>

        <div className="chat">
          <aside className="chat__people">
            <div className="chat__people-head">
              <span>Conversaciones</span>
              <Users size={13} strokeWidth={1.8} />
            </div>
            <button
              type="button"
              className={`chat__person ${withUserId === null ? 'chat__person--active' : ''}`}
              onClick={() => setWithUserId(null)}
            >
              <span className="chat__general"><MessageSquare size={15} strokeWidth={1.8} /></span>
              <span><strong>General</strong><small>Todo el espacio</small></span>
            </button>
            {contacts.map((member) => (
              <button
                type="button"
                key={member.id}
                className={`chat__person ${withUserId === member.id ? 'chat__person--active' : ''}`}
                onClick={() => setWithUserId(member.id)}
              >
                <Avatar member={member} size="sm" />
                <span><strong>{member.name}</strong><small>{member.email ?? member.role}</small></span>
              </button>
            ))}
          </aside>

          <section className="chat__thread">
            <header className="chat__thread-head">
              <div>
                <strong>{selected?.name ?? 'General'}</strong>
                <span>{selected ? 'Mensaje directo' : 'Todo el espacio'}</span>
              </div>
            </header>

            <div className="chat__messages">
              {messages.length === 0 && (
                <p className="chat__empty">Todavía no hay mensajes. Escribe el primero.</p>
              )}
              {messages.map((message) => {
                const mine = message.senderId === data.currentUserId
                const member = data.members.find((item) => item.id === message.senderId)
                return (
                  <article className={`chat__message ${mine ? 'chat__message--mine' : ''}`} key={message.id}>
                    {!mine && <Avatar member={member} size="xs" />}
                    <div className="chat__bubble">
                      <span className="chat__author">{mine ? 'Tú' : message.senderName}</span>
                      <p>{message.body}</p>
                      <span className="chat__time">
                        {new Date(message.createdAt).toLocaleString('es-MX', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="chat__make-task"
                      aria-label="Convertir mensaje en tarea"
                      title="Crear tarea desde este mensaje"
                      onClick={() => onCreateTask(message.body)}
                    >
                      <Plus size={12} strokeWidth={1.9} />
                    </button>
                  </article>
                )
              })}
              <div ref={endRef} />
            </div>

            <form className="chat__composer" onSubmit={(event) => { event.preventDefault(); void send() }}>
              <input
                className="input"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={selected ? `Mensaje para ${selected.name}` : 'Mensaje para todo el espacio'}
                aria-label="Mensaje"
                maxLength={2000}
              />
              <button type="submit" className="btn btn--primary" disabled={sending || !draft.trim()} aria-label="Enviar mensaje">
                <ArrowUp size={15} strokeWidth={2} />
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  )
}
