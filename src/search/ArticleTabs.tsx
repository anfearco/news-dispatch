import { useRef, type KeyboardEvent } from 'react'
import { Star } from 'lucide-react'

export type ArticleView = 'results' | 'favorites'

type ArticleTabsProps = {
  active: ArticleView
  onChange: (view: ArticleView) => void
  favoriteCount: number
}

export function ArticleTabs({
  active,
  onChange,
  favoriteCount,
}: ArticleTabsProps) {
  const results = useRef<HTMLButtonElement>(null)
  const favorites = useRef<HTMLButtonElement>(null)

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    let next: ArticleView
    if (event.key === 'Home') next = 'results'
    else if (event.key === 'End') next = 'favorites'
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
      next = active === 'favorites' ? 'results' : 'favorites'
    else return

    event.preventDefault()
    onChange(next)
    const target = next === 'favorites' ? favorites : results
    target.current?.focus()
  }

  return (
    <>
      <div
        className="article-tabs"
        role="tablist"
        aria-label="Articles"
        onKeyDown={handleKey}
      >
        <button
          type="button"
          role="tab"
          id="results-tab"
          aria-controls="results-panel"
          aria-selected={active === 'results'}
          tabIndex={active === 'results' ? 0 : -1}
          ref={results}
          onClick={() => onChange('results')}
        >
          Search results
        </button>
        <button
          type="button"
          role="tab"
          id="favorites-tab"
          aria-controls="favorites-panel"
          aria-selected={active === 'favorites'}
          aria-describedby="favorites-count"
          tabIndex={active === 'favorites' ? 0 : -1}
          ref={favorites}
          onClick={() => onChange('favorites')}
        >
          <Star size={17} aria-hidden="true" />
          Favorite articles
          {favoriteCount > 0 && (
            <span className="favorites-count" aria-hidden="true">
              {favoriteCount}
            </span>
          )}
        </button>
      </div>
      <span
        id="favorites-count"
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
      >
        {favoriteCount}{' '}
        {favoriteCount === 1 ? 'favorite article' : 'favorite articles'}
      </span>
    </>
  )
}
