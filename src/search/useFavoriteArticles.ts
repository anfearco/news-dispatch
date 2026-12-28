import { useState } from 'react'
import { articleKey, normalizeArticle, type Article } from './news'

// Keep the existing article previews when upgrading from bookmarks.
const storageKey = 'dispatch.savedArticles.v1'

function readFavoriteArticles() {
  const favorites = new Map<string, Article>()
  try {
    const records: unknown = JSON.parse(
      localStorage.getItem(storageKey) ?? '[]',
    )
    if (Array.isArray(records)) {
      for (const article of records.flatMap(normalizeArticle)) {
        favorites.set(articleKey(article.url), article)
      }
    }
  } catch {
    // Malformed JSON or blocked storage should never prevent a search.
  }
  return favorites
}

export function useFavoriteArticles() {
  const [favorites, setFavorites] = useState(readFavoriteArticles)
  const [storageError, setStorageError] = useState(false)

  function toggleFavorite(article: Article) {
    const key = articleKey(article.url)
    const next = new Map(favorites)
    if (next.has(key)) next.delete(key)
    else next.set(key, article)
    setFavorites(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify([...next.values()]))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }

  return { favorites, toggleFavorite, storageError }
}
