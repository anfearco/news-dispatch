// @vitest-environment node
import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { afterEach, expect, it, vi } from 'vitest'
import { newsSearch } from './news'

afterEach(() => vi.unstubAllGlobals())

// Exercise the Connect middleware directly, without binding a local port.
async function request(url: string, key = 'test-key', method = 'GET') {
  const req = new IncomingMessage(new Socket())
  req.url = url
  req.method = method
  const res = new ServerResponse(req)
  const end = vi.spyOn(res, 'end')
  await newsSearch(key)(req, res, () => {
    res.writeHead(404).end()
  })
  return { status: res.statusCode, body: end.mock.calls[0][0] }
}

it.each([
  ['', '1'],
  ['&page=3&language=es', '3'],
])(
  'requests only English articles in pages of 20 and ignores client overrides (%s)',
  async (query, page) => {
    const payload = { status: 'ok', totalResults: 0, articles: [] }
    const upstream = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json(payload))
    vi.stubGlobal('fetch', upstream)
    const response = await request(
      '/api/news?q=parks&sortBy=popularity&apiKey=ignored&domains=ignored&pageSize=99' +
        query,
    )
    expect(response.status).toBe(200)
    expect(response.body).toBe(JSON.stringify(payload))
    expect(upstream.mock.calls[0][0].toString()).toBe(
      `https://newsapi.org/v2/everything?q=parks&sortBy=popularity&language=en&page=${page}&pageSize=20`,
    )
    expect(upstream.mock.calls[0][1]?.headers).toEqual({
      'X-Api-Key': 'test-key',
    })
  },
)

it('handles invalid input and missing credentials before making an upstream request', async () => {
  const upstream = vi.fn()
  vi.stubGlobal('fetch', upstream)
  const base = '/api/news?q=x&sortBy=relevancy'
  for (const page of ['', '0', '-1', '1.5', '2e2', 'abc', '9007199254740992']) {
    expect((await request(base + '&page=' + page)).status).toBe(400)
  }
  expect((await request('/api/news?q=x&sortBy=custom')).status).toBe(400)
  expect((await request(base, '')).status).toBe(503)
  expect((await request('/api/news', 'test-key', 'POST')).status).toBe(405)
  expect(upstream).not.toHaveBeenCalled()
})

it('distinguishes a pagination limit without exposing the upstream message', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json(
        {
          status: 'error',
          code: 'maximumResultsReached',
          message: 'Private details',
        },
        { status: 400 },
      ),
    ),
  )
  const response = await request('/api/news?q=x&sortBy=relevancy&page=6')
  expect(response).toEqual({
    status: 416,
    body: JSON.stringify({ status: 'error' }),
  })
})
