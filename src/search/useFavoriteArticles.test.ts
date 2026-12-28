import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useFavoriteArticles } from './useFavoriteArticles'

const key = 'dispatch.savedArticles.v1'

it('uses the story URL for identity and preserves the original link', () => {
  const base = 'https://example.org/story?edition=morning'
  const story = {
    title: 'Morning report',
    url: base + '&utm_source=mail&gclid=one&fbclid=two#intro',
    source: 'Example',
    sourceKey: 'example.org',
    imageUrl: null,
    description: null,
    publishedAt: null,
  }
  const { result } = renderHook(useFavoriteArticles)
  act(() => result.current.toggleFavorite(story))
  expect(result.current.favorites.get(base)?.url).toBe(story.url)
  const other = 'https://example.org/story?edition=evening'
  act(() => result.current.toggleFavorite({ ...story, url: other }))
  expect(result.current.favorites.size).toBe(2)
  act(() => result.current.toggleFavorite({ ...story, url: base }))
  expect([...result.current.favorites.keys()]).toEqual([other])
})

it('validates stored articles and discards unsafe URLs and duplicate entries', () => {
  const story = {
    title: 'Morning report',
    url: 'https://example.org/story',
    imageUrl: 'javascript:void(0)',
    sourceKey: 'wrong.example',
  }
  localStorage.setItem(
    key,
    JSON.stringify([
      null,
      { title: 'Broken', url: 'bad' },
      { title: 'Unsafe', url: 'javascript:void(0)' },
      { title: '', url: 'https://example.org/empty' },
      story,
      story,
    ]),
  )
  const { result } = renderHook(useFavoriteArticles)
  expect(result.current.favorites.size).toBe(1)
  expect(result.current.favorites.get(story.url)).toMatchObject({
    title: story.title,
    sourceKey: 'example.org',
    imageUrl: null,
  })
})

it.each(['{', '{}', 'null'])(
  'ignores malformed favorites in storage (%s)',
  (raw) => {
    localStorage.setItem(key, raw)
    const { result } = renderHook(useFavoriteArticles)
    expect(result.current.favorites.size).toBe(0)
  },
)
