import { describe, expect, it } from 'vitest'
import { ordenarLogros, ordenarVitrina, recienCompletos } from './logros'
import type { Logro } from './types'

function logro(nombre: string, cumplidos: number, total: number): Logro {
  return { id: nombre, nombre, descripcion: '', cumplidos, total, completo: cumplidos === total, objetivos: [] }
}

describe('ordenarLogros', () => {
  it('arriba lo que está en curso, del más avanzado al menos; los completos, al final', () => {
    const orden = ordenarLogros([
      logro('Cuyo', 3, 3), logro('Roma', 1, 50), logro('NOA', 4, 6), logro('Patagonia', 5, 5), logro('Asiria', 0, 8),
    ]).map((l) => l.nombre)
    expect(orden).toEqual(['NOA', 'Roma', 'Asiria', 'Cuyo', 'Patagonia'])
  })
})

describe('ordenarVitrina', () => {
  it('los sellados arriba, como trofeos; después, el orden de la lista', () => {
    const orden = ordenarVitrina([
      logro('Cuyo', 3, 3), logro('Roma', 1, 50), logro('NOA', 4, 6), logro('Patagonia', 5, 5), logro('Asiria', 0, 8),
    ]).map((l) => l.nombre)
    expect(orden).toEqual(['Cuyo', 'Patagonia', 'NOA', 'Roma', 'Asiria'])
  })
})

describe('recienCompletos', () => {
  it('al abrir la app no celebra nada, aunque haya logros completos', () => {
    expect(recienCompletos(undefined, [logro('Cuyo', 3, 3)])).toEqual([])
  })

  it('celebra solo los que se completaron desde la respuesta anterior', () => {
    const antes = [logro('Cuyo', 3, 3), logro('NOA', 5, 6), logro('Roma', 1, 50)]
    const ahora = [logro('Cuyo', 3, 3), logro('NOA', 6, 6), logro('Roma', 2, 50)]
    expect(recienCompletos(antes, ahora).map((l) => l.id)).toEqual(['NOA'])
  })

  it('un logro que deja de estar completo no se celebra', () => {
    expect(recienCompletos([logro('NOA', 6, 6)], [logro('NOA', 5, 6)])).toEqual([])
  })
})
