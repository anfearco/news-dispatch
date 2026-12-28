import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { History, Star } from 'lucide-react'

const tabs = [
  { id: 'results', label: 'Search results', shortLabel: 'Results', icon: null },
  {
    id: 'favorites',
    label: 'Favorite articles',
    shortLabel: 'Favorites',
    icon: Star,
  },
  { id: 'history', label: 'History', shortLabel: 'History', icon: History },
] as const

export type ArticleView = (typeof tabs)[number]['id']

type ArticleTabsProps = {
  active: ArticleView
  onChange: (view: ArticleView) => void
  favoriteCount: number
  hasHistory: boolean
}

export function ArticleTabs({
  active,
  onChange,
  favoriteCount,
  hasHistory,
}: ArticleTabsProps) {
  const buttons = useRef<
    Partial<Record<ArticleView, HTMLButtonElement | null>>
  >({})
  const visibleTabs = tabs.filter((tab) => tab.id !== 'history' || hasHistory)

  // History can disappear after confirmation or a clear in another window.
  useLayoutEffect(() => {
    if (active === 'history' && !hasHistory) {
      onChange('results')
      if (document.activeElement === document.body)
        buttons.current.results?.focus()
    }
  }, [active, hasHistory, onChange])

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    const index = visibleTabs.findIndex((tab) => tab.id === active)
    const count = visibleTabs.length
    let next: number
    if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = count - 1
    else if (event.key === 'ArrowLeft') next = (index + count - 1) % count
    else if (event.key === 'ArrowRight') next = (index + 1) % count
    else return

    event.preventDefault()
    const { id } = visibleTabs[next]
    onChange(id)
    buttons.current[id]?.focus()
  }

  return (
    <>
      <div
        className="article-tabs"
        data-history={hasHistory || undefined}
        role="tablist"
        aria-label="Articles"
        onKeyDown={handleKey}
      >
        {visibleTabs.map(({ id, label, shortLabel, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={id + '-tab'}
            aria-label={label}
            aria-controls={id + '-panel'}
            aria-selected={active === id}
            aria-describedby={
              id === 'favorites' ? 'favorites-count' : undefined
            }
            tabIndex={active === id ? 0 : -1}
            ref={(node) => {
              buttons.current[id] = node
            }}
            onClick={() => onChange(id)}
          >
            {Icon && <Icon size={17} aria-hidden="true" />}
            {label === shortLabel ? (
              label
            ) : (
              <>
                <span className="tab-label">{label}</span>
                <span className="tab-label-short">{shortLabel}</span>
              </>
            )}
            {id === 'favorites' && favoriteCount > 0 && (
              <span className="favorites-count" aria-hidden="true">
                {favoriteCount}
              </span>
            )}
          </button>
        ))}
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
