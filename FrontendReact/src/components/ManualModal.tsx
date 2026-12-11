import { useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import manualSource from '../content/manual-usuario.md?raw'
import { Modal } from './ui'

const CALLOUT_LABEL: Record<string, string> = {
  info: 'Información',
  tip: 'Consejo',
  warning: 'Advertencia',
  important: 'Importante',
  note: 'Nota',
}

function prepareManual(source: string) {
  let text = source.replace(/^---[\s\S]*?---\s*/, '')
  text = text.replace(/^# Manual de usuario de Tum\s*/m, '')
  text = text.replace(/^## Contenido[\s\S]*?(?=^# 1\. Introducción)/m, '')
  text = text.replace(/\]\(imagenes\//g, '](/manual/imagenes/')
  text = text.replace(/^> \[!(info|tip|warning|important|note)\][ \t]*(.*)\n((?:>.*(?:\n|$))*)/gm, (_match, type, title, body) => {
    const content = body.split('\n').map((line: string) => line.replace(/^> ?/, '')).join('\n').trim()
    const label = title ? `${CALLOUT_LABEL[type] ?? type}: ${title}` : (CALLOUT_LABEL[type] ?? type)
    return `> **${label}**\n>\n${content.split('\n').map((line: string) => `> ${line}`).join('\n')}\n`
  })
  return text
}

export function ManualModal({ onClose }: { onClose: () => void }) {
  const markdown = useMemo(() => prepareManual(manualSource), [])
  const [query, setQuery] = useState('')
  const sections = useMemo(() => {
    const matches = [...markdown.matchAll(/^## (.+)$/gm)].map((match) => match[1])
    return query ? matches.filter((title) => title.toLowerCase().includes(query.toLowerCase())) : matches.slice(0, 18)
  }, [markdown, query])

  return (
    <Modal
      title="Manual de usuario"
      description="Guía de Tum para el día a día."
      onClose={onClose}
      width={1040}
      footer={<button type="button" className="btn btn--secondary" onClick={onClose}>Cerrar</button>}
    >
      <div className="manual">
        <aside className="manual__toc">
          <label className="manual__search">
            <span>Buscar en el manual</span>
            <input className="input input--sm" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ej. tickets, SLA, Gantt" aria-label="Buscar en el manual" />
          </label>
          <p className="manual__toc-title">Secciones</p>
          {sections.map((title) => (
            <a key={title} href={`#manual-${title.toLowerCase().replace(/[^a-z0-9áéíóúñ]+/g, '-')}`}>{title}</a>
          ))}
        </aside>
        <article className="manual__doc">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              a: ({ href, children, ...props }) => <a href={href} target={href?.startsWith('http') ? '_blank' : undefined} rel={href?.startsWith('http') ? 'noreferrer' : undefined} {...props}>{children}</a>,
              img: ({ alt, ...props }) => <img alt={alt ?? ''} loading="lazy" {...props} />,
              h2: ({ children, ...props }) => {
                const title = String(children)
                return <h2 id={`manual-${title.toLowerCase().replace(/[^a-z0-9áéíóúñ]+/g, '-')}`} {...props}>{children}</h2>
              },
            }}
          >
            {markdown}
          </ReactMarkdown>
        </article>
      </div>
    </Modal>
  )
}
