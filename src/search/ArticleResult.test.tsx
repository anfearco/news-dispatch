import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ArticleResult } from './ArticleResult'

const article = {
  title: 'A field report',
  url: 'https://news.example.org/dispatch/field-report?edition=evening',
  description: null,
  source: 'news.example.org',
  sourceKey: 'news.example.org',
  imageUrl: null,
  publishedAt: null,
}

function mountArticle(onVisit = vi.fn()) {
  render(
    <ArticleResult
      article={article}
      favorite={false}
      visitLabel={null}
      onVisit={onVisit}
      onToggleFavorite={() => {}}
    />,
  )
  return screen.getByRole('link', { name: article.title })
}

it('confirms the destination, cycles focus and returns to the headline', () => {
  const visit = vi.fn()
  const headline = mountArticle(visit)
  fireEvent.mouseOver(headline)
  expect(headline).toHaveAttribute('href', article.url)
  expect(fireEvent.click(headline)).toBe(false)
  const dialog = screen.getByRole('dialog', { name: 'Open article?' })
  expect(dialog).toHaveAccessibleDescription(
    'This article will open on news.example.org in a new tab. Your results will stay here.',
  )
  const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
  const open = within(dialog).getByRole('link', { name: 'Open article' })
  expect(cancel).toHaveFocus()
  fireEvent.keyDown(cancel, { key: 'Tab', shiftKey: true })
  expect(open).toHaveFocus()
  fireEvent.keyDown(open, { key: 'Tab' })
  expect(cancel).toHaveFocus()
  fireEvent.click(cancel)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(headline).toHaveFocus()

  fireEvent.click(headline)
  expect(visit).not.toHaveBeenCalled()
  expect(open).toHaveAttribute('href', article.url)
  expect(open).toHaveAttribute('target', '_blank')
  expect(open).toHaveAttribute('rel', 'noopener noreferrer')
  expect(fireEvent.click(open)).toBe(true)
  expect(visit).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(headline).toHaveFocus()
})

it('opens the same confirmation when clicking the arrow inside the headline link', () => {
  const headline = mountArticle()
  const arrow = headline.querySelector('svg')
  if (!arrow) throw new Error('Missing article arrow')
  expect(fireEvent.click(arrow)).toBe(false)
  expect(screen.getByRole('dialog', { name: 'Open article?' })).toBeVisible()
})

it('lets the browser handle alternate link gestures', () => {
  const visit = vi.fn()
  const headline = mountArticle(visit)
  const arrow = headline.querySelector('svg')
  if (!arrow) throw new Error('Missing article arrow')
  const events: MouseEvent[] = [
    ...['ctrlKey', 'metaKey', 'shiftKey', 'altKey'].map(
      (modifier) =>
        new MouseEvent('click', {
          [modifier]: true,
          bubbles: true,
          cancelable: true,
        }),
    ),
    new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true }),
    new MouseEvent('contextmenu', {
      button: 2,
      bubbles: true,
      cancelable: true,
    }),
  ]
  for (const event of events) {
    visit.mockClear()
    let handled = true
    // Observe the browser default at the document boundary, then suppress jsdom navigation.
    document.addEventListener(
      event.type,
      (received) => {
        handled = received.defaultPrevented
        received.preventDefault()
      },
      { once: true },
    )
    fireEvent(event.ctrlKey || event.button === 1 ? arrow : headline, event)
    expect(visit).toHaveBeenCalledTimes(
      event.ctrlKey || event.metaKey || event.button === 1 ? 1 : 0,
    )
    expect(handled).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  }
})
