import { describe, expect, it, vi } from 'vitest'
import { agruparViajes, paisesDeViaje } from './diario'
import type { Viaje, Visita } from './types'

vi.mock('./banderasDisponibles', () => ({ BANDERAS: new Set(['ARG', 'CHL']) }))

const viaje = (id: number, estado: Viaje['estado'], fecha: string | null, visitas: Partial<Visita>[] = []): Viaje => ({
  id, nombre: `V${id}`, estado, fecha_inicio: fecha, fecha_fin: null, notion_id: null, notas: '',
  visitas: visitas.map((v, i) => ({
    id: i, viaje: id, region: '', region_nombre: '', region_nivel: 'provincia', region_ancestros: [], realizada: true,
    desde_notion: false, ...v,
  })),
})

describe('agruparViajes', () => {
  it('agrupa los hechos por año, del más reciente al más viejo, con los sin fecha al final', () => {
    const { anios } = agruparViajes([
      viaje(1, 'hecho', '2025-03-01'), viaje(2, 'hecho', null), viaje(3, 'hecho', '2026-05-01'),
      viaje(4, 'hecho', '2026-11-01'),
    ])
    expect(anios.map((a) => [a.anio, a.viajes.map((v) => v.id)])).toEqual([
      ['2026', [4, 3]], ['2025', [1]], [null, [2]],
    ])
  })

  it('los planes van aparte: lo que se planifica antes que los deseos, y lo más cercano primero', () => {
    const { anios, proximos } = agruparViajes([
      viaje(1, 'deseo', null), viaje(2, 'en_curso', '2027-02-01'), viaje(3, 'deseo', '2027-01-01'),
      viaje(4, 'investigando', null),
    ])
    expect(anios).toEqual([])
    expect(proximos.map((v) => v.id)).toEqual([2, 4, 3, 1])
  })
})

describe('paisesDeViaje', () => {
  it('sube de cada región a su país, sin repetir', () => {
    const v = viaje(1, 'hecho', null, [
      { region: 'AR-A', region_ancestros: ['ARG'] }, { region: 'AR-66028', region_ancestros: ['AR-A', 'ARG'] },
      { region: 'CHL' }, { region: 'XXX' },
    ])
    expect(paisesDeViaje(v)).toEqual(['ARG', 'CHL'])
  })
})
