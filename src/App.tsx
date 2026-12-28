import { useRef, useState } from 'react'
import { ChevronDown, ListFilter, Search, X } from 'lucide-react'
import newsGlobe from './assets/news-globe.svg'
import { ArticleResult } from './search/ArticleResult'
import { Pagination } from './search/Pagination'
import { SearchFeedback } from './search/SearchFeedback'
import { maxQueryLength, sortOrders, type SortOrder } from './search/parameters'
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
  const { draft, setDraft, term, submit, sort, setSort, results } =
    useNewsSearch()
  const inputRef = useRef<HTMLInputElement>(null)
  const [sortedTerm, setSortedTerm] = useState('')
  const hasArticles = Boolean(results.data?.articles.length)
  const count = hasArticles ? results.data?.totalResults : undefined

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
          {term && (hasArticles || sortedTerm === term) && (
            <div className="results-header">
              <h2>
                {count === undefined
                  ? 'Search results'
                  : `${count.toLocaleString('en-US')} ${count === 1 ? 'article' : 'articles'}`}
              </h2>
              <div className="sort-control">
                <label htmlFor="sort-order">Sort by</label>
                <div className="sort-field">
                  <ListFilter aria-hidden="true" size={18} />
                  <select
                    id="sort-order"
                    value={sort}
                    onChange={(event) => {
                      setSortedTerm(term)
                      setSort(event.target.value as SortOrder)
                    }}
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
          )}
          <SearchFeedback
            term={term}
            results={results}
            onEdit={() => {
              inputRef.current?.focus()
              inputRef.current?.select()
            }}
          />
          {results.data?.articles.map((article) => (
            <ArticleResult key={article.url} article={article} />
          ))}
          <Pagination key={JSON.stringify([term, sort])} results={results} />
        </section>
      </main>
    </div>
  )
}
