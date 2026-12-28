import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'

afterEach(() => vi.unstubAllGlobals())

function mountApp() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <App />
    </QueryClientProvider>,
  )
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
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response('Relevant story'))
    .mockResolvedValueOnce(response('Newest story'))
    .mockResolvedValueOnce(response('Popular story'))
  vi.stubGlobal('fetch', fetch)
  mountApp()
  fireEvent.click(screen.getByRole('button', { name: 'Space exploration' }))
  const article = await screen.findByRole('article', { name: 'Relevant story' })
  expect(within(article).queryByRole('presentation')).toBeNull()
  expect(screen.getByRole('heading', { name: '1 article' })).toBeInTheDocument()
  const field = screen.getByRole('searchbox', { name: 'Search news' })
  expect(field).toHaveValue('Space exploration')
  fireEvent.change(field, { target: { value: 'unsubmitted draft' } })
  const sort = screen.getByRole('combobox', { name: 'Sort by' })
  for (const [value, title] of [
    ['publishedAt', 'Newest story'],
    ['popularity', 'Popular story'],
  ]) {
    fireEvent.change(sort, { target: { value } })
    expect(await screen.findByRole('link', { name: title })).toBeInTheDocument()
  }
  expect(fetch.mock.calls.map((call) => call[0])).toEqual([
    '/api/news?q=Space+exploration&sortBy=relevancy',
    '/api/news?q=Space+exploration&sortBy=publishedAt',
    '/api/news?q=Space+exploration&sortBy=popularity',
  ])
  expect(screen.queryByRole('link', { name: 'Relevant story' })).toBeNull()
  expect(field).toHaveValue('unsubmitted draft')
})
