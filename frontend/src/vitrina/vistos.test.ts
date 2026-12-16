import { describe, expect, it } from 'vitest'
import type { Logro } from '../types'
import { novedadesDe, SELLADO, vistosDe } from './vistos'

function logro(id: string, cumplidos: boolean[]): Logro {
  const objetivos = cumplidos.map((cumplido, i) => ({ nombre: `O${i}`, regiones: [`R${i}`], contenedoras: [], cumplido }))
  const hechos = cumplidos.filter(Boolean).length
  return { id, nombre: id, descripcion: '', cumplidos: hechos, total: cumplidos.length, completo: hechos === cumplidos.length, objetivos }
}

describe('novedadesDe', () => {
  it('solo es nuevo lo cumplido que no se vio la vez anterior', () => {
    const novedades = novedadesDe(logro('noa', [true, true, false]), { noa: ['O0'] })
    expect([...novedades.objetivos]).toEqual([1])
    expect(novedades.sellado).toBe(false)
  })

  it('un logro completo que no se vio completo baja la campana', () => {
    expect(novedadesDe(logro('plata', [true, true]), { plata: ['O0', 'O1'] }).sellado).toBe(true)
    expect(novedadesDe(logro('plata', [true, true]), { plata: ['O0', 'O1', SELLADO] }).sellado).toBe(false)
  })

  it('sin nada guardado, todo lo cumplido es nuevo', () => {
    expect([...novedadesDe(logro('noa', [true, false, true]), {}).objetivos]).toEqual([0, 2])
  })
})

describe('vistosDe', () => {
  it('guarda lo cumplido y, si está completo, que ya se lo vio sellado', () => {
    expect(vistosDe([logro('noa', [true, false]), logro('plata', [true, true])]))
      .toEqual({ noa: ['O0'], plata: ['O0', 'O1', SELLADO] })
  })

  it('después de mirar, no queda nada nuevo', () => {
    const logros = [logro('noa', [true, false, true]), logro('plata', [true, true])]
    const vistos = vistosDe(logros)
    for (const l of logros) {
      const novedades = novedadesDe(l, vistos)
      expect(novedades.objetivos.size).toBe(0)
      expect(novedades.sellado).toBe(false)
    }
  })
})
