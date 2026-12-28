import { describe, expect, it } from 'vitest'
import { posicionAlSoltar } from './hoja'
import css from './index.css?raw'

describe('posicionAlSoltar', () => {
  it.each([
    [100, 0, 'cerrada'], [200, 0, 'media'], [340, 0, 'media'], [480, 0, 'media'], [560, 0, 'entera'],
  ])('despacio, con %i px de 681, va a la más cercana', (alto, velocidad, esperada) => {
    expect(posicionAlSoltar(alto, 681, velocidad)).toBe(esperada)
  })

  it.each([
    [360, 1, 'entera'], [320, -1, 'cerrada'], [600, -1, 'media'], [80, 1, 'media'],
  ])('un empujón desde %i px a velocidad %i manda más que la distancia', (alto, velocidad, esperada) => {
    expect(posicionAlSoltar(alto, 681, velocidad)).toBe(esperada)
  })
})

it('el ancho de useCelular es el del @media', () => {
  expect(css).toContain('@media (max-width: 640px)')
})
