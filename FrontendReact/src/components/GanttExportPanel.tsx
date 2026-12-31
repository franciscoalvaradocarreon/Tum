import { Copy, FileSpreadsheet, FileText, Image as ImageIcon, Link2, Printer } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { downloadGanttCsv, exportGanttPdf, exportGanttPng } from '../lib/ganttReport'
import type { GanttReportBounds, GanttReportModel } from '../lib/ganttReport'
import type { GanttShareLinkStatus, Project } from '../types'
import { Modal, useToast } from './ui'

function shareUrl(token: string) {
  const url = new URL(window.location.href)
  url.hash = `#/compartir/${token}`
  return url.toString()
}

function expiryLabel(value: string) {
  return new Date(value).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function GanttExportPanel({
  project,
  model,
  bounds,
  canShare,
  onClose,
  onOpenPrintable,
}: {
  project: Project
  model: GanttReportModel
  bounds: GanttReportBounds
  canShare: boolean
  onClose: () => void
  onOpenPrintable: () => void
}) {
  const notify = useToast()
  const linkInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'png' | 'pdf' | 'csv' | null>(null)
  const [shareBusy, setShareBusy] = useState(false)
  const [shareStatus, setShareStatus] = useState<GanttShareLinkStatus | null>(null)
  const [createdLink, setCreatedLink] = useState<string | null>(null)

  useEffect(() => {
    if (!canShare) return
    let active = true
    void api.ganttShareStatus(project.id)
      .then((result) => {
        if (active) setShareStatus(result)
      })
      .catch(() => {
        if (active) setShareStatus({ active: false, createdAt: null, expiresAt: null })
      })
    return () => {
      active = false
    }
  }, [canShare, project.id])

  async function download(kind: 'png' | 'pdf' | 'csv') {
    if (busy) return
    setBusy(kind)
    try {
      if (kind === 'png') await exportGanttPng(model, bounds)
      if (kind === 'pdf') await exportGanttPdf(model, bounds)
      if (kind === 'csv') downloadGanttCsv(model)
      notify('Descarga preparada')
    } catch {
      notify('No se pudo preparar la descarga')
    } finally {
      setBusy(null)
    }
  }

  async function createLink() {
    if (shareBusy) return
    setShareBusy(true)
    try {
      const hadActive = Boolean(shareStatus?.active)
      const created = await api.createGanttShare(project.id)
      setCreatedLink(shareUrl(created.token))
      setShareStatus({ active: true, createdAt: new Date().toISOString(), expiresAt: created.expiresAt })
      notify(hadActive ? 'Enlace nuevo creado; el anterior dejó de funcionar' : 'Enlace de solo lectura creado')
    } catch {
      notify('No se pudo crear el enlace')
    } finally {
      setShareBusy(false)
    }
  }

  async function revokeLink() {
    if (shareBusy) return
    setShareBusy(true)
    try {
      await api.revokeGanttShare(project.id)
      setShareStatus({ active: false, createdAt: null, expiresAt: null })
      setCreatedLink(null)
      notify('Enlace revocado')
    } catch {
      notify('No se pudo revocar el enlace')
    } finally {
      setShareBusy(false)
    }
  }

  async function copyLink() {
    if (!createdLink) return
    try {
      await navigator.clipboard.writeText(createdLink)
      notify('Enlace copiado')
    } catch {
      linkInput.current?.select()
      notify('Selecciona y copia el enlace manualmente')
    }
  }

  return (
    <Modal
      title="Exportar y compartir"
      description="Descarga el Gantt o compártelo en modo de solo lectura."
      onClose={onClose}
      width={640}
      footer={<button type="button" className="btn btn--secondary" onClick={onClose}>Cerrar</button>}
    >
      <div className="gantt-export">
        <section className="gantt-export__section">
          <h3>Descargar</h3>
          <p>PNG y PDF respetan los filtros y el periodo visible; el CSV incluye todas las tareas filtradas.</p>
          <div className="gantt-export__files">
            <button type="button" className="gantt-export__file" disabled={busy !== null} onClick={() => void download('png')}>
              <ImageIcon size={17} strokeWidth={1.7} aria-hidden="true" />
              <strong>{busy === 'png' ? 'Generando…' : 'PNG'}</strong>
              <span>Imagen de la línea de tiempo</span>
            </button>
            <button type="button" className="gantt-export__file" disabled={busy !== null} onClick={() => void download('pdf')}>
              <FileText size={17} strokeWidth={1.7} aria-hidden="true" />
              <strong>{busy === 'pdf' ? 'Generando…' : 'PDF'}</strong>
              <span>Documento paginado para compartir</span>
            </button>
            <button type="button" className="gantt-export__file" disabled={busy !== null} onClick={() => void download('csv')}>
              <FileSpreadsheet size={17} strokeWidth={1.7} aria-hidden="true" />
              <strong>CSV</strong>
              <span>Tareas, fechas, responsable y puntos</span>
            </button>
          </div>
        </section>

        <section className="gantt-export__section gantt-export__section--row">
          <div>
            <h3>Vista imprimible</h3>
            <p>Una lámina limpia del proyecto, lista para imprimir o guardar como PDF.</p>
          </div>
          <button type="button" className="btn btn--secondary btn--sm" onClick={onOpenPrintable}>
            <Printer size={14} strokeWidth={1.8} aria-hidden="true" />
            Abrir vista imprimible
          </button>
        </section>

        <section className="gantt-export__section">
          <div className="gantt-export__share-head">
            <div>
              <h3>Enlace de solo lectura</h3>
              <p>Quien tenga el enlace podrá ver el Gantt sin editar el proyecto.</p>
            </div>
            <Link2 size={17} strokeWidth={1.7} aria-hidden="true" />
          </div>
          {!canShare ? (
            <p className="gantt-export__note">Solo quien puede editar el proyecto puede crear o revocar enlaces.</p>
          ) : createdLink ? (
            <div className="gantt-export__link-created">
              <div className="gantt-export__link-row">
                <input
                  ref={linkInput}
                  className="input"
                  readOnly
                  value={createdLink}
                  aria-label="Enlace de solo lectura"
                  onFocus={(event) => event.currentTarget.select()}
                />
                <button type="button" className="btn btn--primary btn--sm" onClick={() => void copyLink()}>
                  <Copy size={13} strokeWidth={1.8} aria-hidden="true" />
                  Copiar enlace
                </button>
              </div>
              <p className="gantt-export__expiry">
                Caduca el {shareStatus?.expiresAt ? expiryLabel(shareStatus.expiresAt) : '…'}. Por seguridad, este enlace no se volverá a mostrar.
              </p>
              <button type="button" className="btn btn--quiet btn--sm" disabled={shareBusy} onClick={() => void revokeLink()}>
                Revocar enlace
              </button>
            </div>
          ) : shareStatus?.active ? (
            <div className="gantt-export__link-active">
              <p>Hay un enlace activo hasta el {shareStatus.expiresAt ? expiryLabel(shareStatus.expiresAt) : '…'}.</p>
              <p className="gantt-export__expiry">Por seguridad, el enlace solo se muestra al crearlo. Puedes revocarlo o crear uno nuevo.</p>
              <div className="gantt-export__link-actions">
                <button type="button" className="btn btn--secondary btn--sm" disabled={shareBusy} onClick={() => void createLink()}>
                  Crear enlace nuevo
                </button>
                <button type="button" className="btn btn--quiet btn--sm" disabled={shareBusy} onClick={() => void revokeLink()}>
                  Revocar enlace
                </button>
              </div>
            </div>
          ) : (
            <div className="gantt-export__link-empty">
              <button type="button" className="btn btn--secondary btn--sm" disabled={shareBusy || shareStatus === null} onClick={() => void createLink()}>
                {shareBusy ? 'Creando…' : 'Crear enlace'}
              </button>
              <span className="gantt-export__expiry">Caduca a los 30 días y puedes revocarlo cuando quieras.</span>
            </div>
          )}
        </section>
      </div>
    </Modal>
  )
}
