import { describe, expect, it } from 'vitest'
import { leerVista, margenDelPanel, paisDeArranque } from './vista'

describe('leerVista', () => {
  it('lee zoom/lat/lon', () => {
    expect(leerVista('#6.87/-23.4170/-65.6449')).toEqual({ center: [-65.6449, -23.417], zoom: 6.87 })
  })

  it.each(['', '#', '#5', '#5/10', '#a/b/c', '#5//10', '#5/10/20/30', '#5/95/10', '#-1/10/10', '#Infinity/0/0'])(
    'rechaza %s',
    (hash) => {
      expect(leerVista(hash)).toBeNull()
    },
  )
})

describe('paisDeArranque', () => {
  const pais = (codigo: string, provincias_visitadas: number) => ({ codigo, nombre: codigo, provincias_visitadas, provincias_total: 30 })

  it('es el que más provincias tiene visitadas, no el más completo (que viene primero)', () => {
    expect(paisDeArranque([pais('URY', 1), pais('ARG', 9), pais('DEU', 2)])).toBe('ARG')
  })

  it('con todos iguales, el primero; sin ninguno, nada', () => {
    expect(paisDeArranque([pais('VAT', 0), pais('MCO', 0)])).toBe('VAT')
    expect(paisDeArranque([])).toBeNull()
  })
})

describe('margenDelPanel', () => {
  it('en la compu el panel tapa la izquierda, y plegado nada', () => {
    expect(margenDelPanel({ celular: false, plegado: false, alto: 900 })).toEqual({ left: 376, top: 0, right: 0, bottom: 0 })
    expect(margenDelPanel({ celular: false, plegado: true, alto: 900 })).toEqual({ left: 0, top: 0, right: 0, bottom: 0 })
  })

  it('en el celular la hoja tapa desde abajo: la mitad, o su franja y los chips', () => {
    expect(margenDelPanel({ celular: true, plegado: false, alto: 680 })).toEqual({ left: 0, top: 0, right: 0, bottom: 340 })
    expect(margenDelPanel({ celular: true, plegado: true, alto: 680 }).bottom).toBeLessThan(150)
  })
})
