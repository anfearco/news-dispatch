// @vitest-environment node
import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { afterEach, expect, it, vi } from 'vitest'
import { newsSearch } from './news'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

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
  ['&page=3&language=es&range=any&from=ignored&to=ignored', '3'],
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

it.each([
  ['3d', '2024-02-27T01:02:03.456Z'],
  ['7d', '2024-02-23T01:02:03.456Z'],
])(
  'keeps the %s UTC bounds on subsequent pages and retries',
  async (range, from) => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2024-03-01T01:02:03.456Z'))
    const to = new Date().toISOString()
    const ok = () =>
      Response.json({ status: 'ok', totalResults: 0, articles: [] })
    const upstream = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(ok())
      .mockResolvedValueOnce(
        Response.json({ status: 'error' }, { status: 500 }),
      )
      .mockResolvedValueOnce(ok())
    vi.stubGlobal('fetch', upstream)
    const url = `/api/news?q=parks&sortBy=popularity&range=${range}&endTime=${to}&language=es&pageSize=99`

    expect((await request(url)).status).toBe(200)
    vi.setSystemTime(new Date('2024-03-01T02:00:00.000Z'))
    expect((await request(url + '&page=2')).status).toBe(500)
    vi.setSystemTime(new Date('2024-03-01T03:00:00.000Z'))
    expect((await request(url + '&page=2')).status).toBe(200)
    expect(
      upstream.mock.calls.map(([input]) =>
        Object.fromEntries(new URL(input.toString()).searchParams),
      ),
    ).toEqual(
      ['1', '2', '2'].map((page) => ({
        q: 'parks',
        sortBy: 'popularity',
        language: 'en',
        pageSize: '20',
        page,
        from,
        to,
      })),
    )
  },
)

it.each([
  'range=',
  'range=day',
  'range=24h&endTime=2024-03-01T00:00:00.000Z',
  'range=3d',
  'range=7d&endTime=',
  'endTime=2024-03-01T00:00:00.000Z',
  'range=any&endTime=2024-03-01T00:00:00.000Z',
  'range=3d&endTime=2024-02-30T00:00:00.000Z',
  'range=7d&endTime=2024-03-01',
  'range=7d&endTime=2024-03-01T00:00:00.000',
  'range=7d&endTime=2024-03-01T00:00:00.000-05:00',
  'range=3d&range=7d&endTime=2024-03-01T00:00:00.000Z',
  'range=3d&endTime=2024-03-01T00:00:00.000Z&endTime=2024-03-02T00:00:00.000Z',
])(
  'rejects invalid publication parameters before fetching (%s)',
  async (query) => {
    const upstream = vi.fn()
    vi.stubGlobal('fetch', upstream)
    expect(
      (await request('/api/news?q=parks&sortBy=relevancy&' + query)).status,
    ).toBe(400)
    expect(upstream).not.toHaveBeenCalled()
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
