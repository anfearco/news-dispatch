import { useId, useRef, useState } from 'react'
import { ArrowUpRight, Star } from 'lucide-react'
import newsGlobe from '../assets/news-globe.svg'
import type { Article } from './news'
import './article-dialog.css'

function publishedDate(timestamp: string | null) {
  if (!timestamp) return null
  const date = new Date(timestamp)
  if (!Number.isFinite(date.getTime())) return null
  const elapsedMinutes = Math.floor((Date.now() - date.getTime()) / 60_000)
  if (elapsedMinutes >= 0 && elapsedMinutes < 24 * 60) {
    if (elapsedMinutes === 0) return 'Just now'
    const hours = Math.floor(elapsedMinutes / 60)
    return hours
      ? `${hours} hour${hours === 1 ? '' : 's'} ago`
      : `${elapsedMinutes} minute${elapsedMinutes === 1 ? '' : 's'} ago`
  }
  return date.toLocaleDateString('en-US', { dateStyle: 'medium' })
}

function ArticleHeadline({ title, url }: Pick<Article, 'title' | 'url'>) {
  const id = useId()
  const headline = useRef<HTMLAnchorElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const openArticle = useRef<HTMLAnchorElement>(null)

  return (
    <>
      <h3>
        <a
          ref={headline}
          href={url}
          aria-haspopup="dialog"
          onClick={(event) => {
            if (
              event.defaultPrevented ||
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.altKey ||
              event.shiftKey
            )
              return
            event.preventDefault()
            dialog.current?.showModal()
            cancel.current?.focus()
          }}
        >
          {title}
          <span className="article-arrow" aria-hidden="true">
            <ArrowUpRight size={21} />
          </span>
        </a>
      </h3>
      <dialog
        ref={dialog}
        className="article-dialog"
        aria-labelledby={id + '-title'}
        aria-describedby={id + '-description'}
        onClose={() => headline.current?.focus({ preventScroll: true })}
        onKeyDown={(event) => {
          if (event.key !== 'Tab') return
          if (event.shiftKey && event.target === cancel.current) {
            event.preventDefault()
            openArticle.current?.focus()
          } else if (!event.shiftKey && event.target === openArticle.current) {
            event.preventDefault()
            cancel.current?.focus()
          }
        }}
      >
        <h2 id={id + '-title'}>Open article?</h2>
        <p id={id + '-description'}>
          This article will open on <strong>{new URL(url).hostname}</strong> in
          a new tab. Your results will stay here.
        </p>
        <div className="article-dialog-actions">
          <button
            ref={cancel}
            type="button"
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
          <a
            ref={openArticle}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => dialog.current?.close()}
          >
            Open article <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </dialog>
    </>
  )
}

type ArticleResultProps = {
  article: Article
  favorite: boolean
  onToggleFavorite: () => void
}

export function ArticleResult({
  article,
  favorite,
  onToggleFavorite,
}: ArticleResultProps) {
  const [failedImage, setFailedImage] = useState<string | null>(null)
  const { title, description, url, source, publishedAt, imageUrl } = article
  const dateLabel = publishedDate(publishedAt)
  const hasImage = imageUrl && imageUrl !== failedImage
  return (
    <article aria-label={title} className="article">
      {hasImage ? (
        <img
          className="article-image"
          alt=""
          src={imageUrl}
          loading="lazy"
          onError={() => setFailedImage(imageUrl)}
        />
      ) : (
        <img
          className="article-image article-placeholder"
          alt=""
          src={newsGlobe}
        />
      )}
      <div className="article-meta">
        <span className="source-name">{source}</span>
        {dateLabel && publishedAt && (
          <time dateTime={publishedAt}>
            <span aria-hidden="true">·</span> {dateLabel}
          </time>
        )}
        <button
          className="article-favorite"
          type="button"
          aria-label={`Favorite article: ${title}`}
          title={favorite ? 'Remove from favorites' : 'Add to favorites'}
          aria-pressed={favorite}
          onClick={onToggleFavorite}
        >
          <Star
            size={20}
            aria-hidden="true"
            fill={favorite ? 'currentColor' : 'none'}
          />
        </button>
      </div>
      <ArticleHeadline title={title} url={url} />
      {description && <p className="article-description">{description}</p>}
    </article>
  )
}
