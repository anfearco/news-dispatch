import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import type {} from 'vitest/jsdom'
import { afterEach, beforeEach, vi } from 'vitest'

beforeEach(() => {
  if (typeof jsdom !== 'undefined') {
    // Use browser storage even on Node versions that expose their own localStorage.
    jsdom.window.localStorage.clear()
    vi.stubGlobal('localStorage', jsdom.window.localStorage)
  }
})

afterEach(cleanup)
