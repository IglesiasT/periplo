import { describe, expect, it } from 'vitest'
import { aniosDeHecho, fuenteComun, hechosDeRegion } from './colecciones'
import type { Coleccion, Hecho } from './types'

const hecho = (parcial: Partial<Hecho>): Hecho => ({
  persona: 'Gauss', tipo: 'vivio', desde: 1807, hasta: null, lugar: 'Gotinga', lat: 51.5, lon: 9.9, texto: '',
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
