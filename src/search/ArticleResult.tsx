import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { searchNews } from './news'

type Article = Awaited<ReturnType<typeof searchNews>>['articles'][number]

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

export function ArticleResult({ article }: { article: Article }) {
  const [failedImage, setFailedImage] = useState<string | null>(null)
  const { title, description, url, source, publishedAt, imageUrl } = article
  const dateLabel = publishedDate(publishedAt)
  const hasImage = imageUrl && imageUrl !== failedImage
  return (
    <article
      aria-label={title}
      className={hasImage ? 'article with-image' : 'article'}
    >
      {hasImage && (
        <img
          className="article-image"
          alt=""
          src={imageUrl}
          loading="lazy"
          onError={() => setFailedImage(imageUrl)}
        />
      )}
      <div className="article-meta">
        {source && <span className="source-name">{source}</span>}
        {source && dateLabel && <span aria-hidden="true">·</span>}
        {dateLabel && publishedAt && (
          <time dateTime={publishedAt}>{dateLabel}</time>
        )}
        <ArrowUpRight size={21} aria-hidden="true" />
      </div>
      <h3>
        <a href={url}>{title}</a>
      </h3>
      {description && <p className="article-description">{description}</p>}
    </article>
  )
}
