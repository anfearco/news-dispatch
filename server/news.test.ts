// @vitest-environment node
import { createServer } from 'node:http'
import { once } from 'node:events'
import { afterEach, expect, it, vi } from 'vitest'
import { newsSearch } from './news'

const request = globalThis.fetch
afterEach(() => vi.unstubAllGlobals())

async function withEndpoint(
  key: string | undefined,
  check: (base: string) => Promise<void>,
) {
  const handle = newsSearch(key)
  const server = createServer((req, res) =>
    handle(req, res, () => {
      res.writeHead(404).end()
    }),
  )
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const address = server.address()
    if (!address || typeof address === 'string')
      throw new Error('Missing test server port')
    await check('http://127.0.0.1:' + address.port)
  } finally {
    server.closeAllConnections()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

it('sends only the approved parameters and server credential to the fixed NewsAPI endpoint', async () => {
  const payload = { status: 'ok', totalResults: 0, articles: [] }
  const upstream = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json(payload))
  vi.stubGlobal('fetch', upstream)
  await withEndpoint('test-key', async (base) => {
    const response = await request(
      base +
        '/api/news?q=parks&sortBy=popularity&apiKey=ignored&domains=ignored',
    )
    expect(await response.json()).toEqual(payload)
    expect(upstream.mock.calls[0][0].toString()).toBe(
      'https://newsapi.org/v2/everything?q=parks&sortBy=popularity',
    )
    expect(upstream.mock.calls[0][1]?.headers).toEqual({
      'X-Api-Key': 'test-key',
    })
  })
})

it('handles invalid input and missing credentials before making an upstream request', async () => {
  const upstream = vi.fn()
  vi.stubGlobal('fetch', upstream)
  await withEndpoint(undefined, async (base) => {
    expect((await request(base + '/api/news?q=x&sortBy=custom')).status).toBe(
      400,
    )
    expect(
      (await request(base + '/api/news?q=x&sortBy=relevancy')).status,
    ).toBe(503)
    expect((await request(base + '/api/news', { method: 'POST' })).status).toBe(
      405,
    )
    expect(upstream).not.toHaveBeenCalled()
  })
})
