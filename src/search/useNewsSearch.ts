import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { searchNews } from './news'
import { maxQueryLength, type SortOrder } from './parameters'

export function useNewsSearch() {
  const [draft, setDraft] = useState('')
  const [term, setTerm] = useState('')
  const [sort, setSort] = useState<SortOrder>('relevancy')
  const results = useQuery({
    queryKey: ['news', term, sort],
    queryFn: ({ signal }) => searchNews(term, sort, signal),
    enabled: Boolean(term),
    staleTime: 5 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  function submit(input = draft) {
    const trimmed = input.trim()
    if (!trimmed || trimmed.length > maxQueryLength) return
    setDraft(trimmed)
    setTerm(trimmed)
    if (trimmed === term && results.isStale && !results.isFetching)
      void results.refetch()
  }

  return { draft, setDraft, term, submit, sort, setSort, results }
}
