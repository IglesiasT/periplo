import { describe, expect, it } from 'vitest'
import {
  andaban, aniosDeHecho, queHicieron, contarCruces, crucesDe, fuenteComun, hechosDeRegion, hechosEnTramo, rotuloTramo, tramoDe,
} from './colecciones'
import type { Coleccion, Hecho } from './types'

const hecho = (parcial: Partial<Hecho>): Hecho => ({
  persona: 'Gauss', corto: 'Gauss', tipo: 'vivio', desde: 1807, hasta: null, lugar: 'Gotinga', lat: 51.5, lon: 9.9, texto: '',
  fuente: 'https://es.wikipedia.org/wiki/Gauss', region: 'DE-NI', region_nombre: 'Niedersachsen', ancestros: ['DEU'],
  visitada: false, ...parcial,
})
const coleccion = (...hechos: Hecho[]): Coleccion => ({ id: 'c', nombre: 'C', hechos })

describe('hechosDeRegion', () => {
  const colecciones = [
    coleccion(hecho({ persona: null, desde: 1700 }), hecho({ persona: 'Riemann', desde: 1846 }), hecho({ desde: 1807 })),
    coleccion(hecho({ desde: 1777 }), hecho({ persona: 'Kafka', region: 'CZ-PR', ancestros: ['CZE'] })),
  ]

  it('agrupa por persona entre colecciones, en orden, y deja al final lo que no es de nadie', () => {
    const grupos = hechosDeRegion('DE-NI', colecciones)
    expect(grupos.map((g) => g.persona)).toEqual(['Gauss', 'Riemann', null])
    expect(grupos[0].hechos.map((h) => h.desde)).toEqual([1777, 1807])
  })

  it('un país reúne lo de sus provincias, y una región sin hechos no tiene nada', () => {
    expect(hechosDeRegion('CZE', colecciones).map((g) => g.persona)).toEqual(['Kafka'])
    expect(hechosDeRegion('AR-Y', colecciones)).toEqual([])
  })
})

describe('fuenteComun', () => {
  const otra = 'https://es.wikipedia.org/wiki/Gotinga'

  it('la de la persona si es una sola; si no, cada hecho cita la suya', () => {
    expect(fuenteComun({ persona: 'Gauss', hechos: [hecho({}), hecho({})] })).toBe(hecho({}).fuente)
    expect(fuenteComun({ persona: 'Gauss', hechos: [hecho({}), hecho({ fuente: otra })] })).toBeNull()
    expect(fuenteComun({ persona: null, hechos: [hecho({ persona: null })] })).toBeNull()
  })
})

describe('aniosDeHecho', () => {
  it('un año o un tramo', () => {
    expect(aniosDeHecho({ desde: 1777, hasta: null })).toBe('1777')
    expect(aniosDeHecho({ desde: 1777, hasta: 1777 })).toBe('1777')
    expect(aniosDeHecho({ desde: -320, hasta: -300 })).toBe('320 a. C. – 300 a. C.')
  })
})

describe('crucesDe', () => {
  it('junta por provincia lo que hizo ahí, y deja sin lugares a quien no me crucé', () => {
    const cruces = crucesDe([coleccion(
      hecho({ persona: 'Kafka' }),
      hecho({ tipo: 'tumba', visitada: true }),
      hecho({ tipo: 'nacimiento', visitada: true }),
      hecho({ tipo: 'vivio', visitada: true }),
      hecho({ persona: null, visitada: true }),
    )])
    expect(cruces).toEqual([
      { persona: 'Gauss', lugares: [{ codigo: 'DE-NI', nombre: 'Niedersachsen', donde: 'nació, vivió y está su tumba' }] },
      { persona: 'Kafka', lugares: [] },
    ])
    expect(contarCruces(cruces)).toBe(1)
  })

  it('una obra o una curiosidad no cuentan: puede no haber estado nunca', () => {
    const cruces = crucesDe([coleccion(hecho({ tipo: 'obra', visitada: true }), hecho({ tipo: 'curiosidad', visitada: true }))])
    expect(cruces).toEqual([{ persona: 'Gauss', lugares: [] }])
  })

  it('dos comunas de Buenos Aires son un solo lugar', () => {
    const comuna = (region: string) =>
      hecho({ region, ancestros: ['AR-C', 'ARG'], region_nombre: 'Ciudad de Buenos Aires', visitada: true })
    expect(crucesDe([coleccion(comuna('AR-02007'), comuna('AR-02098'))])[0].lugares.map((l) => l.codigo)).toEqual(['AR-C'])
  })
})

describe('el tramo de un mapa', () => {
  const anios = [1800, 1815, 1816, 1878]

  it('llega hasta el año anterior al mapa siguiente', () => {
    expect(rotuloTramo(tramoDe(1816, anios))).toBe('Entre 1816 y 1877')
    expect(rotuloTramo(tramoDe(1815, anios))).toBe('En 1815')
    expect(rotuloTramo(tramoDe(1878, anios))).toBe('Desde 1878')
  })

  it('entra lo que toca algún año, también en los bordes', () => {
    const tramo = tramoDe(1816, anios)
    const entra = (desde: number, hasta: number | null = null) => hechosEnTramo([hecho({ desde, hasta })], tramo).length === 1
    expect([entra(1815), entra(1816), entra(1877), entra(1878), entra(1807, 1816), entra(1807, 1815), entra(1800, 1900)])
      .toEqual([false, true, true, false, true, false, true])
    expect(hechosEnTramo([hecho({ desde: 1986 })], tramoDe(1878, anios))).toHaveLength(1)
  })
})

it('andaban: cada persona con sus lugares, sin tumbas ni obras', () => {
  expect(andaban([
    hecho({ desde: 1855, lugar: 'Cementerio', tipo: 'tumba' }), hecho({ desde: 1807 }), hecho({ desde: 1855, tipo: 'muerte' }),
    hecho({ desde: 1777, lugar: 'Brunswick', tipo: 'nacimiento' }), hecho({ persona: 'Camus', lugar: 'Orán', tipo: 'obra' }),
  ])).toEqual([{ persona: 'Gauss', lugares: ['Brunswick', 'Gotinga'] }])
})

it('queHicieron: cada persona con lo que hizo, primero la que más; una obra se nombra solo si no hay otra cosa', () => {
  expect(queHicieron([
    hecho({ persona: null, corto: null, tipo: 'curiosidad' }),
    hecho({ persona: 'Albert Camus', corto: 'Camus', tipo: 'obra' }),
    hecho({ tipo: 'muerte' }), hecho({ tipo: 'obra' }), hecho({ tipo: 'estudio' }),
  ])).toEqual([
    { nombre: 'Gauss', que: 'estudió y murió' }, { nombre: 'Camus', que: 'obra' }, { nombre: null, que: 'curiosidad' },
  ])
})
