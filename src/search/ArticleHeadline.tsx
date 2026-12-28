import { useRef } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { ConfirmationDialog } from './ConfirmationDialog'
import type { Article } from './news'

export function ArticleHeadline({
  title,
  url,
  onVisit,
}: Pick<Article, 'title' | 'url'> & { onVisit: () => void }) {
  const headline = useRef<HTMLAnchorElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  return (
    <>
      <h3>
        <a
          ref={headline}
          href={url}
          aria-haspopup="dialog"
          onClick={(event) => {
            if (event.defaultPrevented || event.button !== 0 || event.altKey)
              return
            if (event.ctrlKey || event.metaKey) {
              onVisit()
              return
            }
            if (event.shiftKey) return
            event.preventDefault()
            dialog.current?.showModal()
          }}
          onAuxClick={(event) => {
            if (!event.defaultPrevented && event.button === 1) onVisit()
          }}
        >
          {title}
          <span className="article-arrow" aria-hidden="true">
            <ArrowUpRight size={21} />
          </span>
        </a>
      </h3>
      <ConfirmationDialog
        dialog={dialog}
        title="Open article?"
        confirmLabel="Open article"
        href={url}
        onConfirm={onVisit}
        onClose={() => headline.current?.focus({ preventScroll: true })}
      >
        This article will open on <strong>{new URL(url).hostname}</strong> in a
        new tab. Your results will stay here.
      </ConfirmationDialog>
    </>
  )
}
