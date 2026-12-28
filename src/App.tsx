import { useRef, useState } from 'react'
import {
  Star,
  CalendarDays,
  ChevronDown,
  ListFilter,
  Search,
  X,
} from 'lucide-react'
import newsGlobe from './assets/news-globe.svg'
import { ArticleResult } from './search/ArticleResult'
import { ArticleTabs, type ArticleView } from './search/ArticleTabs'
import { articleKey, type Article } from './search/news'
import { HistoryPanel } from './search/HistoryPanel'
import { Pagination } from './search/Pagination'
import { SearchFeedback } from './search/SearchFeedback'
import {
  dateRangeLabels,
  dateRanges,
  maxQueryLength,
  sortOrders,
  type DateRange,
  type SortOrder,
} from './search/parameters'
import { useNewsSearch } from './search/useNewsSearch'
import { useFavoriteArticles } from './search/useFavoriteArticles'
import { useVisitHistory } from './search/useVisitHistory'

const topics = ['Colombian coffee', 'Formula 1', 'AI']
const sortLabels: Record<SortOrder, string> = {
  relevancy: 'Relevance',
  publishedAt: 'Newest first',
  popularity: 'Popularity',
}

function Masthead({ onHome }: { onHome: (focusSearch: boolean) => void }) {
  const today = new Date()
  const timestamp = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-')

  return (
    <header className="masthead">
      <h1>
        <a
          href="/"
          aria-label="News Dispatch home"
          onClick={(event) => {
            if (
              event.defaultPrevented ||
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            )
              return
            event.preventDefault()
            // Keyboard activation goes straight to search. Taps leave the keyboard closed.
            onHome(event.detail === 0)
          }}
        >
          News Dispatch
        </a>
      </h1>
      <time dateTime={timestamp}>
        <span className="full-date">
          {today.toLocaleDateString('en-US', { dateStyle: 'full' })}
        </span>
        <span className="short-date">
          {today.toLocaleDateString('en-US', { dateStyle: 'medium' })}
        </span>
      </time>
    </header>
  )
}

export default function App() {
  const {
    draft,
    setDraft,
    resetSearch,
    term,
    submit,
    sort,
    setSort,
    range,
    setRange,
    queryKey,
    results,
  } = useNewsSearch()
  const { favorites, toggleFavorite, storageError } = useFavoriteArticles()
  const history = useVisitHistory()
  const [view, setView] = useState<ArticleView>('results')
  const favoritesPanel = useRef<HTMLElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const dateSelect = useRef<HTMLSelectElement>(null)
  const count = results.data?.totalResults

  function handleFavorite(article: Article, index: number) {
    if (view === 'favorites' && favoritesPanel.current) {
      // Transfer focus before removing the row that contains the active button.
      const buttons =
        favoritesPanel.current.querySelectorAll<HTMLButtonElement>(
          '.article-favorite',
        )
      const next =
        buttons[index + 1] ?? buttons[index - 1] ?? favoritesPanel.current
      next.focus({ preventScroll: true })
    }
    toggleFavorite(article)
  }

  function renderArticle(article: Article, index: number) {
    const key = articleKey(article.url)
    return (
      <ArticleResult
        key={article.url}
        article={article}
        favorite={favorites.has(key)}
        visitLabel={history.visitLabel(key, article.sourceKey)}
        onVisit={() => history.recordVisit(article)}
        onToggleFavorite={() => handleFavorite(article, index)}
      />
    )
  }

  return (
    <div className="dispatch">
      <Masthead
        onHome={(focusSearch) => {
          setView('results')
          resetSearch()
          if (focusSearch) inputRef.current?.focus()
        }}
      />
      <main className={term ? undefined : 'first-visit'}>
        <form
          className="search-form"
          role="search"
          onSubmit={(event) => {
            event.preventDefault()
            if (!draft.trim()) {
              inputRef.current?.focus()
              return
            }
            setView('results')
            submit()
          }}
        >
          <div className="query-field">
            <Search aria-hidden="true" size={22} />
            <div className="query-entry">
              <label className="sr-only" htmlFor="news-query">
                Search news
              </label>
              <input
                id="news-query"
                type="search"
                placeholder="Search news"
                ref={inputRef}
                value={draft}
                maxLength={maxQueryLength}
                onChange={(event) => setDraft(event.target.value)}
              />
              {!term && !draft && (
                <span className="wide-search-hint" aria-hidden="true">
                  Search for a topic, person, or place
                </span>
              )}
            </div>
            {draft && (
              <button
                className="clear-search"
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setDraft('')
                  inputRef.current?.focus()
                }}
              >
                <X aria-hidden="true" size={20} />
              </button>
            )}
          </div>
          <button className="search-submit" type="submit">
            Search
          </button>
        </form>
        <ArticleTabs
          active={view}
          onChange={setView}
          favoriteCount={favorites.size}
          hasHistory={history.hasHistory}
        />
        {history.storageError && (
          <p className="storage-warning" role="alert">
            {history.hasHistory
              ? 'Your browser couldn’t save your visit history. Changes will only last until you reload.'
              : 'Your browser couldn’t clear the saved history. Previous visits may return when you reload.'}
          </p>
        )}
        {storageError && (
          <p className="storage-warning" role="alert">
            Your browser couldn’t store this change. It will only apply in this
            tab until you reload.
          </p>
        )}
        <section
          id="results-panel"
          role="tabpanel"
          aria-labelledby="results-tab"
          hidden={view !== 'results'}
        >
          {!term && (
            <div className="search-intro">
              <img src={newsGlobe} width="205" height="123" alt="" />
              <h2>What’s in the news?</h2>
              <div className="topic-list">
                <span>Try</span>
                {topics.map((topic) => (
                  <button
                    className="topic-suggestion"
                    type="button"
                    key={topic}
                    onClick={() => submit(topic)}
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>
          )}
          {term && (
            <div className="results-header">
              <h2>
                {count === undefined
                  ? 'Search results'
                  : `${count.toLocaleString('en-US')} ${count === 1 ? 'article' : 'articles'}`}
              </h2>
              <div className="result-controls">
                <div className="sort-control">
                  <label htmlFor="publication-date">Publication date</label>
                  <div
                    className="sort-field"
                    data-active={range !== 'any' || undefined}
                  >
                    <CalendarDays aria-hidden="true" size={18} />
                    <select
                      id="publication-date"
                      ref={dateSelect}
                      value={range}
                      onChange={(event) =>
                        setRange(event.target.value as DateRange)
                      }
                    >
                      {dateRanges.map((value) => (
                        <option key={value} value={value}>
                          {dateRangeLabels[value]}
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden="true" size={16} />
                  </div>
                </div>
                <div className="sort-control">
                  <label htmlFor="sort-order">Sort by</label>
                  <div className="sort-field">
                    <ListFilter aria-hidden="true" size={18} />
                    <select
                      id="sort-order"
                      value={sort}
                      onChange={(event) =>
                        setSort(event.target.value as SortOrder)
                      }
                    >
                      {sortOrders.map((order) => (
                        <option key={order} value={order}>
                          {sortLabels[order]}
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden="true" size={16} />
                  </div>
                </div>
              </div>
            </div>
          )}
          <SearchFeedback
            term={term}
            range={range}
            onClearRange={() => {
              setRange('any')
              dateSelect.current?.focus()
            }}
            results={results}
            onEdit={() => {
              inputRef.current?.focus()
              inputRef.current?.select()
            }}
          />
          {view === 'results' && (
            <>
              {results.data?.articles.map(renderArticle)}
              <Pagination key={JSON.stringify(queryKey)} results={results} />
            </>
          )}
        </section>
        <section
          id="favorites-panel"
          role="tabpanel"
          aria-labelledby="favorites-tab"
          ref={favoritesPanel}
          tabIndex={favorites.size ? -1 : 0}
          hidden={view !== 'favorites'}
        >
          {view === 'favorites' &&
            (favorites.size ? (
              [...favorites.values()].reverse().map(renderArticle)
            ) : (
              <div className="feedback-panel favorites-empty">
                <span className="feedback-icon" aria-hidden="true">
                  <Star size={28} />
                </span>
                <div>
                  <h2 className="feedback-title">No favorite articles yet</h2>
                  <p className="feedback-detail">
                    Select the star on an article to add it to your favorites.
                  </p>
                </div>
              </div>
            ))}
        </section>
        {history.hasHistory && (
          <section
            id="history-panel"
            role="tabpanel"
            aria-labelledby="history-tab"
            hidden={view !== 'history'}
          >
            {view === 'history' && (
              <HistoryPanel
                visits={history.visits}
                onVisit={history.recordVisit}
                onClear={history.clearHistory}
              />
            )}
          </section>
        )}
      </main>
    </div>
  )
}
