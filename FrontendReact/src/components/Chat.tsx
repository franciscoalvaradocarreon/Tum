import { ArrowUp, FileText, MessageSquare, Paperclip, Plus, Users, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatAttachment, ChatMessage } from '../types'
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
  const [unread, setUnread] = useState<{ total: number; general: number; direct: Record<string, number> }>({ total: 0, general: 0, direct: {} })
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const fileRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const contacts = data.members.filter((member) => member.id !== data.currentUserId)
  const selected = contacts.find((member) => member.id === withUserId) ?? null

  const refreshUnread = useCallback(async () => {
    await api.chatUnread().then(setUnread).catch(() => undefined)
  }, [])

  useEffect(() => {
    void refreshUnread()
    const timer = window.setInterval(refreshUnread, 5000)
    return () => window.clearInterval(timer)
  }, [refreshUnread])

  useEffect(() => {
    void api.chatRead(withUserId).then(refreshUnread).catch(() => undefined)
    window.dispatchEvent(new Event('tum-chat-read'))
  }, [withUserId, refreshUnread])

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
    if ((!body && pendingFiles.length === 0) || sending) return
    setSending(true)
    try {
      const message = await api.sendChat(withUserId, body)
      for (const file of pendingFiles) {
        await api.uploadChatAttachment(message.id, file)
      }
      setDraft('')
      setPendingFiles([])
      await api.chatRead(withUserId)
      window.dispatchEvent(new Event('tum-chat-read'))
      setMessages(await api.chatMessages(withUserId))
      await refreshUnread()
    } catch {
      notify('No se pudo enviar el mensaje o adjunto')
    } finally {
      setSending(false)
    }
  }

  function addFiles(files: FileList | File[]) {
    const next = Array.from(files).filter((file) => file.size <= 10 * 1024 * 1024)
    if (next.length !== Array.from(files).length) notify('Algún archivo supera 10 MB')
    setPendingFiles((current) => [...current, ...next].slice(0, 5))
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
              <span className="chat__person-text"><strong>General</strong><small>Todo el espacio</small></span>
              {unread.general > 0 && <span className="chat__unread">{unread.general}</span>}
            </button>
            {contacts.map((member) => (
              <button
                type="button"
                key={member.id}
                className={`chat__person ${withUserId === member.id ? 'chat__person--active' : ''}`}
                onClick={() => setWithUserId(member.id)}
              >
                <Avatar member={member} size="sm" />
                <span className="chat__person-text"><strong>{member.name}</strong><small>{member.email ?? member.role}</small></span>
                {(unread.direct[member.id] ?? 0) > 0 && <span className="chat__unread">{unread.direct[member.id]}</span>}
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
                      {message.body && <p>{message.body}</p>}
                      {message.attachments.length > 0 && (
                        <div className="chat__attachments">
                          {message.attachments.map((attachment) => (
                            <ChatAttachmentPreview attachment={attachment} key={attachment.id} />
                          ))}
                        </div>
                      )}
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

            {pendingFiles.length > 0 && (
              <div className="chat__pending">
                {pendingFiles.map((file, index) => (
                  <span key={`${file.name}-${index}`}>
                    <Paperclip size={11} strokeWidth={1.8} />
                    {file.name}
                    <button type="button" aria-label={`Quitar ${file.name}`} onClick={() => setPendingFiles((current) => current.filter((_, item) => item !== index))}>
                      <X size={11} strokeWidth={2} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <form className="chat__composer" onSubmit={(event) => { event.preventDefault(); void send() }}>
              <input
                ref={fileRef}
                type="file"
                multiple
                hidden
                accept="image/png,image/jpeg,image/gif,image/webp,application/pdf,text/plain,text/csv,application/zip,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                onChange={(event) => {
                  if (event.target.files) addFiles(event.target.files)
                  event.target.value = ''
                }}
              />
              <button type="button" className="icon-btn" aria-label="Adjuntar archivo" title="Adjuntar archivo" onClick={() => fileRef.current?.click()}>
                <Paperclip size={16} strokeWidth={1.8} />
              </button>
              <input
                className="input"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onPaste={(event) => {
                  const files = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith('image/'))
                  if (files.length > 0) {
                    event.preventDefault()
                    addFiles(files)
                  }
                }}
                placeholder={selected ? `Mensaje para ${selected.name}` : 'Mensaje para todo el espacio'}
                aria-label="Mensaje"
                maxLength={2000}
              />
              <button type="submit" className="btn btn--primary" disabled={sending || (!draft.trim() && pendingFiles.length === 0)} aria-label="Enviar mensaje">
                <ArrowUp size={15} strokeWidth={2} />
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  )
}


function ChatAttachmentPreview({ attachment }: { attachment: ChatAttachment }) {
  const [url, setUrl] = useState<string | null>(null)
  const image = attachment.contentType.startsWith('image/')
  useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    void api.chatAttachmentBlob(attachment.id).then((blob) => {
      if (!active) return
      objectUrl = URL.createObjectURL(blob)
      setUrl(objectUrl)
    }).catch(() => undefined)
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [attachment.id])
  if (image) {
    return url
      ? <a href={url} target="_blank" rel="noreferrer" className="chat__image"><img src={url} alt={attachment.originalName} /></a>
      : <span className="chat__file-loading">Cargando imagen…</span>
  }
  return url ? (
    <a className="chat__file" href={url} download={attachment.originalName}>
      <FileText size={13} strokeWidth={1.8} /> {attachment.originalName}
    </a>
  ) : <span className="chat__file-loading"><FileText size={13} /> {attachment.originalName}</span>
}
