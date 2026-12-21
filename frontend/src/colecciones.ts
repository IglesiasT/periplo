import { formatearAnio } from './historia'
import type { Coleccion, Hecho, TipoHecho } from './types'

export const ETIQUETAS_HECHO: Record<TipoHecho, string> = {
  nacimiento: 'nacimiento',
  muerte: 'muerte',
  tumba: 'tumba',
  vivio: 'vivió acá',
  estudio: 'estudios',
  trabajo: 'trabajo',
  obra: 'obra',
  curiosidad: 'curiosidad',
}

export interface GrupoDeHechos {
  /** El nombre de la persona; null junta los hechos que no son de nadie en particular. */
  persona: string | null
  hechos: Hecho[]
}

/** Lo que pasó en una región o en algo que está adentro, por persona. Cada una en orden, y la que llegó primero va
 *  antes; lo que no es de nadie, al final. */
export function hechosDeRegion(codigo: string, colecciones: Coleccion[]): GrupoDeHechos[] {
  const grupos = new Map<string | null, Hecho[]>()
  const hechos = colecciones.flatMap((c) => c.hechos)
    .filter((h) => h.region === codigo || h.ancestros.includes(codigo))
    .sort((a, b) => a.desde - b.desde)
  for (const hecho of hechos) grupos.set(hecho.persona, [...(grupos.get(hecho.persona) ?? []), hecho])
  return [...grupos].map(([persona, suyos]) => ({ persona, hechos: suyos }))
    .sort((a, b) => Number(a.persona === null) - Number(b.persona === null))
}

/** El artículo que citan todos los hechos del grupo, para enlazarlo una sola vez; null si cada uno cita el suyo. */
export function fuenteComun({ persona, hechos }: GrupoDeHechos): string | null {
  return persona !== null && hechos.every((h) => h.fuente === hechos[0].fuente) ? hechos[0].fuente : null
}

/** "1777" o "1807 – 1855". */
export function aniosDeHecho({ desde, hasta }: Pick<Hecho, 'desde' | 'hasta'>): string {
  return hasta === null || hasta === desde ? formatearAnio(desde) : `${formatearAnio(desde)} – ${formatearAnio(hasta)}`
}
