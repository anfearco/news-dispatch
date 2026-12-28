import { useState } from 'react'
import { Star } from 'lucide-react'
import newsGlobe from '../assets/news-globe.svg'
import type { Article } from './news'
import { ArticleHeadline } from './ArticleHeadline'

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

type ArticleResultProps = {
  article: Article
  visitLabel: 'Opened' | 'Source visited' | null
  onVisit: () => void
  favorite: boolean
  onToggleFavorite: () => void
}

export function ArticleResult({
  article,
  visitLabel,
  onVisit,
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
        {visitLabel && (
          <span className="article-visit">
            <span aria-hidden="true">·</span> {visitLabel}
          </span>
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
      <ArticleHeadline title={title} url={url} onVisit={onVisit} />
      {description && <p className="article-description">{description}</p>}
    </article>
  )
}
