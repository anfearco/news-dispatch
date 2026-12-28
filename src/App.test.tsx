import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from './App'

it('mounts the main content landmark', () => {
  render(<App />)
  expect(screen.getByRole('main')).toBeInTheDocument()
})
