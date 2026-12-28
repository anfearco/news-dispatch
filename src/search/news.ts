import type { DateRange, SortOrder } from './parameters'

export class ResultLimitError extends Error {}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() || null : null
}

function webUrl(value: unknown) {
  const url = text(value)
  if (!url || !URL.canParse(url)) return null
  return ['https:', 'http:'].includes(new URL(url).protocol) ? url : null
}

function normalizeArticle(value: unknown) {
  if (!object(value)) return []
  const title = text(value.title)
  const url = webUrl(value.url)
  if (!title || title === '[Removed]' || !url) return []
  return [
    {
      title,
      url,
      description: text(value.description),
      imageUrl: webUrl(value.urlToImage),
      source: object(value.source) ? text(value.source.name) : null,
      publishedAt: text(value.publishedAt),
    },
  ]
}

const errors: Record<number, string> = {
  400: 'Check your search terms and try again.',
  401: 'NewsAPI could not authenticate this application.',
  403: 'NewsAPI denied access to this search.',
  429: 'The news request limit has been reached. Try again later.',
  503: 'News search is unavailable. Check the server configuration.',
}

export async function searchNews(
  q: string,
  sortBy: SortOrder,
  page: number,
  signal: AbortSignal,
  range: DateRange = 'any',
  endTime: string | null = null,
) {
  const params = new URLSearchParams({ q, sortBy, page: String(page) })
  if (range !== 'any') {
    params.set('range', range)
    if (endTime !== null) params.set('endTime', endTime)
  }
  let response: Response
  try {
    response = await fetch('/api/news?' + params, { signal })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error(
      'Check your internet connection and try your search again.',
      {
        cause: error,
      },
    )
  }
  if (page > 1 && (response.status === 416 || response.status === 426))
    throw new ResultLimitError(
      'NewsAPI limits how many articles you can view. Try a more specific search.',
    )
  if (!response.ok)
    throw new Error(errors[response.status] ?? 'News search failed. Try again.')
  const data: unknown = await response.json()
  if (
    !object(data) ||
    data.status !== 'ok' ||
    !Array.isArray(data.articles) ||
    typeof data.totalResults !== 'number' ||
    !Number.isSafeInteger(data.totalResults) ||
    data.totalResults < 0
  ) {
    throw new Error('Unexpected response from the news service.')
  }
  return {
    articles: data.articles.flatMap(normalizeArticle),
    rawCount: data.articles.length,
    totalResults: data.totalResults,
  }
}
