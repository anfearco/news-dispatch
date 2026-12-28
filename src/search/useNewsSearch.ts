import { useState } from 'react'
import {
  type InfiniteData,
  infiniteQueryOptions,
  useInfiniteQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { searchNews } from './news'
import { maxQueryLength, pageSize, type SortOrder } from './parameters'

type NewsPage = Awaited<ReturnType<typeof searchNews>>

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
  const [term, setTerm] = useState('')
  const [sort, setSort] = useState<SortOrder>('relevancy')
  const client = useQueryClient()
  const options = infiniteQueryOptions({
    queryKey: ['news', term, sort],
    initialPageParam: 1,
    queryFn: ({ signal, pageParam }) =>
      searchNews(term, sort, pageParam, signal),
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

  function startSearch(nextTerm: string, nextSort: SortOrder) {
    if (nextTerm === term && nextSort === sort) {
      void client.prefetchInfiniteQuery({ ...options, pages: 1 })
      return
    }
    // Reuse a cached first page without replaying every previous Load more.
    const key = ['news', nextTerm, nextSort]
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
    setTerm(nextTerm)
    setSort(nextSort)
  }

  function submit(input = draft) {
    const trimmed = input.trim()
    if (!trimmed || trimmed.length > maxQueryLength) return
    setDraft(trimmed)
    startSearch(trimmed, sort)
  }

  return {
    draft,
    setDraft,
    term,
    submit,
    sort,
    setSort: (value: SortOrder) => startSearch(term, value),
    results,
  }
}
