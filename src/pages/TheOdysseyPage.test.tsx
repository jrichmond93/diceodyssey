// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { TheOdysseyPage } from './TheOdysseyPage'

afterEach(() => {
  cleanup()
})

describe('TheOdysseyPage', () => {
  it('renders a structured long-form guide with relevant internal links', () => {
    render(
      <MemoryRouter>
        <TheOdysseyPage />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'The Odyssey: A Journey Home and a Foundation of Western Literature',
      }),
    ).toBeTruthy()
    expect(screen.getByRole('navigation', { name: 'Table of contents' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: "The Odyssey's influence on Western literature" })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Explore the Odyssey lore guide' }).getAttribute('href')).toBe('/odyssey')
    expect(screen.getByRole('link', { name: 'Play Voyage Home' }).getAttribute('href')).toBe('/games/voyage-home')
  })
})
