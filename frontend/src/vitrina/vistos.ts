/*
 * Lo que ya se vio en la vitrina, para construir con una animación solo lo nuevo: un objetivo que un viaje cumplió
 * desde la última vez, o un logro que se completó. Se guarda en el navegador, como los borradores.
 */
import type { Logro } from '../types'

/** Por logro, los objetivos que ya se vieron cumplidos; `SELLADO` marca que ya se lo vio completo. */
export type Vistos = Record<string, string[]>

const CLAVE = 'periplo.vitrina.vistos'
export const SELLADO = '★'

export interface Novedades {
  /** Índices de los objetivos que se cumplieron desde la última visita. */
  objetivos: Set<number>
  /** El logro se completó desde la última visita: el pedestal pasa a latón. */
  sellado: boolean
}

export function novedadesDe(logro: Logro, vistos: Vistos): Novedades {
  const antes = new Set(vistos[logro.id] ?? [])
  const objetivos = new Set<number>()
  logro.objetivos.forEach((objetivo, i) => {
    if (objetivo.cumplido && !antes.has(objetivo.nombre)) objetivos.add(i)
  })
  return { objetivos, sellado: logro.completo && !antes.has(SELLADO) }
}

/** Lo que queda visto después de mirar estos logros. Un objetivo que dejó de cumplirse se olvida: si vuelve, se anima. */
export function vistosDe(logros: Logro[]): Vistos {
  return Object.fromEntries(logros.map((logro) => [
    logro.id,
    [...logro.objetivos.filter((o) => o.cumplido).map((o) => o.nombre), ...(logro.completo ? [SELLADO] : [])],
  ]))
}

export function leerVistos(): Vistos {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? '{}')
    if (!guardado || typeof guardado !== 'object') return {}
    // Lo que no tiene la forma de siempre se olvida: a lo sumo, se vuelve a animar.
    return Object.fromEntries(Object.entries(guardado).filter((par): par is [string, string[]] => Array.isArray(par[1])))
  } catch {
    return {}
  }
}

export function guardarVistos(vistos: Vistos) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(vistos))
  } catch {
    // Sin almacenamiento (modo privado lleno) la próxima vez se vuelve a animar: no es grave.
  }
}
