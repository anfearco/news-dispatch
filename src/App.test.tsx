import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import newsGlobe from './assets/news-globe.svg'

afterEach(() => vi.unstubAllGlobals())

function mountApp() {
  const client = new QueryClient()
  render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  )
  return client
}

function response(title: string, urlToImage?: string) {
  return Response.json({
    status: 'ok',
    totalResults: 1,
    articles: [
      {
        title,
        description: 'News from the field.',
        url: 'https://example.org/article',
        urlToImage,
        source: { name: 'Dispatch Wire' },
      },
    ],
  })
}

it('submits from the search form and keeps the article when clearing the draft', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      response('Field report', 'https://example.org/field.jpg'),
    )
  vi.stubGlobal('fetch', fetch)
  mountApp()
  const field = screen.getByRole('searchbox', { name: 'Search news' })
  fireEvent.change(field, { target: { value: '  field notes  ' } })
  expect(fetch).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  const article = await screen.findByRole('article', { name: 'Field report' })
  expect(
    within(article).getByRole('link', { name: 'Field report' }),
  ).toHaveAttribute('href', 'https://example.org/article')
  expect(within(article).getByText('News from the field.')).toBeInTheDocument()
  const image = within(article).getByRole('presentation')
  expect(image).toHaveAttribute('src', 'https://example.org/field.jpg')
  fireEvent.error(image)
  expect(within(article).getByRole('presentation')).toHaveAttribute(
    'src',
    newsGlobe,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
  expect(field).toHaveValue('')
  expect(field).toHaveFocus()
  expect(article).toBeInTheDocument()
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('submits an example topic and displays each server-sorted result set', async () => {
  let finishNewest!: (response: Response) => void
  const pendingNewest = new Promise<Response>((resolve) => {
    finishNewest = resolve
  })
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response('Relevant story'))
    .mockReturnValueOnce(pendingNewest)
    .mockResolvedValueOnce(response('Popular story'))
  vi.stubGlobal('fetch', fetch)
  mountApp()
  expect(
    screen.getByRole('heading', { name: 'What’s in the news?' }),
  ).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Space exploration' }))
  const article = await screen.findByRole('article', { name: 'Relevant story' })
  expect(within(article).getByRole('presentation')).toHaveAttribute(
    'src',
    newsGlobe,
  )
  expect(screen.getByRole('heading', { name: '1 article' })).toBeInTheDocument()
  const field = screen.getByRole('searchbox', { name: 'Search news' })
  expect(field).toHaveValue('Space exploration')
  fireEvent.change(field, { target: { value: 'unsubmitted draft' } })
  const sort = screen.getByRole('combobox', { name: 'Sort by' })
  sort.focus()
  fireEvent.change(sort, { target: { value: 'publishedAt' } })
  expect(sort).toHaveFocus()
  finishNewest(response('Newest story'))
  expect(
    await screen.findByRole('link', { name: 'Newest story' }),
  ).toBeInTheDocument()
  expect(sort).toHaveFocus()
  fireEvent.change(sort, { target: { value: 'popularity' } })
  expect(
    await screen.findByRole('link', { name: 'Popular story' }),
  ).toBeInTheDocument()
  expect(fetch.mock.calls.map((call) => call[0])).toEqual([
    '/api/news?q=Space+exploration&sortBy=relevancy&page=1',
    '/api/news?q=Space+exploration&sortBy=publishedAt&page=1',
    '/api/news?q=Space+exploration&sortBy=popularity&page=1',
  ])
  expect(screen.queryByRole('link', { name: 'Relevant story' })).toBeNull()
  expect(field).toHaveValue('unsubmitted draft')
})

it('announces a slow search, then lets the reader select and edit their current draft', async () => {
  let finish!: (value: Response) => void
  const pending = new Promise<Response>((resolve) => {
    finish = resolve
  })
  vi.stubGlobal('fetch', vi.fn().mockReturnValue(pending))
  mountApp()
  const status = screen.getByRole('status')
  expect(status).toBeEmptyDOMElement()
  fireEvent.click(screen.getByRole('button', { name: 'Space exploration' }))
  expect(status).toHaveTextContent('Searching for “Space exploration”')
  expect(screen.queryByRole('article')).toBeNull()
  const field = screen.getByRole<HTMLInputElement>('searchbox', {
    name: 'Search news',
  })
  fireEvent.change(field, { target: { value: 'coastal flooding' } })
  expect(status).toHaveTextContent('Searching for “Space exploration”')
  finish(Response.json({ status: 'ok', totalResults: 0, articles: [] }))
  const edit = await screen.findByRole('button', { name: 'Edit search' })
  expect(
    screen.getByRole('heading', { name: 'No articles found' }),
  ).toBeInTheDocument()
  expect(status).toHaveTextContent('0 articles for “Space exploration”')
  expect(status).toHaveTextContent(
    'Check the spelling or try a broader topic, like',
  )
  fireEvent.click(edit)
  expect(field).toHaveFocus()
  expect(field).toHaveValue('coastal flooding')
  expect(field.selectionStart).toBe(0)
  expect(field.selectionEnd).toBe(field.value.length)
})

it('retains cached articles through a slow refresh, failure and explicit retry', async () => {
  let failRefresh!: (error: Error) => void
  const refresh = new Promise<Response>((_resolve, reject) => {
    failRefresh = reject
  })
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response('First report'))
    .mockReturnValueOnce(refresh)
    .mockResolvedValueOnce(response('Updated report'))
  vi.stubGlobal('fetch', fetch)
  const client = mountApp()
  fireEvent.click(screen.getByRole('button', { name: 'Space exploration' }))
  const first = await screen.findByRole('link', { name: 'First report' })
  const status = screen.getByRole('status')
  expect(status).toHaveTextContent('1 article for “Space exploration”')
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  expect(fetch).toHaveBeenCalledTimes(1)
  await act(async () => {
    await client.invalidateQueries({ queryKey: ['news'], refetchType: 'none' })
  })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() =>
    expect(status).toHaveTextContent(
      'Updating results for “Space exploration”',
    ),
  )
  expect(first).toBeInTheDocument()
  failRefresh(new TypeError('Failed to fetch'))
  const retry = await screen.findByRole('button', { name: 'Try again' })
  expect(status).toHaveTextContent(
    'Check your internet connection and try your search again.',
  )
  expect(first).toBeInTheDocument()
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value: 'new draft' },
  })
  fireEvent.click(retry)
  expect(
    await screen.findByRole('link', { name: 'Updated report' }),
  ).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'First report' })).toBeNull()
  expect(status).toHaveTextContent('1 article for “Space exploration”')
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(
    Array(3).fill('/api/news?q=Space+exploration&sortBy=relevancy&page=1'),
  )
})

it('displays the rate-limit reason for a failed first search', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
  vi.stubGlobal('fetch', fetch)
  mountApp()
  fireEvent.click(screen.getByRole('button', { name: 'Space exploration' }))
  expect(
    await screen.findByRole('button', { name: 'Try again' }),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('heading', { name: 'Couldn’t load articles' }),
  ).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('“Space exploration”')
  expect(screen.getByRole('status')).toHaveTextContent(
    'The news request limit has been reached.',
  )
  expect(fetch).toHaveBeenCalledTimes(1)
})

function newsPage(start: number, size: number, total: number) {
  return Response.json({
    status: 'ok',
    totalResults: total,
    articles: Array.from({ length: size }, (_, i) => ({
      url: 'https://example.org/' + (start + i),
      title: 'Story ' + (start + i),
    })),
  })
}

async function startPagination(fetch: ReturnType<typeof vi.fn>) {
  vi.stubGlobal('fetch', fetch)
  mountApp()
  fireEvent.click(screen.getByRole('button', { name: 'Space exploration' }))
  return screen.findByRole('button', { name: 'Load more' })
}

it('appends 20, 20 and 5 articles in order and blocks repeated clicks while loading', async () => {
  let finish!: (response: Response) => void
  const second = new Promise<Response>((resolve) => {
    finish = resolve
  })
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(newsPage(1, 20, 45))
    .mockReturnValueOnce(second)
    .mockResolvedValueOnce(newsPage(41, 5, 45))
  const more = await startPagination(fetch)
  expect(screen.getAllByRole('article')).toHaveLength(20)
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value: 'draft' },
  })
  more.focus()
  fireEvent.click(more)
  await screen.findByRole('button', { name: 'Loading…' })
  expect(more).toHaveAttribute('aria-disabled', 'true')
  fireEvent.click(more)
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(screen.getAllByRole('article')).toHaveLength(20)
  finish(newsPage(21, 20, 45))
  await screen.findByText('Showing 40 of 45 articles')
  expect(screen.getByRole('link', { name: 'Story 21' })).toHaveFocus()
  expect(screen.getByRole('status')).toHaveTextContent('20 more articles added')
  fireEvent.click(more)
  await screen.findByText('End of results')
  expect(
    screen.getAllByRole('article').map((a) => a.getAttribute('aria-label')),
  ).toEqual(Array.from({ length: 45 }, (_, i) => 'Story ' + (i + 1)))
  expect(screen.getByRole('status')).toHaveTextContent('5 more articles added')
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull()
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(
    [1, 2, 3].map(
      (n) => '/api/news?q=Space+exploration&sortBy=relevancy&page=' + n,
    ),
  )
})

it('keeps the first page and retries just the failed page, stopping at an exact multiple', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(newsPage(1, 20, 40))
    .mockResolvedValueOnce(new Response(null, { status: 502 }))
    .mockResolvedValueOnce(newsPage(21, 20, 40))
  fireEvent.click(await startPagination(fetch))
  const retry = await screen.findByRole('button', { name: 'Try again' })
  expect(screen.getAllByRole('article')).toHaveLength(20)
  expect(screen.getByText(/Couldn’t load more articles/)).toBeVisible()
  fireEvent.click(retry)
  await screen.findByText('End of results')
  expect(screen.getAllByRole('article')).toHaveLength(40)
  expect(
    fetch.mock.calls.map(([url]) =>
      new URL(url, 'http://localhost').searchParams.get('page'),
    ),
  ).toEqual(['1', '2', '2'])
})

it('keeps results but removes pagination when the provider limits access', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(newsPage(1, 20, 4500))
    .mockResolvedValueOnce(new Response(null, { status: 416 }))
  fireEvent.click(await startPagination(fetch))
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent(/NewsAPI limits/),
  )
  expect(screen.getAllByRole('article')).toHaveLength(20)
  expect(
    screen.queryByRole('button', { name: /Load more|Try again/ }),
  ).toBeNull()
})

it('uses raw page lengths for pagination, skips duplicates and stops on an empty page', async () => {
  const first = await newsPage(1, 20, 100).json()
  first.articles[1] = null
  first.articles[2] = first.articles[0]
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json(first))
    .mockResolvedValueOnce(newsPage(20, 20, 100))
    .mockResolvedValueOnce(newsPage(40, 0, 100))
  const more = await startPagination(fetch)
  expect(screen.getAllByRole('article')).toHaveLength(18)
  fireEvent.click(more)
  await screen.findByText('Showing 37 of 100 articles')
  expect(screen.getByRole('status')).toHaveTextContent('19 more articles added')
  fireEvent.click(more)
  await screen.findByText('End of results')
  expect(screen.getAllByRole('article')).toHaveLength(37)
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull()
})

it.each(['term', 'sort'])(
  'resets to page one and cancels pending pages on a %s change',
  async (change) => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(newsPage(1, 20, 80))
      .mockResolvedValueOnce(newsPage(21, 20, 80))
      .mockImplementationOnce(
        (_path, { signal }) =>
          new Promise((_resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason))
          }),
      )
      .mockResolvedValueOnce(newsPage(101, 1, 1))
    const more = await startPagination(fetch)
    fireEvent.click(more)
    await screen.findByText('Showing 40 of 80 articles')
    fireEvent.click(more)
    await screen.findByRole('button', { name: 'Loading…' })
    const sort = screen.getByRole('combobox', { name: 'Sort by' })
    const search = (value: string) => {
      fireEvent.change(screen.getByRole('searchbox'), { target: { value } })
      fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    }
    if (change === 'sort')
      fireEvent.change(sort, { target: { value: 'popularity' } })
    else search('sports')
    await screen.findByRole('article', { name: 'Story 101' })
    expect(fetch.mock.calls[2][1].signal.aborted).toBe(true)
    expect(fetch.mock.calls[3][0]).toMatch(/page=1$/)
    expect(screen.getAllByRole('article')).toHaveLength(1)
    if (change === 'sort')
      fireEvent.change(sort, { target: { value: 'relevancy' } })
    else search('Space exploration')
    await screen.findByText('Showing 20 of 80 articles')
    expect(screen.getAllByRole('article')).toHaveLength(20)
    expect(fetch).toHaveBeenCalledTimes(4)
  },
)

it('stops on a short last page even if the reported total is higher', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(newsPage(1, 20, 90))
    .mockResolvedValueOnce(newsPage(21, 2, 90))
  fireEvent.click(await startPagination(fetch))
  await screen.findByText('End of results')
  expect(screen.getAllByRole('article')).toHaveLength(22)
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull()
})

it('clears an empty filtered search without losing the draft, sort, focus or cached results', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response('Space report'))
    .mockResolvedValueOnce(response('Popular space report'))
    .mockResolvedValueOnce(newsPage(0, 0, 0))
  vi.stubGlobal('fetch', fetch)
  mountApp()
  const input = screen.getByRole('searchbox')
  fireEvent.change(input, { target: { value: 'space' } })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  await screen.findByRole('article', { name: 'Space report' })
  const sort = screen.getByRole('combobox', { name: 'Sort by' })
  fireEvent.change(sort, { target: { value: 'popularity' } })
  await screen.findByRole('article', { name: 'Popular space report' })
  fireEvent.change(input, { target: { value: 'weather' } })
  const date = screen.getByRole('combobox', { name: 'Publication date' })
  fireEvent.change(date, { target: { value: '7d' } })
  const clear = await screen.findByRole('button', { name: 'Clear date filter' })
  expect(screen.getByRole('status')).toHaveTextContent('0 articles for “space”')
  expect(screen.getByRole('status')).toHaveTextContent('Past 7 days')
  expect(sort).toHaveValue('popularity')
  clear.focus()
  fireEvent.click(clear)
  await screen.findByRole('article', { name: 'Popular space report' })
  expect(input).toHaveValue('weather')
  expect(date).toHaveValue('any')
  expect(date).toHaveFocus()
  expect(fetch).toHaveBeenCalledTimes(3)
  const params = new URL(fetch.mock.calls[2][0], 'http://localhost')
    .searchParams
  expect(params.get('q')).toBe('space')
  expect(params.get('sortBy')).toBe('popularity')
  expect(params.get('range')).toBe('7d')
})
