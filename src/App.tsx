import { useRef } from 'react'
import { CalendarDays, ChevronDown, ListFilter, Search, X } from 'lucide-react'
import newsGlobe from './assets/news-globe.svg'
import { ArticleResult } from './search/ArticleResult'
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

const topics = ['Space exploration', 'Formula 1', 'AI']
const sortLabels: Record<SortOrder, string> = {
  relevancy: 'Relevance',
  publishedAt: 'Newest first',
  popularity: 'Popularity',
}

function Masthead() {
  const today = new Date()
  const timestamp = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-')

  return (
    <header className="masthead">
      <h1>Dispatch</h1>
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
    term,
    submit,
    sort,
    setSort,
    range,
    setRange,
    queryKey,
    results,
  } = useNewsSearch()
  const inputRef = useRef<HTMLInputElement>(null)
  const dateSelect = useRef<HTMLSelectElement>(null)
  const count = results.data?.totalResults

  return (
    <div className="dispatch">
      <Masthead />
      <main className={term ? undefined : 'first-visit'}>
        {!term && (
          <div className="search-intro">
            <img src={newsGlobe} width="205" height="123" alt="" />
            <h2>What’s in the news?</h2>
          </div>
        )}
        <form
          className="search-form"
          role="search"
          onSubmit={(event) => {
            event.preventDefault()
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
        {!term && (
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
        )}
        <section aria-label={term ? 'Search results' : undefined}>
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
          {results.data?.articles.map((article) => (
            <ArticleResult key={article.url} article={article} />
          ))}
          <Pagination key={JSON.stringify(queryKey)} results={results} />
        </section>
      </main>
    </div>
  )
}
