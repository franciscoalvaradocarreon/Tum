import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { TicketCannedResponse, TicketCategory } from '../../types'
import { api } from '../../lib/api'
import { useToast } from '../ui'

export function TicketSettingsPage() {
  const notify = useToast()
  const [categories, setCategories] = useState<TicketCategory[]>([])
  const [responses, setResponses] = useState<TicketCannedResponse[]>([])
  const [newCategory, setNewCategory] = useState('')
  const [responseTitle, setResponseTitle] = useState('')
  const [responseBody, setResponseBody] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    void Promise.all([api.ticketCategories(), api.ticketCannedResponses()])
      .then(([nextCategories, nextResponses]) => {
        if (!active) return
        setCategories(nextCategories)
        setResponses(nextResponses)
      })
      .catch(() => {
        if (active) notify('No se pudo cargar la configuración de tickets')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [notify])

  async function createCategory() {
    if (!newCategory.trim() || busy) return
    setBusy(true)
    try {
      const created = await api.createTicketCategory({ name: newCategory.trim() })
      setCategories((current) => [...current, created])
      setNewCategory('')
      notify('Categoría creada')
    } catch {
      notify('No se pudo crear la categoría')
    } finally {
      setBusy(false)
    }
  }

  async function deleteCategory(category: TicketCategory) {
    if (busy) return
    setBusy(true)
    try {
      await api.deleteTicketCategory(category.id)
      setCategories((current) => current.filter((item) => item.id !== category.id))
      notify('Categoría eliminada')
    } catch {
      notify('No se pudo eliminar la categoría')
    } finally {
      setBusy(false)
    }
  }

  async function createResponse() {
    if (!responseTitle.trim() || !responseBody.trim() || busy) return
    setBusy(true)
    try {
      const created = await api.createTicketCannedResponse({ title: responseTitle.trim(), body: responseBody.trim() })
      setResponses((current) => [...current, created])
      setResponseTitle('')
      setResponseBody('')
      notify('Respuesta rápida creada')
    } catch {
      notify('No se pudo crear la respuesta')
    } finally {
      setBusy(false)
    }
  }

  async function deleteResponse(response: TicketCannedResponse) {
    if (busy) return
    setBusy(true)
    try {
      await api.deleteTicketCannedResponse(response.id)
      setResponses((current) => current.filter((item) => item.id !== response.id))
      notify('Respuesta rápida eliminada')
    } catch {
      notify('No se pudo eliminar la respuesta')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <div className="page__inner">
        <div className="page-head">
          <div>
            <span className="ticket-page-kicker">Tickets</span>
            <h1>Configuración</h1>
            <p className="page-head__sub">Categorías y respuestas rápidas del espacio.</p>
          </div>
        </div>

        {loading ? (
          <div className="panel ticket-report__state">Cargando configuración…</div>
        ) : (
          <div className="ticket-settings">
            <section className="panel ticket-settings__panel" aria-labelledby="ticket-categories-title">
              <header className="ticket-settings__head">
                <div>
                  <h2 id="ticket-categories-title">Categorías</h2>
                  <p>Catálogo para clasificar y filtrar los tickets del espacio.</p>
                </div>
                <span className="ticket-settings__count">{categories.length}</span>
              </header>
              <div className="ticket-settings__body">
                <div className="ticket-settings__form">
                  <input
                    className="input"
                    value={newCategory}
                    onChange={(event) => setNewCategory(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void createCategory()
                    }}
                    placeholder="Nueva categoría"
                    aria-label="Nueva categoría"
                    maxLength={80}
                  />
                  <button type="button" className="btn btn--primary btn--sm" disabled={busy || !newCategory.trim()} onClick={() => void createCategory()}>
                    <Plus size={13} strokeWidth={2} aria-hidden="true" />Agregar
                  </button>
                </div>
                <div className="ticket-settings__list">
                  {categories.length === 0 && <p className="ticket-settings__empty">Aún no hay categorías.</p>}
                  {categories.map((item) => (
                    <div className="ticket-settings__row" key={item.id}>
                      <span>
                        <strong>{item.name}</strong>
                        {item.parentName && <small>{item.parentName}</small>}
                      </span>
                      <button
                        type="button"
                        className="icon-btn"
                        disabled={busy}
                        aria-label={`Eliminar categoría ${item.name}`}
                        title="Eliminar categoría"
                        onClick={() => void deleteCategory(item)}
                      >
                        <Trash2 size={14} strokeWidth={1.8} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="panel ticket-settings__panel" aria-labelledby="ticket-responses-title">
              <header className="ticket-settings__head">
                <div>
                  <h2 id="ticket-responses-title">Respuestas rápidas</h2>
                  <p>Plantillas que puedes insertar desde el compositor de un ticket.</p>
                </div>
                <span className="ticket-settings__count">{responses.length}</span>
              </header>
              <div className="ticket-settings__body">
                <div className="ticket-settings__form ticket-settings__form--stack">
                  <input
                    className="input"
                    value={responseTitle}
                    onChange={(event) => setResponseTitle(event.target.value)}
                    placeholder="Título de la respuesta"
                    aria-label="Título de la respuesta"
                    maxLength={120}
                  />
                  <textarea
                    className="textarea"
                    rows={2}
                    value={responseBody}
                    onChange={(event) => setResponseBody(event.target.value)}
                    placeholder="Texto de la respuesta"
                    aria-label="Texto de la respuesta"
                    maxLength={2000}
                  />
                  <button type="button" className="btn btn--primary btn--sm" disabled={busy || !responseTitle.trim() || !responseBody.trim()} onClick={() => void createResponse()}>
                    <Plus size={13} strokeWidth={2} aria-hidden="true" />Agregar plantilla
                  </button>
                </div>
                <div className="ticket-settings__list">
                  {responses.length === 0 && <p className="ticket-settings__empty">Aún no hay respuestas rápidas.</p>}
                  {responses.map((response) => (
                    <div className="ticket-settings__row ticket-settings__row--stack" key={response.id}>
                      <span>
                        <strong>{response.title}</strong>
                        <small>{response.body}</small>
                      </span>
                      <button
                        type="button"
                        className="icon-btn"
                        disabled={busy}
                        aria-label={`Eliminar respuesta ${response.title}`}
                        title="Eliminar respuesta"
                        onClick={() => void deleteResponse(response)}
                      >
                        <Trash2 size={14} strokeWidth={1.8} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
