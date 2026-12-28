import type { PropsWithChildren } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useNewsSearch } from './useNewsSearch'

afterEach(() => vi.unstubAllGlobals())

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
