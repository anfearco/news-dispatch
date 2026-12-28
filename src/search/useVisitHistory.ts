import { useEffect, useMemo, useState } from 'react'
import {
  articleKey,
  normalizeArticle,
  sourceKey,
  webUrl,
  type Article,
} from './news'

const storageKey = 'dispatch.visitHistory.v1'
const visitLimit = 500

type VisitArticle = Pick<Article, 'url' | 'title' | 'source' | 'sourceKey'>

export type Visit = VisitArticle & {
  articleKey: string
  lastOpenedAt: number
}

function readVisits(): Visit[] {
  const visits: Visit[] = []
  try {
    const records: unknown = JSON.parse(
      localStorage.getItem(storageKey) ?? '[]',
    )
    if (!Array.isArray(records)) return []
    const seen = new Set<string>()
    // Entries are written newest first. Restore only valid, distinct stories.
    for (const record of records) {
      if (!record || typeof record !== 'object') continue
      const url = webUrl(record.articleKey)
      if (
        !url ||
        !Number.isSafeInteger(record.lastOpenedAt) ||
        record.lastOpenedAt < 0 ||
        !Number.isFinite(new Date(record.lastOpenedAt).getTime())
      )
        continue
      const key = articleKey(url)
      const source = sourceKey(url)
      if (record.sourceKey !== source || seen.has(key)) continue
      seen.add(key)
      // Older records only have a normalized URL. Never let a stored preview
      // redirect a history entry to an unrelated destination.
      const [preview] = normalizeArticle(record)
      const story = preview && articleKey(preview.url) === key ? preview : null
      visits.push({
        title: story?.title ?? key,
        url: story?.url ?? key,
        source: story?.source ?? source,
        articleKey: key,
        sourceKey: source,
        lastOpenedAt: record.lastOpenedAt,
      })
      if (visits.length === visitLimit) break
    }
  } catch {
    // A malformed or inaccessible entry must not prevent browsing.
    return []
  }
  return visits
}

export function useVisitHistory() {
  const [visits, setVisits] = useState(readVisits)
  const [storageError, setStorageError] = useState(false)
  const opened = useMemo(
    () => new Set(visits.map((visit) => visit.articleKey)),
    [visits],
  )
  const sources = useMemo(
    () => new Set(visits.map((visit) => visit.sourceKey)),
    [visits],
  )

  // A second News Dispatch window should not restore cleared visits on its next open.
  useEffect(() => {
    function syncHistory(event: StorageEvent) {
      if (event.key !== storageKey && event.key !== null) return
      setVisits(readVisits())
      setStorageError(false)
    }
    window.addEventListener('storage', syncHistory)
    return () => window.removeEventListener('storage', syncHistory)
  }, [])

  function updateVisits(next: Visit[]) {
    setVisits(next)
    try {
      if (next.length) localStorage.setItem(storageKey, JSON.stringify(next))
      else localStorage.removeItem(storageKey)
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }

  function recordVisit({ title, url, source, sourceKey }: VisitArticle) {
    const key = articleKey(url)
    const visit = {
      title,
      url,
      source,
      sourceKey,
      articleKey: key,
      lastOpenedAt: Date.now(),
    }
    const others = visits.filter((item) => item.articleKey !== key)
    updateVisits([visit, ...others.slice(0, visitLimit - 1)])
  }

  function visitLabel(key: string, source: string) {
    if (opened.has(key)) return 'Opened'
    if (sources.has(source)) return 'Source visited'
    return null
  }

  return {
    visits,
    hasHistory: visits.length > 0,
    visitLabel,
    recordVisit,
    clearHistory: () => updateVisits([]),
    storageError,
  }
}
