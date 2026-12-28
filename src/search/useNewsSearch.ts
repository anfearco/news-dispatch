import { useState } from 'react'
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { searchNews } from './news'
import { maxQueryLength, type SortOrder } from './parameters'

export function useNewsSearch() {
  const [draft, setDraft] = useState('')
  const [term, setTerm] = useState('')
  const [sort, setSort] = useState<SortOrder>('relevancy')
  const client = useQueryClient()
  const options = queryOptions({
    queryKey: ['news', term, sort],
    queryFn: ({ signal }) => searchNews(term, sort, signal),
    enabled: Boolean(term),
    staleTime: 5 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const results = useQuery(options)

  function submit(input = draft) {
    const trimmed = input.trim()
    if (!trimmed || trimmed.length > maxQueryLength) return
    setDraft(trimmed)
    setTerm(trimmed)
    if (trimmed === term) void client.prefetchQuery(options)
  }

  return { draft, setDraft, term, submit, sort, setSort, results }
}
