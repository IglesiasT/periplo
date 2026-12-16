import { paisConBandera } from './banderas'
import type { EstadoViaje, Viaje } from './types'

/** Un año de la línea de tiempo de Viajes; `anio` null junta los viajes hechos que no tienen fecha. */
export interface AnioDeViajes {
  anio: string | null
  viajes: Viaje[]
}

// Lo que se está planificando primero; lo que es solo un deseo, al final.
const ORDEN_PLANES: Record<EstadoViaje, number> = { en_curso: 0, investigando: 1, deseo: 2, hecho: 3 }

const fechaDe = (viaje: Viaje) => viaje.fecha_inicio ?? viaje.fecha_fin

/**
 * Los viajes de la pestaña, como un diario: los hechos agrupados por año, del más reciente al más viejo (los sin
 * fecha al final), y aparte los planes, que van como "próximos".
 */
export function agruparViajes(viajes: Viaje[]): { anios: AnioDeViajes[]; proximos: Viaje[] } {
  const hechos = viajes.filter((v) => v.estado === 'hecho')
    .sort((a, b) => (fechaDe(b) ?? '').localeCompare(fechaDe(a) ?? ''))
  const anios: AnioDeViajes[] = []
  for (const viaje of hechos) {
    const anio = fechaDe(viaje)?.slice(0, 4) ?? null
    const ultimo = anios.at(-1)
    if (ultimo && ultimo.anio === anio) ultimo.viajes.push(viaje)
    else anios.push({ anio, viajes: [viaje] })
  }
  const proximos = viajes.filter((v) => v.estado !== 'hecho').sort((a, b) =>
    ORDEN_PLANES[a.estado] - ORDEN_PLANES[b.estado]
    // Con fecha antes que sin fecha, y la más cercana primero.
    || (fechaDe(a) ?? '9999').localeCompare(fechaDe(b) ?? '9999')
    || a.nombre.localeCompare(b.nombre, 'es'))
  return { anios, proximos }
}

/** Los países de un viaje que tienen bandera, sin repetir y en el orden en que aparecen sus regiones. */
export function paisesDeViaje(viaje: Viaje): string[] {
  const paises = viaje.visitas.map((v) => paisConBandera([v.region, ...v.region_ancestros]))
  return [...new Set(paises.filter((p): p is string => p !== undefined))]
}
