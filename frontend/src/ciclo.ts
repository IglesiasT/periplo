import type { Aviso } from './conflictos'
import type { DatosVisita, Visita } from './types'

/** Qué hacer al clickear una región en modo edición. */
export type Accion =
  | { tipo: 'crear'; datos: DatosVisita }
  | { tipo: 'actualizar'; id: number; datos: Partial<DatosVisita> }
  | { tipo: 'borrar'; id: number }
  | { tipo: 'bloqueada'; motivo: string }

/**
 * Cada click avanza un paso: sin marcar → visitada → deseo → sin marcar.
 * Las visitas que vienen de Notion no se tocan.
 */
export function siguientePaso(viajeId: number, visitas: Visita[], codigo: string): Accion {
  const visita = visitas.find((v) => v.region === codigo)
  if (!visita) {
    return { tipo: 'crear', datos: { viaje: viajeId, region: codigo, realizada: true } }
  }
  if (visita.desde_notion) {
    return { tipo: 'bloqueada', motivo: `${visita.region_nombre} viene de Notion: corregila desde su ficha.` }
  }
  return visita.realizada
    ? { tipo: 'actualizar', id: visita.id, datos: { realizada: false } }
    : { tipo: 'borrar', id: visita.id }
}

/**
 * Qué preguntar antes de dar ese paso, o null si no se pierde nada. Bajar a deseo un lugar visitado pierde que se fue en
 * ese viaje. Lo marcado recién (`recien`) no pregunta: para dejar un deseo hay que pasar por visitada.
 */
export function avisoDePaso(viaje: string, visitas: Visita[], accion: Accion, recien: boolean): Aviso | null {
  if (accion.tipo !== 'actualizar' || accion.datos.realizada !== false || recien) return null
  const nombre = visitas.find((v) => v.id === accion.id)?.region_nombre ?? 'Esta región'
  return {
    titulo: `¿Pasar ${nombre} a deseo?`,
    mensaje: `Se pierde que fuiste ahí en "${viaje}". Un click más la quita del viaje.`,
    aceptar: 'Pasar a deseo',
  }
}
