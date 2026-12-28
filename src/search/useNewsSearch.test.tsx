import type { PropsWithChildren } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useNewsSearch } from './useNewsSearch'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function mountSearch() {
  const client = new QueryClient()
  return renderHook(useNewsSearch, {
    wrapper: ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
}

const story = {
  title: '  Council approves park  ',
  url: 'https://example.org/park',
  description: null,
  source: { name: 'Local News' },
}

function success() {
  return Response.json({
    status: 'ok',
    totalResults: 3,
    articles: [story, null, { ...story, url: 'javascript:void(0)' }],
  })
}

function pageOfStories(prefix: string, count: number, totalResults: number) {
  return Response.json({
    status: 'ok',
    totalResults,
    articles: Array.from({ length: count }, (_, index) => ({
      ...story,
      url: `https://example.org/${prefix}/${index}`,
    })),
  })
}

it('keeps the submitted term while editing, sorts on the server and reuses fresh results', async () => {
  const fetch = vi.fn().mockImplementation(async () => success())
  vi.stubGlobal('fetch', fetch)
  const { result } = mountSearch()
  act(() => result.current.setDraft('  parks & trails  '))
  expect(fetch).not.toHaveBeenCalled()
  act(() => result.current.submit())
  await waitFor(() => expect(result.current.results.isSuccess).toBe(true))
  expect(fetch.mock.calls[0][0]).toBe(
    '/api/news?q=parks+%26+trails&sortBy=relevancy&page=1',
  )
  expect(result.current.results.data).toEqual({
    added: null,
    totalResults: 3,
    articles: [
      {
        url: story.url,
        title: 'Council approves park',
        description: null,
        imageUrl: null,
        source: 'Local News',
        sourceKey: 'example.org',
        publishedAt: null,
      },
    ],
  })
  act(() => {
    result.current.setDraft('weather')
    result.current.setSort('publishedAt')
  })
  await waitFor(() => expect(result.current.results.isSuccess).toBe(true))
  expect(fetch.mock.calls[1][0]).toBe(
    '/api/news?q=parks+%26+trails&sortBy=publishedAt&page=1',
  )
  act(() => result.current.setSort('relevancy'))
  expect(result.current.results.data?.articles).toHaveLength(1)
  expect(fetch).toHaveBeenCalledTimes(2)
})

it('aborts a slow search when a new topic is submitted', async () => {
  let firstSignal: AbortSignal | undefined
  const fetch = vi
    .fn()
    .mockImplementationOnce((_path, { signal }: RequestInit) => {
      firstSignal = signal!
      return new Promise((_resolve, reject) =>
        signal!.addEventListener('abort', () => reject(signal!.reason)),
      )
    })
    .mockResolvedValueOnce(success())
  vi.stubGlobal('fetch', fetch)
  const { result } = mountSearch()
  act(() => result.current.submit('first'))
  expect(result.current.results.isFetching).toBe(true)
  act(() => result.current.submit('second'))
  await waitFor(() => expect(result.current.results.isSuccess).toBe(true))
  expect(firstSignal?.aborted).toBe(true)
  expect(result.current.term).toBe('second')
})

it('cancels a pending page when the range changes and ignores its late response', async () => {
  let finishPage!: (response: Response) => void
  const delayedPage = new Promise<Response>((resolve) => {
    finishPage = resolve
  })
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(pageOfStories('original', 20, 30))
    .mockReturnValueOnce(delayedPage)
    .mockResolvedValueOnce(pageOfStories('filtered', 1, 1))
  vi.stubGlobal('fetch', fetch)
  const { result } = mountSearch()
  act(() => result.current.submit('space'))
  await waitFor(() => expect(result.current.results.hasNextPage).toBe(true))
  let loadingPage!: Promise<unknown>
  act(() => {
    loadingPage = result.current.results.fetchNextPage()
  })
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
  const pageSignal = fetch.mock.calls[1][1]?.signal

  act(() => {
    result.current.setDraft('weather')
    result.current.setRange('24h')
  })
  await waitFor(() => expect(result.current.results.isSuccess).toBe(true))
  expect(pageSignal?.aborted).toBe(true)
  const filtered = new URL(String(fetch.mock.calls[2][0]), 'http://localhost')
  expect(filtered.searchParams.get('page')).toBe('1')
  expect(filtered.searchParams.get('range')).toBe('24h')
  expect(filtered.searchParams.get('q')).toBe('space')
  expect(result.current.draft).toBe('weather')

  await act(async () => {
    finishPage(pageOfStories('obsolete', 10, 30))
    await loadingPage
  })
  expect(result.current.results.data?.articles.map(({ url }) => url)).toEqual([
    'https://example.org/filtered/0',
  ])
  act(() => result.current.setRange('any'))
  expect(result.current.results.data?.articles).toHaveLength(20)
  expect(result.current.endTime).toBeUndefined()
  expect(fetch).toHaveBeenCalledTimes(3)
})

it('keeps the same UTC window for sort, pagination and retry until the next submission', async () => {
  const firstEnd = '2026-12-20T15:30:00.000Z'
  const later = '2026-12-20T15:31:00.000Z'
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(firstEnd))
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(success())
    .mockResolvedValueOnce(pageOfStories('recent', 20, 30))
    .mockResolvedValueOnce(pageOfStories('newest', 20, 30))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(pageOfStories('more', 10, 30))
    .mockResolvedValueOnce(success())
  vi.stubGlobal('fetch', fetch)

  const { result } = mountSearch()
  act(() => result.current.submit('space'))
  await waitFor(() => expect(result.current.results.isSuccess).toBe(true))
  act(() => result.current.setRange('7d'))
  await waitFor(() => expect(result.current.results.hasNextPage).toBe(true))
  vi.setSystemTime(new Date(later))
  act(() => result.current.setSort('publishedAt'))
  await waitFor(() => expect(result.current.results.hasNextPage).toBe(true))
  await act(async () => {
    await result.current.results.fetchNextPage()
  })
  await waitFor(() =>
    expect(result.current.results.isFetchNextPageError).toBe(true),
  )
  await act(async () => {
    await result.current.results.fetchNextPage()
  })
  await waitFor(() =>
    expect(result.current.results.data?.articles).toHaveLength(30),
  )
  act(() => result.current.submit())
  await waitFor(() => expect(result.current.results.data?.totalResults).toBe(3))

  const requests = fetch.mock.calls.map(([url]) =>
    Object.fromEntries(new URL(String(url), 'http://localhost').searchParams),
  )
  const window = { q: 'space', range: '7d', endTime: firstEnd }
  expect(requests).toEqual([
    { q: 'space', sortBy: 'relevancy', page: '1' },
    { ...window, sortBy: 'relevancy', page: '1' },
    { ...window, sortBy: 'publishedAt', page: '1' },
    { ...window, sortBy: 'publishedAt', page: '2' },
    { ...window, sortBy: 'publishedAt', page: '2' },
    { ...window, endTime: later, sortBy: 'publishedAt', page: '1' },
  ])
})

it.each([
  [401, /authenticate/],
  [429, /limit/],
] as const)(
  'reports HTTP %i and waits for an explicit retry',
  async (status, message) => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status }))
      .mockResolvedValueOnce(success())
    vi.stubGlobal('fetch', fetch)
    const { result } = mountSearch()
    act(() => result.current.submit('parks'))
    await waitFor(() =>
      expect(result.current.results.error?.message).toMatch(message),
    )
    expect(fetch).toHaveBeenCalledTimes(1)
    await act(async () => {
      await result.current.results.refetch()
    })
    await waitFor(() => expect(result.current.results.isSuccess).toBe(true))
  },
)
