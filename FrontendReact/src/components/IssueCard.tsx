import { ChevronDown, ChevronUp, LockKeyhole, MessageSquare } from 'lucide-react'
import type { DragEvent } from 'react'
import type { Issue, Member } from '../types'
import { Avatar, Points, PriorityIcon, TypeIcon } from './ui'

export function IssueCard({
  issue,
  epic,
  member,
  onOpen,
  onDragStart,
  onDragEnd,
  onRankUp,
  onRankDown,
  blockedBy = [],
  draggable = true,
}: {
  issue: Issue
  epic?: Issue | null
  member: Member | null
  onOpen: () => void
  onDragStart: (event: DragEvent<HTMLElement>) => void
  onDragEnd: () => void
  onRankUp?: () => void
  onRankDown?: () => void
  blockedBy?: Issue[]
  draggable?: boolean
}) {
  return (
    <article
      className={`card ${draggable ? '' : 'card--static'}`}
      draggable={draggable}
      data-issue-id={issue.id}
      onDragStart={draggable ? onDragStart : undefined}
      onDragEnd={draggable ? onDragEnd : undefined}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onOpen()
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`${issue.key}: ${issue.title}`}
    >
      <div className="card__top">
        <span className="card__key">
          <TypeIcon type={issue.type} />
          {issue.key}
        </span>
        <span className="card__rank">
          {onRankUp && (
            <button
              type="button"
              className="card__rank-btn"
              aria-label={`Subir ${issue.key}`}
              onClick={(event) => {
                event.stopPropagation()
                onRankUp()
              }}
            >
              <ChevronUp size={11} strokeWidth={2.2} />
            </button>
          )}
          {onRankDown && (
            <button
              type="button"
              className="card__rank-btn"
              aria-label={`Bajar ${issue.key}`}
              onClick={(event) => {
                event.stopPropagation()
                onRankDown()
              }}
            >
              <ChevronDown size={11} strokeWidth={2.2} />
            </button>
          )}
        </span>
        <PriorityIcon priority={issue.priority} />
      </div>

      <p className="card__title">{issue.title}</p>

      {epic && (
        <span className="card__epic" title={epic.title}>
          <TypeIcon type="epic" />
          {epic.key}
          <span>{epic.title}</span>
        </span>
      )}

      {blockedBy.length > 0 && (
        <span className="card__blocked" title={`Bloqueada por ${blockedBy.map((item) => item.key).join(', ')}`}>
          <LockKeyhole size={11} strokeWidth={1.9} aria-hidden="true" />
          {blockedBy.length === 1 ? blockedBy[0].key : `${blockedBy.length} bloqueos`}
        </span>
      )}

      {issue.labels.length > 0 && (
        <div className="card__labels">
          {issue.labels.slice(0, 2).map((label) => (
            <span className="label" key={label}>
              {label}
            </span>
          ))}
          {issue.labels.length > 2 && <span className="label label--count">+{issue.labels.length - 2}</span>}
        </div>
      )}

      <div className="card__foot">
        <span className="card__signals">
          {issue.comments.length > 0 && (
            <span className="card__comments" title={`${issue.comments.length} comentarios`}>
              <MessageSquare size={12} strokeWidth={1.8} aria-hidden="true" />
              {issue.comments.length}
            </span>
          )}
        </span>
        <span className="card__right">
          <Points value={issue.points} />
          <Avatar member={member} size="sm" />
        </span>
      </div>
    </article>
  )
}
