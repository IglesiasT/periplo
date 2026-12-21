import { expect, it } from 'vitest'
import { leerPreferencia } from './usePreferenciaPersonajes'

const APAGADA = { enMapa: false, ocultas: [] }

it('sin nada guardado, los puntos están apagados y se ven todas las colecciones', () => {
  expect(leerPreferencia(null)).toEqual(APAGADA)
})

it('lee lo guardado', () => {
  expect(leerPreferencia('{"enMapa":true,"ocultas":["escritores"]}')).toEqual({ enMapa: true, ocultas: ['escritores'] })
})

it.each(['{', 'null', '3', '[]', '{"enMapa":"si","ocultas":"todas"}', '{"ocultas":[1,null]}'])('%s no rompe nada', (texto) => {
  expect(leerPreferencia(texto)).toEqual(APAGADA)
})
