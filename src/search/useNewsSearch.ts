import { useState } from 'react'
import {
  hashKey,
  type InfiniteData,
  infiniteQueryOptions,
  useInfiniteQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { searchNews } from './news'
import {
  type DateRange,
  maxQueryLength,
  pageSize,
  type SortOrder,
} from './parameters'

type NewsPage = Awaited<ReturnType<typeof searchNews>>

type Search = {
  term: string
  sort: SortOrder
  range: DateRange
  endTime?: string
}

const initialSearch: Search = { term: '', sort: 'relevancy', range: 'any' }

function endTimeFor(range: DateRange) {
  return range === 'any' ? undefined : new Date().toISOString()
}

function combinePages({ pages }: InfiniteData<NewsPage>) {
  const seen = new Set<string>()
  let added = 0
  const articles = pages.flatMap((page) => {
    const unique = page.articles.filter(({ url }) => {
      if (seen.has(url)) return false
      seen.add(url)
      return true
    })
    added = unique.length
    return unique
  })
  return {
    articles,
    totalResults: pages[0].totalResults,
    added: pages.length > 1 ? added : null,
  }
}

export function useNewsSearch() {
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState(initialSearch)
  const { term, sort, range, endTime } = search
  const queryKey = ['news', search] as const
  const client = useQueryClient()
  const options = infiniteQueryOptions({
    queryKey,
    initialPageParam: 1,
    queryFn: ({ signal, pageParam }) =>
      searchNews(term, sort, pageParam, signal, range, endTime),
    getNextPageParam: (last, _pages, page) =>
      last.rawCount === pageSize && page * pageSize < last.totalResults
        ? page + 1
        : undefined,
    select: combinePages,
    enabled: Boolean(term),
    staleTime: 5 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const results = useInfiniteQuery(options)

  function startSearch(next: Search) {
    const key = ['news', next] as const
    if (hashKey(key) === hashKey(queryKey)) {
      void client.prefetchInfiniteQuery({ ...options, pages: 1 })
      return
    }
    // Reuse a cached first page without replaying every previous Load more.
    const cached = client.getQueryState<InfiniteData<NewsPage>>(key)
    if (cached?.data && cached.data.pages.length > 1) {
      client.setQueryData(
        key,
        {
          pages: cached.data.pages.slice(0, 1),
          pageParams: [1],
        },
        { updatedAt: cached.dataUpdatedAt },
      )
    }
    setSearch(next)
  }

  function submit(input = draft) {
    const trimmed = input.trim()
    if (!trimmed || trimmed.length > maxQueryLength) return
    setDraft(trimmed)
    startSearch({ ...search, term: trimmed, endTime: endTimeFor(range) })
  }

  return {
    draft,
    setDraft,
    resetSearch() {
      setDraft('')
      setSearch(initialSearch)
    },
    term,
    submit,
    sort,
    setSort: (value: SortOrder) => startSearch({ ...search, sort: value }),
    range,
    endTime,
    setRange: (value: DateRange) => {
      if (value !== range)
        startSearch({ ...search, range: value, endTime: endTimeFor(value) })
    },
    queryKey,
    results,
  }
}
