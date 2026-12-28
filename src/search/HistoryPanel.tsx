import { useRef } from 'react'
import { ArticleHeadline } from './ArticleHeadline'
import { ConfirmationDialog } from './ConfirmationDialog'
import type { Visit } from './useVisitHistory'

const openedAt = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

type HistoryPanelProps = {
  visits: Visit[]
  onVisit: (visit: Visit) => void
  onClear: () => void
}

export function HistoryPanel({ visits, onVisit, onClear }: HistoryPanelProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const clearButton = useRef<HTMLButtonElement>(null)

  return (
    <>
      <div className="history-header">
        <h2>Recently opened</h2>
        <button
          ref={clearButton}
          type="button"
          className="clear-history"
          aria-haspopup="dialog"
          onClick={() => dialog.current?.showModal()}
        >
          Clear history
        </button>
        <ConfirmationDialog
          dialog={dialog}
          title="Clear visit history?"
          confirmLabel="Clear history"
          onClose={() => clearButton.current?.focus({ preventScroll: true })}
          onConfirm={onClear}
        >
          This removes all visits from News Dispatch in this browser. Your
          favorite articles will be kept.
        </ConfirmationDialog>
      </div>
      {visits.map((visit) => (
        <article
          className="history-entry"
          key={visit.articleKey}
          aria-label={visit.title}
        >
          <div className="article-meta">
            <span className="source-name">{visit.source}</span>
            <time dateTime={new Date(visit.lastOpenedAt).toISOString()}>
              <span aria-hidden="true">·</span>{' '}
              {openedAt.format(visit.lastOpenedAt)}
            </time>
          </div>
          <ArticleHeadline
            title={visit.title}
            url={visit.url}
            onVisit={() => onVisit(visit)}
          />
        </article>
      ))}
    </>
  )
}
