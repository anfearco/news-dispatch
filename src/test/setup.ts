import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import type {} from 'vitest/jsdom'
import { afterEach, beforeEach, vi } from 'vitest'

beforeEach(() => {
  if (typeof jsdom !== 'undefined') {
    // Emulate the native modal methods and initial focus missing from jsdom.
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
      this.querySelector('button')?.focus()
    }
    HTMLDialogElement.prototype.close = function () {
      this.open = false
      this.dispatchEvent(new Event('close'))
    }

    // Use browser storage even on Node versions that expose their own localStorage.
    jsdom.window.localStorage.clear()
    vi.stubGlobal('localStorage', jsdom.window.localStorage)
  }
})

afterEach(cleanup)
