import { CircleAlert, Search } from 'lucide-react'
import type { useNewsSearch } from './useNewsSearch'
import './SearchFeedback.css'

type SearchFeedbackProps = {
  term: string
  results: ReturnType<typeof useNewsSearch>['results']
  onEdit: () => void
}

export function SearchFeedback({ term, results, onEdit }: SearchFeedbackProps) {
  let title = ''
  let detail = ''
  let context = ''
  let action
  let showPlaceholders = false
  let announcementOnly = false
  if (term) {
    const { data } = results
    if (results.isFetchingNextPage) {
      title = 'Loading more articles…'
      announcementOnly = true
    } else if (results.isFetchNextPageError) {
      title = results.error.message
      announcementOnly = true
    } else if (results.isPaused) {
      title = `Waiting for a connection to search for “${term}”.`
    } else if (results.isFetching) {
      title = data
        ? `Updating results for “${term}”…`
        : `Searching for “${term}”…`
      showPlaceholders = !data
    } else if (results.isError) {
      title = data
        ? `Couldn’t update results for “${term}”.`
        : 'Couldn’t load articles'
      if (!data) context = `Search for “${term}”.`
      detail = results.error.message
      action = (
        <button type="button" onClick={() => void results.refetch()}>
          Try again
        </button>
      )
    } else if (data && !data.articles.length && !results.hasNextPage) {
      title = 'No articles found'
      context = `0 articles for “${term}”.`
      detail = 'Check the spelling or try a broader topic, like “space”.'
      action = (
        <button type="button" onClick={onEdit}>
          Edit search
        </button>
      )
    } else if (data && data.added !== null) {
      title = `${data.added} more ${data.added === 1 ? 'article' : 'articles'} added. ${data.articles.length} shown.`
      if (!results.hasNextPage) title += ' End of results.'
      announcementOnly = true
    } else if (data) {
      title = `${data.totalResults.toLocaleString('en-US')} ${data.totalResults === 1 ? 'article' : 'articles'} for “${term}”.`
      announcementOnly = true
    }
  }

  const showPanel = Boolean(action && !results.data?.articles.length)
  const StateIcon = results.isError ? CircleAlert : Search
  return (
    <div className={showPanel ? 'feedback-panel' : undefined}>
      {showPanel && (
        <span className="feedback-icon" aria-hidden="true">
          <StateIcon size={30} strokeWidth={1.8} />
        </span>
      )}
      <div
        role="status"
        aria-atomic="true"
        className={announcementOnly ? 'sr-only' : 'search-feedback'}
        data-loading={showPlaceholders || undefined}
      >
        {action ? (
          <h2 className="feedback-title">{title}</h2>
        ) : (
          title && <p className="feedback-title">{title}</p>
        )}
        {context && <span className="sr-only">{context}</span>}
        {detail && <p className="feedback-detail">{detail}</p>}
      </div>
      {action && <div className="feedback-action">{action}</div>}
      {showPlaceholders && (
        <div className="loading-rows" aria-hidden="true">
          {[0, 1, 2].map((row) => (
            <div key={row} className="loading-row">
              <div className="loading-meta" />
              <div className="loading-story">
                <div className="loading-headline">
                  <span />
                  <span />
                </div>
                <div className="loading-image" />
              </div>
              <div className="loading-description">
                <span />
                <span />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
