import {
  Bookmark,
  Bug,
  Check,
  ChevronDown,
  ChevronUp,
  ChevronsUp,
  CornerDownRight,
  Equal,
  Layers,
  SquareCheck,
  User,
  X,
} from 'lucide-react'
import type { ReactNode } from 'react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import type { IssueType, Member, Priority, Status } from '../types'
import { PRIORITY_META, STATUS_META, TYPE_META } from '../types'

export function Avatar({
  member,
  size = 'sm',
}: {
  member: Member | null | undefined
  size?: 'xs' | 'sm' | 'md' | 'lg'
}) {
  if (!member) {
    return (
      <span className={`avatar avatar--empty avatar--${size}`} title="Sin asignar" aria-label="Sin asignar">
        <User size={size === 'lg' ? 16 : 12} strokeWidth={1.8} aria-hidden="true" />
      </span>
    )
  }
  return (
    <span
      className={`avatar avatar--${member.tone} avatar--${size}`}
      title={`${member.name} · ${member.role}`}
      aria-label={member.name}
    >
      {member.initials}
    </span>
  )
}

export function StatusDot({ status }: { status: Status }) {
  return <span className={`dot dot--${status}`} aria-hidden="true" />
}

export function TypeIcon({ type }: { type: IssueType }) {
  const label = TYPE_META[type].label
  return (
    <span className={`type-icon type-icon--${type}`} title={label} aria-label={label} role="img">
      {type === 'epic' && <Layers size={14} strokeWidth={1.9} />}
      {type === 'story' && <Bookmark size={14} strokeWidth={1.9} />}
      {type === 'bug' && <Bug size={14} strokeWidth={1.9} />}
      {type === 'task' && <SquareCheck size={14} strokeWidth={1.9} />}
      {type === 'subtask' && <CornerDownRight size={14} strokeWidth={1.9} />}
    </span>
  )
}

const PRIORITY_ICONS: Record<Priority, ReactNode> = {
  urgent: <ChevronsUp size={14} strokeWidth={2} />,
  high: <ChevronUp size={14} strokeWidth={2} />,
  medium: <Equal size={14} strokeWidth={2} />,
  low: <ChevronDown size={14} strokeWidth={2} />,
}

export function PriorityIcon({ priority }: { priority: Priority }) {
  return (
    <span className={`priority priority--${priority}`} title={`Prioridad ${PRIORITY_META[priority].label.toLowerCase()}`}>
      {PRIORITY_ICONS[priority]}
    </span>
  )
}

export function Points({ value }: { value: number }) {
  return (
    <span className="points" title={`${value} ${value === 1 ? 'punto' : 'puntos'}`}>
      {value}
    </span>
  )
}

export interface SelectOption<T extends string> {
  value: T
  label: string
  icon?: ReactNode
  hint?: string
}

export function SelectMenu<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  variant = 'default',
  disabled = false,
}: {
  value: T
  options: SelectOption<T>[]
  onChange: (value: T) => void
  ariaLabel: string
  variant?: 'default' | 'bare'
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const current = options.find((option) => option.value === value)

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null)
      return
    }
    const update = () => {
      const rect = triggerRef.current?.getBoundingClientRect()
      if (!rect) return
      const width = Math.min(280, Math.max(rect.width, 196))
      const estimate = Math.min(300, options.length * 38 + 10)
      const spaceBelow = window.innerHeight - rect.bottom
      const spaceAbove = rect.top
      const top =
        spaceBelow < estimate + 8 && spaceAbove > spaceBelow
          ? Math.max(8, rect.top - estimate - 6)
          : rect.bottom + 4
      const left = Math.min(Math.max(12, rect.left), Math.max(12, window.innerWidth - width - 12))
      setPosition({ top, left, width })
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, options.length])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      const target = panelRef.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')
      const first = panelRef.current?.querySelector<HTMLButtonElement>('button')
      ;(target ?? first)?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [open, position])

  return (
    <div className={`select ${variant === 'bare' ? 'select--bare' : ''}`} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="select__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen((value) => !value)
        }}
        onKeyDown={(event) => {
          if (disabled) return
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setOpen(true)
          }
        }}
      >
        {current?.icon}
        <span className="select__label">{current?.label ?? 'Seleccionar'}</span>
        <ChevronDown className="select__chevron" size={13} strokeWidth={1.8} aria-hidden="true" />
      </button>
      {open &&
        position &&
        createPortal(
          <div
            className="select__panel select__panel--floating"
            role="listbox"
            id={listId}
            ref={panelRef}
            aria-label={ariaLabel}
            style={{ top: position.top, left: position.left, width: position.width }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.stopPropagation()
                setOpen(false)
                triggerRef.current?.focus()
                return
              }
              if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
              event.preventDefault()
              const items = Array.from(panelRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])
              const index = items.indexOf(document.activeElement as HTMLButtonElement)
              const next = event.key === 'ArrowDown' ? index + 1 : index - 1
              items[(next + items.length) % items.length]?.focus()
            }}
          >
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={option.value === value}
                className="select__option"
                onClick={() => {
                  onChange(option.value)
                  setOpen(false)
                  triggerRef.current?.focus()
                }}
              >
                <span className="select__optionIcon">{option.icon}</span>
                <span className="select__optionLabel">
                  {option.label}
                  {option.hint && <span className="select__hint">{option.hint}</span>}
                </span>
                {option.value === value && <Check size={14} strokeWidth={2} className="select__check" />}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  )
}

export function StatusLabel({ status }: { status: Status }) {
  return (
    <span className="status-label">
      <StatusDot status={status} />
      {STATUS_META[status].label}
    </span>
  )
}

export function Modal({
  title,
  description,
  onClose,
  children,
  footer,
  width = 560,
}: {
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  width?: number
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current()
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button, input, textarea, select, a[href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute('disabled'))
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    const frame = requestAnimationFrame(() => {
      const target = dialogRef.current?.querySelector<HTMLElement>('[data-autofocus]')
      target?.focus()
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        const end = target.value.length
        target.setSelectionRange(end, end)
      }
    })
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = overflow
      previous?.focus()
    }
  }, [])

  return createPortal(
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ width: `min(${width}px, calc(100vw - 32px))` }}
        ref={dialogRef}
      >
        <header className="modal__head">
          <div>
            <h2 className="modal__title" id={titleId}>
              {title}
            </h2>
            {description && <p className="modal__description">{description}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <X size={16} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </header>
        <div className="modal__body">{children}</div>
        {footer && <footer className="modal__foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}

interface ToastItem {
  id: string
  message: string
}

const ToastContext = createContext<((message: string) => void) | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const notify = useCallback((message: string) => {
    const id = crypto.randomUUID()
    setToasts((items) => [...items.slice(-2), { id, message }])
    window.setTimeout(() => {
      setToasts((items) => items.filter((item) => item.id !== id))
    }, 3600)
  }, [])

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div className="toast" key={toast.id}>
            <Check size={15} strokeWidth={2.2} aria-hidden="true" className="toast__icon" />
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): (message: string) => void {
  const notify = useContext(ToastContext)
  if (!notify) throw new Error('useToast debe usarse dentro de ToastProvider')
  return notify
}
