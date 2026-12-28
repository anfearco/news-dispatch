import type { Connect } from 'vite'
import {
  dateRanges,
  maxQueryLength,
  pageSize,
  sortOrders,
} from '../src/search/parameters'

function publicationBounds(
  params: URLSearchParams,
): Record<string, string> | null {
  const ranges = params.getAll('range')
  const endTimes = params.getAll('endTime')
  if (ranges.length > 1 || endTimes.length > 1) return null

  const range = dateRanges.find((value) => value === (ranges[0] ?? 'any'))
  if (!range) return null
  if (range === 'any') return endTimes.length ? null : {}

  const to = endTimes[0]
  if (!to || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(to)) return null
  const end = Date.parse(to)
  if (!Number.isFinite(end) || new Date(end).toISOString() !== to) return null
  const days = range === '24h' ? 1 : 7
  return { from: new Date(end - days * 86_400_000).toISOString(), to }
}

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
    const page = url.searchParams.get('page') ?? '1'
    if (!/^[1-9]\d*$/.test(page) || !Number.isSafeInteger(Number(page)))
      return fail(400)
    const bounds = publicationBounds(url.searchParams)
    if (!bounds) return fail(400)
    if (!key) return fail(503)

    const controller = new AbortController()
    response.once('close', () => controller.abort())
    const upstream = new URL('https://newsapi.org/v2/everything')
    upstream.search = new URLSearchParams({
      q,
      sortBy,
      language: 'en',
      page,
      pageSize: String(pageSize),
      ...bounds,
    }).toString()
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
        // Only expose the pagination limit, never upstream error messages.
        const error = await result.json().catch(() => null)
        if (error?.code === 'maximumResultsReached') return fail(416)
        return fail(result.status)
      }
      response.end(JSON.stringify(await result.json()))
    } catch {
      if (!controller.signal.aborted) fail(502)
    }
  }
}
