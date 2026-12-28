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
  expect(within(article).queryByRole('presentation')).toBeNull()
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
  expect(within(article).queryByRole('presentation')).toBeNull()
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
    '/api/news?q=Space+exploration&sortBy=relevancy',
    '/api/news?q=Space+exploration&sortBy=publishedAt',
    '/api/news?q=Space+exploration&sortBy=popularity',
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
    Array(3).fill('/api/news?q=Space+exploration&sortBy=relevancy'),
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
