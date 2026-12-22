import { describe, expect, it } from 'vitest'
import type { Hecho } from '../../types'
import { hechosDelRombo, personajesComoGeoJSON, rotuloDe, ZOOM_SIN_GRUPOS } from './personajes'

const hecho = (corto: string | null, lat: number, lon: number, parcial: Partial<Hecho> = {}) =>
  ({ persona: corto, corto, lat, lon, tipo: 'vivio', lugar: 'Un lugar', visitada: false, ...parcial }) as Hecho

const GOTINGA = [51.534, 9.936] as const
const CEMENTERIO = [51.532, 9.942] as const
const PRAGA = [50.088, 14.421] as const
const en = (hechos: Hecho[], zoom: number) =>
  personajesComoGeoJSON(hechos).features.filter((f) => f.properties!.zoom === zoom)

describe('rotuloDe', () => {
  it('uno, dos o "y N más", primero de quien más se cuenta', () => {
    const [gauss, riemann, euler] = ['Gauss', 'Riemann', 'Euler'].map((n) => hecho(n, 0, 0))
    expect(rotuloDe([gauss, gauss])).toBe('Gauss')
    expect(rotuloDe([gauss, riemann, riemann])).toBe('Riemann · Gauss')
    expect(rotuloDe([euler, gauss, riemann, gauss])).toBe('Gauss y 2 más')
  })

  it('lo que no es de nadie no suma, y solo lleva el nombre del lugar', () => {
    expect(rotuloDe([hecho(null, 0, 0), hecho('Gauss', 0, 0)])).toBe('Gauss')
    expect(rotuloDe([hecho(null, 0, 0, { lugar: 'Lusail' })])).toBe('Lusail')
  })
})

describe('personajesComoGeoJSON', () => {
  const hechos = [
    hecho('Gauss', ...CEMENTERIO), hecho('Gauss', ...GOTINGA), hecho('Riemann', ...GOTINGA, { visitada: true }),
    hecho('Kafka', ...PRAGA),
  ]

  it('de cerca, un rombo por lugar, en [lon, lat]', () => {
    const rombos = en(hechos, ZOOM_SIN_GRUPOS)
    expect(rombos.map((f) => f.geometry)).toContainEqual({ type: 'Point', coordinates: [9.936, 51.534] })
    expect(rombos.map((f) => f.properties!.rotulo).sort()).toEqual(['Gauss', 'Gauss · Riemann', 'Kafka'])
    expect(rombos.every((f) => f.properties!.abre === undefined)).toBe(true)
  })

  it('de lejos junta lo cercano sin repetir nombres, donde más hay, y lleno si estuve en alguno', () => {
    const [grupo, ...resto] = en(hechos, 5)
    expect(grupo.properties).toMatchObject({ rotulo: 'Gauss · Riemann', visitada: true, cantidad: 3 })
    expect(grupo.geometry).toEqual({ type: 'Point', coordinates: [9.936, 51.534] })
    expect(resto.map((f) => f.properties!.rotulo)).toEqual(['Kafka'])
    // El cementerio de Gotinga está en Gotinga: no hay adónde acercarse.
    expect(grupo.properties!.abre).toBeUndefined()
  })

  it('un grupo de varias ciudades dice en qué zoom se separa', () => {
    const [grupo] = en(hechos, 1)
    expect(grupo.properties!.lugares.split('|')).toHaveLength(3)
    const { abre } = grupo.properties!
    expect(en(hechos, abre - 1)).toHaveLength(1)
    expect(en(hechos, abre)).toHaveLength(2)
  })

  it('en cada zoom están todos los hechos, una sola vez', () => {
    for (let zoom = 0; zoom <= ZOOM_SIN_GRUPOS; zoom++) {
      const contados = en(hechos, zoom).flatMap((f) => hechosDelRombo(f.properties!.lugares, hechos))
      expect(contados).toHaveLength(hechos.length)
      expect(new Set(contados).size).toBe(hechos.length)
    }
  })

  it('sin hechos no hay rombos', () => {
    expect(personajesComoGeoJSON([]).features).toEqual([])
  })
})
