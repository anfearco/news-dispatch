import { useRef } from 'react'
import { ChevronDown, ListFilter, Search, X } from 'lucide-react'
import { ArticleResult } from './search/ArticleResult'
import { maxQueryLength, sortOrders, type SortOrder } from './search/parameters'
import { useNewsSearch } from './search/useNewsSearch'

const topics = [
  'Space exploration',
  'Climate change',
  'Artificial intelligence',
]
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
  const count = results.data?.totalResults

  return (
    <div className="dispatch">
      <Masthead />
      <main>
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
        {!term ? (
          <section className="search-intro" aria-labelledby="intro-title">
            <h2 id="intro-title">Search the news</h2>
            <p>Enter a keyword or try a topic to find articles.</p>
            <div className="topic-list">
              {topics.map((topic) => (
                <button
                  className="topic"
                  type="button"
                  key={topic}
                  onClick={() => submit(topic)}
                >
                  {topic}
                </button>
              ))}
            </div>
          </section>
        ) : (
          <section aria-labelledby="result-count">
            <div className="results-header">
              <h2 id="result-count">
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
            {results.data?.articles.map((article, index) => (
              <ArticleResult
                key={`${article.url}-${index}`}
                article={article}
              />
            ))}
          </section>
        )}
      </main>
    </div>
  )
}
