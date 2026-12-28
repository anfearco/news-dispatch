import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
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

function articleTab(name: 'Search results' | 'Favorite articles' | 'History') {
  return screen.getByRole('tab', { name })
}

function favoriteButton(title: string) {
  return screen.getByRole('button', { name: `Favorite article: ${title}` })
}

function selectCoffeeTopic() {
  fireEvent.click(screen.getByRole('button', { name: 'Colombian coffee' }))
}

it('returns home from History, resets search settings and keeps favorites and visits', async () => {
  const fetch = vi.fn().mockImplementation(() => newsPage(1, 1, 1))
  vi.stubGlobal('fetch', fetch)
  mountApp()
  const home = screen.getByRole('link', { name: 'News Dispatch home' })
  expect(home).toHaveTextContent(/^News Dispatch$/)
  expect(home).toHaveAttribute('href', '/')
  selectCoffeeTopic()
  await screen.findByRole('article')
  fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
    target: { value: 'publishedAt' },
  })
  await screen.findByRole('article')
  fireEvent.change(screen.getByRole('combobox', { name: 'Publication date' }), {
    target: { value: '3d' },
  })
  await screen.findByRole('article')
  fireEvent.click(favoriteButton('Story 1'))
  fireEvent.click(screen.getByRole('link', { name: 'Story 1' }))
  fireEvent.click(screen.getByRole('link', { name: 'Open article' }))
  fireEvent.click(articleTab('History'))
  const field = screen.getByRole('searchbox')
  fireEvent.change(field, { target: { value: 'draft' } })

  fireEvent.click(home)
  expect(articleTab('Search results')).toHaveAttribute('aria-selected', 'true')
  expect(field).toHaveValue('')
  expect(field).toHaveFocus()
  expect(
    screen.getByRole('heading', { name: 'What’s in the news?' }),
  ).toBeVisible()
  expect(screen.queryByRole('combobox')).toBeNull()
  expect(screen.queryByRole('article')).toBeNull()
  expect(fetch).toHaveBeenCalledTimes(3)
  fireEvent.click(articleTab('History'))
  expect(screen.getByRole('link', { name: 'Story 1' })).toBeVisible()
  fireEvent.click(articleTab('Favorite articles'))
  expect(favoriteButton('Story 1')).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(home)
  selectCoffeeTopic()
  await screen.findByRole('article')
  expect(screen.getByRole('combobox', { name: 'Sort by' })).toHaveValue(
    'relevancy',
  )
  expect(
    screen.getByRole('combobox', { name: 'Publication date' }),
  ).toHaveValue('any')
  expect(fetch).toHaveBeenCalledTimes(3)
})

it('stops a pending search when the reader returns home', () => {
  const fetch = vi.fn().mockImplementation(() => new Promise(() => {}))
  vi.stubGlobal('fetch', fetch)
  mountApp()
  selectCoffeeTopic()
  const signal = fetch.mock.calls[0][1].signal
  expect(signal.aborted).toBe(false)
  fireEvent.click(screen.getByRole('link', { name: 'News Dispatch home' }))
  expect(signal.aborted).toBe(true)
  expect(screen.getByRole('button', { name: 'Colombian coffee' })).toBeVisible()
  expect(screen.getByRole('status')).toBeEmptyDOMElement()
})

it('navigates to favorite articles without a search and switches back on submission', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(response('New story'))
  vi.stubGlobal('fetch', fetch)
  mountApp()
  const results = articleTab('Search results')
  const favorites = articleTab('Favorite articles')
  expect(results).toHaveAttribute('aria-selected', 'true')
  expect(favorites).toHaveAttribute('tabindex', '-1')
  results.focus()
  fireEvent.keyDown(results, { key: 'ArrowRight' })
  expect(favorites).toHaveFocus()
  expect(favorites).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Favorite articles')
  expect(
    screen.getByRole('heading', { name: 'No favorite articles yet' }),
  ).toBeVisible()
  fireEvent.keyDown(favorites, { key: 'ArrowLeft' })
  expect(results).toHaveFocus()
  fireEvent.keyDown(results, { key: 'End' })
  expect(favorites).toHaveFocus()
  fireEvent.keyDown(favorites, { key: 'Home' })
  expect(results).toHaveFocus()
  fireEvent.click(favorites)
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  expect(favorites).toHaveAttribute('aria-selected', 'true')
  expect(fetch).not.toHaveBeenCalled()
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value: 'science' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  await screen.findByRole('article', { name: 'New story' })
  expect(results).toHaveAttribute('aria-selected', 'true')
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('keeps the draft, filters and all loaded pages while starring individual stories', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(newsPage(1, 1, 1))
    .mockResolvedValueOnce(newsPage(2, 1, 1))
    .mockResolvedValueOnce(newsPage(3, 20, 21))
    .mockResolvedValueOnce(newsPage(23, 1, 21))
  vi.stubGlobal('fetch', fetch)
  mountApp()
  selectCoffeeTopic()
  await screen.findByRole('article', { name: 'Story 1' })
  fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
    target: { value: 'popularity' },
  })
  await screen.findByRole('article', { name: 'Story 2' })
  fireEvent.change(screen.getByRole('combobox', { name: 'Publication date' }), {
    target: { value: '7d' },
  })
  fireEvent.click(await screen.findByRole('button', { name: 'Load more' }))
  await screen.findByRole('article', { name: 'Story 23' })
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value: 'next draft' },
  })
  fireEvent.click(favoriteButton('Story 3'))
  fireEvent.click(favoriteButton('Story 23'))
  expect(favoriteButton('Story 4')).toHaveAttribute('aria-pressed', 'false')
  expect(screen.queryByRole('dialog')).toBeNull()
  const favorites = articleTab('Favorite articles')
  expect(favorites).toHaveAccessibleDescription('2 favorite articles')
  fireEvent.click(favorites)
  expect(screen.queryByRole('combobox')).toBeNull()
  const panel = within(screen.getByRole('tabpanel'))
  expect(panel.getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Story 23',
    'Story 3',
  ])
  favoriteButton('Story 23').focus()
  fireEvent.click(favoriteButton('Story 23'))
  expect(favoriteButton('Story 3')).toHaveFocus()
  expect(favorites).toHaveAccessibleDescription('1 favorite article')
  fireEvent.click(articleTab('Search results'))
  expect(screen.getAllByRole('article')).toHaveLength(21)
  expect(screen.getByRole('searchbox')).toHaveValue('next draft')
  expect(screen.getByRole('combobox', { name: 'Sort by' })).toHaveValue(
    'popularity',
  )
  expect(
    screen.getByRole('combobox', { name: 'Publication date' }),
  ).toHaveValue('7d')
  expect(favoriteButton('Story 3')).toHaveAttribute('aria-pressed', 'true')
  expect(favoriteButton('Story 23')).toHaveAttribute('aria-pressed', 'false')
  expect(fetch).toHaveBeenCalledTimes(4)
})

it('restores a favorite story on reload and persists removal without another request', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      response('Space report', 'https://example.org/space.jpg'),
    )
  vi.stubGlobal('fetch', fetch)
  mountApp()
  selectCoffeeTopic()
  await screen.findByRole('article', { name: 'Space report' })
  fireEvent.click(favoriteButton('Space report'))
  cleanup()
  mountApp()
  fireEvent.click(articleTab('Favorite articles'))
  expect(screen.getByRole('link', { name: 'Space report' })).toHaveAttribute(
    'href',
    'https://example.org/article',
  )
  expect(screen.getByRole('presentation')).toHaveAttribute(
    'src',
    'https://example.org/space.jpg',
  )
  expect(screen.getByText('News from the field.')).toBeVisible()
  fireEvent.click(favoriteButton('Space report'))
  expect(screen.getByRole('tabpanel')).toHaveFocus()
  cleanup()
  mountApp()
  fireEvent.click(articleTab('Favorite articles'))
  expect(
    screen.getByRole('heading', { name: 'No favorite articles yet' }),
  ).toBeVisible()
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('keeps favorites usable and warns when browser storage is blocked', async () => {
  const denied = () => {
    throw new Error('Storage denied')
  }
  vi.stubGlobal('localStorage', { getItem: denied, setItem: denied })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response('Local story')))
  mountApp()
  selectCoffeeTopic()
  await screen.findByRole('article', { name: 'Local story' })
  fireEvent.click(favoriteButton('Local story'))
  expect(screen.getByRole('alert')).toHaveTextContent('until you reload')
  fireEvent.click(articleTab('Favorite articles'))
  expect(favoriteButton('Local story')).toHaveAttribute('aria-pressed', 'true')
})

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
  selectCoffeeTopic()
  const article = await screen.findByRole('article', { name: 'Relevant story' })
  expect(within(article).getByRole('presentation')).toHaveAttribute(
    'src',
    newsGlobe,
  )
  expect(screen.getByRole('heading', { name: '1 article' })).toBeInTheDocument()
  const field = screen.getByRole('searchbox', { name: 'Search news' })
  expect(field).toHaveValue('Colombian coffee')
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
    '/api/news?q=Colombian+coffee&sortBy=relevancy&page=1',
    '/api/news?q=Colombian+coffee&sortBy=publishedAt&page=1',
    '/api/news?q=Colombian+coffee&sortBy=popularity&page=1',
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
  selectCoffeeTopic()
  expect(status).toHaveTextContent('Searching for “Colombian coffee”')
  expect(screen.queryByRole('article')).toBeNull()
  const field = screen.getByRole<HTMLInputElement>('searchbox', {
    name: 'Search news',
  })
  fireEvent.change(field, { target: { value: 'coastal flooding' } })
  expect(status).toHaveTextContent('Searching for “Colombian coffee”')
  finish(Response.json({ status: 'ok', totalResults: 0, articles: [] }))
  const edit = await screen.findByRole('button', { name: 'Edit search' })
  expect(
    screen.getByRole('heading', { name: 'No articles found' }),
  ).toBeInTheDocument()
  expect(status).toHaveTextContent('0 articles for “Colombian coffee”')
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
  selectCoffeeTopic()
  const first = await screen.findByRole('link', { name: 'First report' })
  const status = screen.getByRole('status')
  expect(status).toHaveTextContent('1 article for “Colombian coffee”')
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  expect(fetch).toHaveBeenCalledTimes(1)
  await act(async () => {
    await client.invalidateQueries({ queryKey: ['news'], refetchType: 'none' })
  })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() =>
    expect(status).toHaveTextContent('Updating results for “Colombian coffee”'),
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
  expect(status).toHaveTextContent('1 article for “Colombian coffee”')
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(
    Array(3).fill('/api/news?q=Colombian+coffee&sortBy=relevancy&page=1'),
  )
})

it('displays the rate-limit reason for a failed first search', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
  vi.stubGlobal('fetch', fetch)
  mountApp()
  selectCoffeeTopic()
  expect(
    await screen.findByRole('button', { name: 'Try again' }),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('heading', { name: 'Couldn’t load articles' }),
  ).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('“Colombian coffee”')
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
  selectCoffeeTopic()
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
      (n) => '/api/news?q=Colombian+coffee&sortBy=relevancy&page=' + n,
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
    else search('Colombian coffee')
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
  expect(
    within(date)
      .getAllByRole('option')
      .map((option) => option.textContent),
  ).toEqual(['Any time', 'Past 3 days', 'Past 7 days'])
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

it('shows a single star per article and keeps stories from the same publisher independent', async () => {
  const oldSources = JSON.stringify(['example.org'])
  localStorage.setItem('dispatch.favouriteSources.v1', oldSources)
  const fetch = vi.fn().mockResolvedValueOnce(
    Response.json({
      status: 'ok',
      totalResults: 2,
      articles: ['Morning', 'Evening'].map((title) => ({
        title,
        url: 'https://example.org/' + title,
        source: { name: 'Dispatch Wire' },
      })),
    }),
  )
  vi.stubGlobal('fetch', fetch)
  mountApp()
  selectCoffeeTopic()
  const first = await screen.findByRole('article', { name: 'Morning' })
  expect(within(first).getByRole('button')).toBe(favoriteButton('Morning'))
  expect(within(first).getByText('Dispatch Wire')).toBeVisible()
  expect(favoriteButton('Morning')).toHaveAttribute('aria-pressed', 'false')
  fireEvent.click(favoriteButton('Morning'))
  expect(favoriteButton('Morning')).toHaveAttribute('aria-pressed', 'true')
  expect(favoriteButton('Evening')).toHaveAttribute('aria-pressed', 'false')
  fireEvent.click(articleTab('Favorite articles'))
  expect(screen.getAllByRole('article')).toHaveLength(1)
  expect(screen.getByRole('article')).toHaveAccessibleName('Morning')
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(localStorage.getItem('dispatch.favouriteSources.v1')).toBe(oldSources)
})

it('shows previously bookmarked articles as favorites without a search', () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  localStorage.setItem(
    'dispatch.savedArticles.v1',
    JSON.stringify([
      {
        title: 'Existing story',
        url: 'https://example.org/previous',
        source: 'Newsroom',
      },
    ]),
  )
  mountApp()
  fireEvent.click(articleTab('Favorite articles'))
  const star = favoriteButton('Existing story')
  expect(star).toHaveAttribute('aria-pressed', 'true')
  expect(star).toHaveAttribute('title', 'Remove from favorites')
  fireEvent.click(star)
  expect(
    screen.getByRole('heading', { name: 'No favorite articles yet' }),
  ).toBeVisible()
  expect(fetch).not.toHaveBeenCalled()
})

it('marks opened stories and their publishers across pages, sorting and searches', async () => {
  const variant = 'https://example.org/1?utm_source=wire#page'
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(newsPage(1, 20, 22))
    .mockResolvedValueOnce(
      Response.json({
        status: 'ok',
        totalResults: 22,
        articles: [
          { title: 'Sibling', url: 'https://www.EXAMPLE.org/21' },
          { title: 'Another publisher', url: 'https://daily.example.org/22' },
        ],
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        status: 'ok',
        totalResults: 2,
        articles: [
          { title: 'Same story', url: variant },
          {
            title: 'Different edition',
            url: 'https://example.org/1?edition=2',
          },
        ],
      }),
    )
    .mockResolvedValueOnce(newsPage(1, 1, 1))
  const more = await startPagination(fetch)
  fireEvent.click(favoriteButton('Story 1'))
  fireEvent.click(screen.getByRole('link', { name: 'Story 1' }))
  fireEvent.click(screen.getByRole('link', { name: 'Open article' }))
  fireEvent.click(favoriteButton('Story 1'))
  const row = (name: string) => within(screen.getByRole('article', { name }))
  expect(row('Story 1').getByText('Opened')).toBeVisible()
  expect(row('Story 1').queryByText('Source visited')).toBeNull()
  expect(row('Story 2').getByText('Source visited')).toBeVisible()
  expect(fetch).toHaveBeenCalledTimes(1)
  fireEvent.click(more)
  await screen.findByRole('article', { name: 'Sibling' })
  expect(row('Sibling').getByText('Source visited')).toBeVisible()
  expect(
    row('Another publisher').queryByText(/Opened|Source visited/),
  ).toBeNull()
  fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
    target: { value: 'popularity' },
  })
  expect(
    await screen.findByRole('link', { name: 'Same story' }),
  ).toHaveAttribute('href', variant)
  expect(row('Same story').getByText('Opened')).toBeVisible()
  expect(row('Different edition').getByText('Source visited')).toBeVisible()
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value: 'travel' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  await screen.findByRole('article', { name: 'Story 1' })
  expect(row('Story 1').getByText('Opened')).toBeVisible()
  expect(fetch).toHaveBeenCalledTimes(4)
})

it('shares visits between tabs and clears only history after confirmation, even on reload', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(newsPage(1, 2, 2))
  vi.stubGlobal('fetch', fetch)
  mountApp()
  selectCoffeeTopic()
  await screen.findByRole('article', { name: 'Story 1' })
  fireEvent.click(favoriteButton('Story 1'))
  fireEvent.click(favoriteButton('Story 2'))
  fireEvent.click(articleTab('Favorite articles'))
  const clear = () => screen.getByRole('button', { name: 'Clear history' })
  fireEvent.click(screen.getByRole('link', { name: 'Story 1' }))
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('tab', { name: 'History' })).toBeNull()
  expect(screen.queryByText('Clear history')).toBeNull()
  fireEvent.click(screen.getByRole('link', { name: 'Story 1' }))
  fireEvent.click(screen.getByRole('link', { name: 'Open article' }))
  expect(articleTab('History')).toHaveAttribute('aria-selected', 'false')
  expect(screen.queryByText('Clear history')).toBeNull()
  fireEvent.click(articleTab('Search results'))
  expect(screen.queryByText('Clear history')).toBeNull()
  expect(screen.getByText('Opened')).toBeVisible()
  expect(screen.getByText('Source visited')).toBeVisible()
  cleanup()
  mountApp()
  expect(screen.queryByText('Clear history')).toBeNull()
  fireEvent.click(articleTab('History'))
  expect(screen.getByRole('tabpanel')).toHaveAccessibleName('History')
  expect(screen.getByRole('article')).toHaveAccessibleName('Story 1')
  fireEvent.click(clear())
  const cancel = screen.getByRole('button', { name: 'Cancel' })
  expect(cancel).toHaveFocus()
  fireEvent.click(cancel)
  expect(clear()).toHaveFocus()
  fireEvent.click(articleTab('Favorite articles'))
  expect(screen.getByText('Opened')).toBeVisible()
  expect(screen.getByText('Source visited')).toBeVisible()
  fireEvent.click(articleTab('History'))
  fireEvent.click(clear())
  const prompt = screen.getByRole('dialog', { name: 'Clear visit history?' })
  expect(prompt).toHaveAccessibleDescription(
    /News Dispatch.*favorite articles will be kept/,
  )
  fireEvent.click(within(prompt).getByRole('button', { name: 'Clear history' }))
  expect(articleTab('Search results')).toHaveFocus()
  expect(articleTab('Search results')).toHaveAttribute('aria-selected', 'true')
  expect(screen.queryByRole('tab', { name: 'History' })).toBeNull()
  fireEvent.click(articleTab('Favorite articles'))
  expect(screen.queryByText(/Opened|Source visited|Clear history/)).toBeNull()
  expect(screen.getAllByRole('article')).toHaveLength(2)
  cleanup()
  mountApp()
  expect(screen.queryByRole('tab', { name: 'History' })).toBeNull()
  fireEvent.click(articleTab('Favorite articles'))
  expect(screen.queryByText(/Opened|Source visited|Clear history/)).toBeNull()
  expect(favoriteButton('Story 1')).toHaveAttribute('aria-pressed', 'true')
  expect(favoriteButton('Story 2')).toHaveAttribute('aria-pressed', 'true')
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('keeps visit labels usable in memory when storage is blocked', async () => {
  const denied = () => {
    throw new Error('Storage denied')
  }
  vi.stubGlobal('localStorage', {
    getItem: denied,
    setItem: denied,
    removeItem: denied,
  })
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(newsPage(1, 2, 2)))
  mountApp()
  selectCoffeeTopic()
  fireEvent.click(await screen.findByRole('link', { name: 'Story 1' }))
  fireEvent.click(screen.getByRole('link', { name: 'Open article' }))
  expect(screen.getByText('Opened')).toBeVisible()
  expect(screen.getByText('Source visited')).toBeVisible()
  expect(screen.getByRole('alert')).toHaveTextContent('until you reload')
  fireEvent.click(articleTab('History'))
  expect(screen.getByRole('link', { name: 'Story 1' })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Clear history' }))
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Clear history',
    }),
  )
  expect(screen.queryByText(/Opened|Source visited/)).toBeNull()
  expect(screen.getByRole('alert')).toHaveTextContent(
    'may return when you reload',
  )
})

it('shows only opened stories, restores the original links and moves repeat visits to the top', async () => {
  const destination =
    'https://journal.example/story?edition=1&utm_source=mail#photos'
  const fetch = vi.fn().mockResolvedValueOnce(
    Response.json({
      status: 'ok',
      totalResults: 3,
      articles: [
        {
          title: 'Lunar survey',
          source: { name: 'The Journal' },
          url: destination,
          description: 'This summary stays out of history.',
          urlToImage: 'https://journal.example/image.jpg',
        },
        { title: 'Another mission', url: 'https://journal.example/another' },
        { title: 'Never opened', url: 'https://journal.example/unseen' },
      ],
    }),
  )
  vi.stubGlobal('fetch', fetch)
  mountApp()
  const open = (name: string) => {
    fireEvent.click(screen.getByRole('link', { name }))
    fireEvent.click(screen.getByRole('link', { name: 'Open article' }))
  }
  const titles = () =>
    screen
      .getAllByRole('article')
      .map((article) => article.getAttribute('aria-label'))
  selectCoffeeTopic()
  await screen.findByRole('link', { name: 'Lunar survey' })
  expect(screen.queryByRole('tab', { name: 'History' })).toBeNull()
  open('Lunar survey')
  open('Another mission')
  fireEvent.click(articleTab('History'))
  expect(titles()).toEqual(['Another mission', 'Lunar survey'])
  expect(screen.getByRole('heading', { name: 'Recently opened' })).toBeVisible()
  expect(
    within(screen.getByRole('tabpanel')).getAllByRole('time'),
  ).toHaveLength(2)
  expect(screen.getByText('The Journal')).toBeVisible()
  expect(localStorage.getItem('dispatch.visitHistory.v1')).not.toMatch(
    /Colombian coffee|summary|image.jpg/,
  )
  open('Lunar survey')
  expect(titles()).toEqual(['Lunar survey', 'Another mission'])
  cleanup()
  mountApp()
  fireEvent.click(articleTab('History'))
  expect(titles()).toEqual(['Lunar survey', 'Another mission'])
  expect(screen.getByRole('link', { name: 'Lunar survey' })).toHaveAttribute(
    'href',
    destination,
  )
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('uses only available tabs for keyboard navigation and returns to results on a remote clear', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(newsPage(1, 1, 1)))
  mountApp()
  const results = articleTab('Search results')
  const favorites = articleTab('Favorite articles')
  fireEvent.keyDown(results, { key: 'ArrowLeft' })
  expect(favorites).toHaveFocus()
  fireEvent.keyDown(favorites, { key: 'Home' })
  selectCoffeeTopic()
  fireEvent.click(await screen.findByRole('link', { name: 'Story 1' }))
  fireEvent.click(screen.getByRole('link', { name: 'Open article' }))
  const history = articleTab('History')
  fireEvent.keyDown(results, { key: 'End' })
  expect(history).toHaveFocus()
  fireEvent.keyDown(history, { key: 'ArrowRight' })
  expect(results).toHaveFocus()
  fireEvent.keyDown(results, { key: 'ArrowLeft' })
  expect(history).toHaveFocus()
  fireEvent.keyDown(history, { key: 'ArrowLeft' })
  expect(favorites).toHaveFocus()
  fireEvent.keyDown(favorites, { key: 'ArrowRight' })
  expect(history).toHaveFocus()
  act(() => {
    localStorage.removeItem('dispatch.visitHistory.v1')
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'dispatch.visitHistory.v1' }),
    )
  })
  expect(screen.queryByRole('tab', { name: 'History' })).toBeNull()
  expect(results).toHaveFocus()
  expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Search results')
  expect(screen.getByRole('article', { name: 'Story 1' })).toBeVisible()
})

it('keeps earlier visits usable and ignores a mismatched stored destination', () => {
  const urls = ['https://wire.example/earlier', 'https://wire.example/safe']
  localStorage.setItem(
    'dispatch.visitHistory.v1',
    JSON.stringify([
      { articleKey: urls[0], sourceKey: 'wire.example', lastOpenedAt: 2000 },
      {
        articleKey: urls[1],
        sourceKey: 'wire.example',
        lastOpenedAt: 1000,
        url: 'https://unrelated.example/',
        title: 'Untrusted',
      },
    ]),
  )
  mountApp()
  fireEvent.click(articleTab('History'))
  for (const url of urls)
    expect(screen.getByRole('link', { name: url })).toHaveAttribute('href', url)
  expect(screen.queryByText('Untrusted')).toBeNull()
})
