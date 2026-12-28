import type { Connect } from 'vite'
import { maxQueryLength, sortOrders } from '../src/search/parameters'

export function newsSearch(
  key: string | undefined,
): Connect.NextHandleFunction {
  return async (request, response, next) => {
    const url = new URL('http://localhost' + (request.url ?? '/'))
    if (url.pathname !== '/api/news') return next()

    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')
    const fail = (status: number) => {
      response.statusCode = status
      response.end(JSON.stringify({ status: 'error' }))
    }

    if (request.method !== 'GET') {
      response.setHeader('Allow', 'GET')
      return fail(405)
    }
    const q = url.searchParams.get('q')?.trim()
    const sortBy = sortOrders.find(
      (value) => value === url.searchParams.get('sortBy'),
    )
    if (!q || q.length > maxQueryLength || !sortBy) return fail(400)
    if (!key) return fail(503)

    const controller = new AbortController()
    response.once('close', () => controller.abort())
    const upstream = new URL('https://newsapi.org/v2/everything')
    upstream.search = new URLSearchParams({ q, sortBy }).toString()
    try {
      const result = await fetch(upstream, {
        headers: { 'X-Api-Key': key },
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(30000),
        ]),
        redirect: 'error',
      })
      if (!result.ok) {
        await result.body?.cancel()
        return fail(result.status)
      }
      response.end(JSON.stringify(await result.json()))
    } catch {
      if (!controller.signal.aborted) fail(502)
    }
  }
}
