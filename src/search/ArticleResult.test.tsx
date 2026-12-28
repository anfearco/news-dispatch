import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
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

function mountArticle() {
  render(
    <ArticleResult
      article={article}
      favorite={false}
      onToggleFavorite={() => {}}
    />,
  )
  const headline = screen.getByRole('link', { name: article.title })
  // jsdom does not implement the native dialog methods.
  const dialog = screen.getByRole<HTMLDialogElement>('dialog', { hidden: true })
  dialog.showModal = () => {
    dialog.open = true
  }
  dialog.close = () => {
    dialog.open = false
    fireEvent(dialog, new Event('close'))
  }
  return headline
}

it('confirms the destination, cycles focus and returns to the headline', () => {
  const headline = mountArticle()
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
  expect(open).toHaveAttribute('href', article.url)
  expect(open).toHaveAttribute('target', '_blank')
  expect(open).toHaveAttribute('rel', 'noopener noreferrer')
  expect(fireEvent.click(open)).toBe(true)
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
  const headline = mountArticle()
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
    fireEvent(headline, event)
    expect(handled).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  }
})
