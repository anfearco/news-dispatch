import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useVisitHistory } from './useVisitHistory'

const storageKey = 'dispatch.visitHistory.v1'

function visit(id: number) {
  return {
    title: 'Story ' + id,
    source: 'News ' + id,
    url: 'https://news' + id + '.example/story',
    articleKey: 'https://news' + id + '.example/story',
    sourceKey: 'news' + id + '.example',
    lastOpenedAt: id,
  }
}

it('refreshes a repeat visit and evicts only the least recent distinct story and its source', () => {
  localStorage.setItem(
    storageKey,
    JSON.stringify(Array.from({ length: 500 }, (_, i) => visit(500 - i))),
  )
  const { result } = renderHook(useVisitHistory)
  const reopened = visit(1)
  act(() => result.current.recordVisit(reopened))
  const newest = visit(501)
  act(() => result.current.recordVisit(newest))
  const records = JSON.parse(localStorage.getItem(storageKey)!)
  expect(records).toHaveLength(500)
  expect(records[0]).toEqual({ ...newest, lastOpenedAt: expect.any(Number) })
  expect(records[1]).toEqual({ ...reopened, lastOpenedAt: expect.any(Number) })
  expect(records[1].lastOpenedAt).toBeGreaterThan(reopened.lastOpenedAt)
  expect(records.at(-1)).toEqual(visit(3))
  expect(
    result.current.visitLabel(visit(2).articleKey, visit(2).sourceKey),
  ).toBeNull()
  expect(
    result.current.visitLabel(reopened.articleKey, reopened.sourceKey),
  ).toBe('Opened')
})

it('ignores malformed data, unsafe URLs and mismatched publishers when restoring visits', () => {
  localStorage.setItem(
    storageKey,
    JSON.stringify([
      null,
      { ...visit(1), articleKey: 'javascript:alert(0)' },
      { ...visit(2), lastOpenedAt: 'not a date' },
      { ...visit(7), lastOpenedAt: Number.MAX_SAFE_INTEGER },
      { ...visit(3), sourceKey: visit(4).sourceKey },
      {
        ...visit(5),
        articleKey: visit(5).articleKey + '?utm_campaign=mail#title',
      },
      visit(5),
    ]),
  )
  const { result } = renderHook(useVisitHistory)
  expect(
    result.current.visitLabel(visit(5).articleKey, visit(5).sourceKey),
  ).toBe('Opened')
  act(() => result.current.recordVisit(visit(6)))
  expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual([
    { ...visit(6), lastOpenedAt: expect.any(Number) },
    visit(5),
  ])
})

it.each(['{', '{}'])(
  'can start fresh with invalid visit storage (%s)',
  (data) => {
    localStorage.setItem(storageKey, data)
    const { result } = renderHook(useVisitHistory)
    expect(result.current.hasHistory).toBe(false)
    act(() => result.current.recordVisit(visit(1)))
    expect(result.current.hasHistory).toBe(true)
    act(() => result.current.clearHistory())
    expect(localStorage.getItem(storageKey)).toBeNull()
  },
)

it('does not restore visits cleared in another News Dispatch window', () => {
  const { result } = renderHook(useVisitHistory)
  function notifyStorageChange() {
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: storageKey }))
    })
  }
  localStorage.setItem(storageKey, JSON.stringify([visit(1)]))
  notifyStorageChange()
  expect(result.current.hasHistory).toBe(true)
  localStorage.removeItem(storageKey)
  notifyStorageChange()
  expect(result.current.hasHistory).toBe(false)
  act(() => result.current.recordVisit(visit(2)))
  expect(JSON.parse(localStorage.getItem(storageKey)!)).toHaveLength(1)
})
