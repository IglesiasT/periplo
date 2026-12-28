import { describe, expect, it } from 'vitest'
import { gabinete } from '../tema/atlas'
import { armarDiorama, DIORAMAS } from './dioramas'
import { construida, objetivoDe, objetivoDelPais } from './piezas'
import { logroSimulado as logro, OBJETIVOS, revisarDiorama } from './simulado'

describe('los dioramas', () => {
  it('cada uno tiene la lista de sus objetivos en simulado.ts', () => {
    expect(Object.keys(DIORAMAS).filter((id) => !OBJETIVOS[id])).toEqual([])
  })

  // Una pieza por objetivo, nada construido de más ni de menos, los colores del tema y las medidas del pedestal.
  it.each(Object.keys(DIORAMAS))('%s no tiene problemas', (id) => {
    expect(revisarDiorama(id, DIORAMAS[id])).toEqual([])
  })

  it('un logro sin diorama no se arma: va tapado', () => {
    expect(armarDiorama({ ...logro('noa', () => false), id: 'uno_sin_diorama' }, gabinete)).toBeNull()
  })

  it('las banderas del Mercosur son las de cada país, y la que falta no se construye', () => {
    const l = logro('mercosur', (i) => i !== 2)
    const banderas = armarDiorama(l, gabinete)!.piezas.filter((p) => p.bandera)
    expect(banderas.map((p) => p.bandera)).toEqual(['/banderas/ARG.svg', '/banderas/BRA.svg', '/banderas/PRY.svg', '/banderas/URY.svg'])
    expect(banderas.map((p) => construida(p, l))).toEqual([true, true, false, true])
  })

  it('objetivoDelPais reconoce el objetivo por el país entero, por el que lo contiene o por una de sus regiones', () => {
    expect(objetivoDelPais(logro('sudamerica', () => false), 'BOL')).toBe(1)
    expect(objetivoDelPais(logro('virreinato', () => false), 'BOL')).toBe(1)
    expect(objetivoDelPais(logro('noa', () => false), 'ARG', 'AR')).toBe(0)
    expect(objetivoDelPais(logro('mercosur', () => false), 'CHL', 'CL')).toBe(-1)
  })

  it('objetivoDe reconoce el objetivo por su región', () => {
    const l = logro('mercosur', () => false)
    expect(objetivoDe(l, 'PRY')).toBe(2)
    expect(objetivoDe(l, 'CHL')).toBe(-1)
  })
})

describe('revisarDiorama', () => {
  it('avisa si falta un objetivo, si sobra tamaño o si un color no es del tema', () => {
    const problemas = revisarDiorama('plata', (l, colores) => {
      const { piezas } = DIORAMAS.plata(l, colores)
      const [primera] = piezas
      return { piezas: [{ ...primera, c: 'rojo', p: [2, 0.1, 0] }, ...piezas.filter((p) => p.o !== 1)] }
    })
    expect(problemas).toHaveLength(3)
    expect(problemas.join(' ')).toMatch(/objetivo 1 \(URY\).*color.*del centro/)
  })
})
