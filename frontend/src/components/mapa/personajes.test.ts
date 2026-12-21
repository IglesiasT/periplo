import { expect, it } from 'vitest'
import type { Hecho } from '../../types'
import { personajesComoGeoJSON } from './personajes'

const hecho = (lat: number, lon: number, visitada = false) => ({ lat, lon, visitada }) as Hecho

it('un punto por lugar, en [lon, lat]', () => {
  const { features } = personajesComoGeoJSON([hecho(51.5, 9.9, true), hecho(51.5, 9.9, true), hecho(50.1, 14.4)])
  expect(features.map((f) => f.geometry)).toEqual([
    { type: 'Point', coordinates: [9.9, 51.5] }, { type: 'Point', coordinates: [14.4, 50.1] },
  ])
  expect(features.map((f) => f.properties?.visitada)).toEqual([true, false])
})
