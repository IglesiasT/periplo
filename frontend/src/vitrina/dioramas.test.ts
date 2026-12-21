import { describe, expect, it } from 'vitest'
import { gabinete } from '../tema/atlas'
import type { Logro } from '../types'
import { armarDiorama, DIORAMAS } from './dioramas'
import { construida, objetivoDe, objetivoDelPais } from './piezas'

// Los objetivos de cada logro con diorama, como los manda el backend (mapa/logros.py): la región que los cumple.
const OBJETIVOS: Record<string, string[]> = {
  plata: ['AR-C', 'URY'],
  mercosur: ['ARG', 'BRA', 'PRY', 'URY'],
  noa: ['AR-Y', 'AR-A', 'AR-T', 'AR-K', 'AR-F', 'AR-G'],
  litoral: ['AR-S', 'AR-E', 'AR-W', 'AR-N'],
  cuyo: ['AR-M', 'AR-J', 'AR-D'],
  jurisdicciones: ['AR-A', 'AR-B', 'AR-C', 'AR-D', 'AR-E', 'AR-F', 'AR-G', 'AR-H', 'AR-J', 'AR-K', 'AR-L', 'AR-M',
    'AR-N', 'AR-P', 'AR-Q', 'AR-R', 'AR-S', 'AR-T', 'AR-U', 'AR-V', 'AR-W', 'AR-X', 'AR-Y', 'AR-Z'],
  continentes: ['Sudamérica', 'Norteamérica', 'Europa', 'África', 'Asia', 'Oceanía'],
  qhapaq_nan: ['COL', 'ECU', 'PER', 'BOL', 'CHL', 'ARG'],
  patagonia: ['AR-Q', 'AR-R', 'AR-U', 'AR-Z', 'AR-V'],
  bosforo: ['TR-34', 'TR-34'],
  // Se cumplen con regiones de cada país, no con el país entero.
  virreinato: ['AR-A', 'BO-B', 'BR-RS', 'CL-AN', 'PY-1', 'PE-PUN', 'UY-AR'],
  sudamerica: ['ARG', 'BOL', 'BRA', 'CHL', 'COL', 'ECU', 'GUY', 'PRY', 'PER', 'SUR', 'URY', 'VEN'],
  pacto_de_varsovia: ['RUS', 'POL', 'DE-BE', 'CZE', 'HUN', 'ROU', 'BGR', 'ALB'],
  campania_libertadora: ['AR-M', 'AR-J', 'CL-RM', 'CL-ML', 'CL-VS', 'PE-ICA', 'PER-591', 'EC-G'],
  ruta_de_la_seda: ['CN-SN', 'CN-GS', 'CN-XJ', 'UZ-SA', 'UZ-BU', 'TM-M', 'IR-30', 'IRN-3216', 'IQ-BG', 'SY-HL', 'TR-34'],
  asiria: ['CY-01', 'EG-ALX', 'IQ-AN', 'IR-05', 'IL-D', 'JO-AJ', 'LB-AS', 'PS-GZZ', 'SY-DI', 'TR-01'],
}

function logro(id: string, cumplidos: (i: number) => boolean): Logro {
  // Los continentes se reconocen por el nombre; el resto, por su primera región.
  const objetivos = OBJETIVOS[id].map((codigo, i) => ({ nombre: codigo, regiones: [codigo], contenedoras: [], cumplido: cumplidos(i) }))
  const hechos = objetivos.filter((o) => o.cumplido).length
  return { id, nombre: id, descripcion: '', cumplidos: hechos, total: objetivos.length, completo: hechos === objetivos.length, objetivos }
}

describe('los dioramas', () => {
  it('cada uno tiene la lista de sus objetivos en este test', () => {
    expect(Object.keys(DIORAMAS).sort()).toEqual(Object.keys(OBJETIVOS).sort())
  })

  it.each(Object.keys(OBJETIVOS))('%s tiene al menos una pieza por objetivo', (id) => {
    const { piezas } = armarDiorama(logro(id, () => false), gabinete)!
    OBJETIVOS[id].forEach((_, i) => expect(piezas.some((p) => p.o === i), `objetivo ${i}`).toBe(true))
  })

  it.each(Object.keys(OBJETIVOS))('%s: sin nada cumplido solo se construye la escenografía', (id) => {
    const l = logro(id, () => false)
    const { piezas } = armarDiorama(l, gabinete)!
    expect(piezas.filter((p) => construida(p, l)).every((p) => p.o === 'escena')).toBe(true)
  })

  it.each(Object.keys(OBJETIVOS))('%s: completo, está todo construido', (id) => {
    const l = logro(id, () => true)
    const { piezas } = armarDiorama(l, gabinete)!
    expect(piezas.every((p) => construida(p, l))).toBe(true)
  })

  it('un logro sin diorama no se arma: va tapado', () => {
    expect(armarDiorama({ ...logro('noa', () => false), id: 'roma' }, gabinete)).toBeNull()
  })

  it('las banderas del Mercosur son las de cada país, y la que falta no se construye', () => {
    const l = logro('mercosur', (i) => i !== 2)
    const banderas = armarDiorama(l, gabinete)!.piezas.filter((p) => p.bandera)
    expect(banderas.map((p) => p.bandera)).toEqual(['/banderas/ARG.svg', '/banderas/BRA.svg', '/banderas/PRY.svg', '/banderas/URY.svg'])
    expect(banderas.map((p) => construida(p, l))).toEqual([true, true, false, true])
  })

  it('objetivoDelPais reconoce el objetivo por el país entero o por una de sus regiones', () => {
    expect(objetivoDelPais(logro('virreinato', () => false), 'BOL', 'BO')).toBe(1)
    expect(objetivoDelPais(logro('sudamerica', () => false), 'BOL', 'BO')).toBe(1)
    expect(objetivoDelPais(logro('mercosur', () => false), 'CHL', 'CL')).toBe(-1)
  })

  it('objetivoDe reconoce el objetivo por su región', () => {
    const l = logro('mercosur', () => false)
    expect(objetivoDe(l, 'PRY')).toBe(2)
    expect(objetivoDe(l, 'CHL')).toBe(-1)
  })
})
