import { describe, expect, it } from 'vitest'
import { anotarRespuesta, encuadresParaLlevar, estadoCopia, regionesParaLlevar, sobrantes } from './copia'
import { regionesDe, SIN_SELECCION } from './seleccion'
import type { Logro, Viaje, Visita } from './types'

const visita = (region: string, region_ancestros: string[]) => ({ region, region_ancestros }) as Visita
const norte = { id: 1, visitas: [visita('AR-A', ['ARG']), visita('AR-38094', ['AR-Y', 'ARG'])] } as Viaje
const vacio = { id: 2, visitas: [] as Visita[] } as Viaje
const logro = {
  id: 'x', objetivos: [{ nombre: 'Salta', regiones: ['AR-A'], contenedoras: ['ARG'], cumplido: true }],
} as unknown as Logro

describe('lo que se guarda para ver sin conexión', () => {
  it('las regiones visitadas con lo que las contiene, las marcadas y las que tienen ficha, una vez cada una', () => {
    const regiones = regionesParaLlevar({
      viajes: [norte, vacio], sueltas: [visita('DE-NI', ['DEU'])],
      marcas: [{ codigo: 'AR-B', nombre: '', nivel: 'provincia', estado: 'hogar' }, { codigo: 'ARG', nombre: '', nivel: 'pais', estado: 'visitada' }],
      fichas: [{ codigo: 'PER', nombre: '', actualizada: '' }],
    })
    expect(regiones.toSorted()).toEqual(['AR-38094', 'AR-A', 'AR-B', 'AR-Y', 'ARG', 'DE-NI', 'DEU', 'PER'])
  })

  // La copia se busca por el cuerpo del pedido: si no fuera el mismo, sin conexión el mapa no se movería.
  it('los encuadres son los mismos que pide la app al elegir cada cosa', () => {
    const encuadres = encuadresParaLlevar({ viajes: [norte, vacio], logros: [logro] }, ['AR-A'])
    expect(encuadres).toContainEqual(regionesDe({ ...SIN_SELECCION, viaje: 1 }, [norte]))
    expect(encuadres).toContainEqual(regionesDe({ ...SIN_SELECCION, pestania: 'logros', logro: 'x' }, [], [logro]))
    expect(encuadres).toContainEqual(regionesDe({ ...SIN_SELECCION, region: 'AR-A' }))
    expect(encuadres).not.toContainEqual([])
  })
})

it('se sabe si lo que se ve es de la copia, hasta que la compu vuelve a contestar', () => {
  anotarRespuesta(new Response('[]', { headers: { 'X-Periplo-Copia': '2026-12-28T10:00:00.000Z' } }))
  expect(estadoCopia().de).toBe('2026-12-28T10:00:00.000Z')
  // Algo que no estaba guardado no quiere decir que la compu haya vuelto.
  anotarRespuesta(new Response('{}', { status: 504 }))
  expect(estadoCopia().de).toBe('2026-12-28T10:00:00.000Z')
  anotarRespuesta(new Response('[]'))
  expect(estadoCopia().de).toBeNull()
})

it('de lo guardado sobran las fotos borradas y las regiones que ya no están en el diario', () => {
  const base = 'https://compu.ejemplo.ts.net'
  const guardadas = [
    '/api/viajes/', '/api/historia/1815/', '/api/regiones/AR-A/', '/api/regiones/ATA%2B00%3F/', '/api/regiones/DEU/',
    '/media/fotos/miniaturas/a.jpg', '/media/fotos/miniaturas/borrada.jpg', '/banderas/ARG.svg',
  ].map((ruta) => base + ruta)
  expect(sobrantes(guardadas, [{ miniatura: '/media/fotos/miniaturas/a.jpg' }, { miniatura: null }], ['AR-A', 'ATA+00?']))
    .toEqual([`${base}/api/regiones/DEU/`, `${base}/media/fotos/miniaturas/borrada.jpg`])
})
