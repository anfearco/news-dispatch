import { useLayoutEffect, useRef } from 'react'
import { ResultLimitError } from './news'
import type { useNewsSearch } from './useNewsSearch'
import './Pagination.css'

type Results = ReturnType<typeof useNewsSearch>['results']

export function Pagination({ results }: { results: Results }) {
  const footer = useRef<HTMLDivElement>(null)
  const requestedAt = useRef<number | null>(null)
  const { data, isFetchingNextPage, isFetchNextPageError, hasNextPage } =
    results
  const count = data?.articles.length ?? 0
  const limit = results.error instanceof ResultLimitError
  const pending = results.fetchStatus !== 'idle'

  useLayoutEffect(() => {
    const index = requestedAt.current
    if (pending || index === null) return
    requestedAt.current = null
    // Continue keyboard navigation at the first new story, without scrolling.
    if (
      count > index &&
      (footer.current?.contains(document.activeElement) ||
        document.activeElement === document.body)
    ) {
      const links =
        footer.current?.parentElement?.querySelectorAll<HTMLAnchorElement>(
          'article h3 a',
        )
      links?.[index]?.focus({ preventScroll: true })
    }
  }, [count, pending])

  if (!data || (!count && !hasNextPage)) return null

  let message = hasNextPage
    ? `Showing ${count.toLocaleString('en-US')} of ${data.totalResults.toLocaleString('en-US')} articles`
    : 'End of results'
  if (results.isPaused) message = 'Waiting for a connection…'
  else if (isFetchNextPageError && !isFetchingNextPage) {
    message = limit
      ? results.error.message
      : 'Couldn’t load more articles. ' + results.error.message
  }

  return (
    <div className="pagination" ref={footer}>
      <p>{message}</p>
      {hasNextPage && !limit && (
        <button
          type="button"
          aria-disabled={pending}
          onClick={() => {
            if (pending) return
            requestedAt.current = count
            void results.fetchNextPage({ cancelRefetch: false })
          }}
        >
          {isFetchingNextPage
            ? 'Loading…'
            : isFetchNextPageError
              ? 'Try again'
              : 'Load more'}
        </button>
      )}
    </div>
  )
}
