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

/** El código de su provincia, que es la que nombra `region_nombre`: un hecho de Buenos Aires está en una comuna. */
export const provinciaDe = ({ region, ancestros }: Pick<Hecho, 'region' | 'ancestros'>): string =>
  ancestros.length > 1 ? ancestros[ancestros.length - 2] : region

/** Lo que hizo ahí, para "estuviste en X, donde…". Una obra o una curiosidad no dicen que haya estado: La peste
 *  transcurre en Orán y los puentes de Königsberg los resolvió Euler desde San Petersburgo. */
const DONDE: Partial<Record<TipoHecho, string>> = {
  nacimiento: 'nació', estudio: 'estudió', vivio: 'vivió', trabajo: 'trabajó', muerte: 'murió', tumba: 'está su tumba',
}

export interface Cruce {
  persona: string
  /** Las provincias donde estuvimos los dos; vacío si todavía no me la crucé. */
  lugares: { codigo: string; nombre: string; donde: string }[]
}

/** Con quién me crucé: todas las personas, con las provincias que visité donde también estuvo. Primero las que más. */
export function crucesDe(colecciones: Coleccion[]): Cruce[] {
  const porPersona = new Map<string, Map<string, { nombre: string; tipos: Set<TipoHecho> }>>()
  for (const hecho of colecciones.flatMap((c) => c.hechos)) {
    if (hecho.persona === null) continue
    const lugares = porPersona.get(hecho.persona) ?? new Map()
    porPersona.set(hecho.persona, lugares)
    if (!hecho.visitada || !DONDE[hecho.tipo]) continue
    const codigo = provinciaDe(hecho)
    const lugar = lugares.get(codigo) ?? { nombre: hecho.region_nombre, tipos: new Set<TipoHecho>() }
    lugares.set(codigo, lugar)
    lugar.tipos.add(hecho.tipo)
  }
  return [...porPersona].map(([persona, lugares]) => ({
    persona,
    lugares: [...lugares].map(([codigo, { nombre, tipos }]) => ({
      codigo, nombre,
      // En el orden de DONDE, que es el de una vida.
      donde: enumerar((Object.keys(DONDE) as TipoHecho[]).filter((t) => tipos.has(t)).map((t) => DONDE[t]!)),
    })),
  })).sort((a, b) => b.lugares.length - a.lugares.length || a.persona.localeCompare(b.persona, 'es'))
}

export const contarCruces = (cruces: Cruce[]): number => cruces.filter((c) => c.lugares.length > 0).length

/** ["nació", "vivió", "murió"] → "nació, vivió y murió". */
function enumerar(partes: string[]): string {
  return partes.length < 2 ? partes.join('') : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`
}

/** Los años que cuenta el mapa de `anio`: hasta el siguiente que tiene mapa, sin incluirlo. Entre 1815 y 1878 no hay
 *  ninguno, y Riemann vivió entero en ese hueco. `hasta` es null en el último: sigue hasta hoy. */
export function tramoDe(anio: number, anios: number[]): { desde: number; hasta: number | null } {
  const siguiente = anios.find((a) => a > anio)
  return { desde: anio, hasta: siguiente === undefined ? null : siguiente - 1 }
}

export const rotuloTramo = ({ desde, hasta }: ReturnType<typeof tramoDe>): string =>
  hasta === null ? `Desde ${formatearAnio(desde)}`
    : hasta === desde ? `En ${formatearAnio(desde)}` : `Entre ${formatearAnio(desde)} y ${formatearAnio(hasta)}`

/** Los hechos que tocan algún año del tramo. */
export function hechosEnTramo(hechos: Hecho[], { desde, hasta }: ReturnType<typeof tramoDe>): Hecho[] {
  return hechos.filter((h) => (h.hasta ?? h.desde) >= desde && (hasta === null || h.desde <= hasta))
}

/** Quién andaba por dónde: cada persona con sus lugares, en orden. Una tumba no es andar. */
export function andaban(hechos: Hecho[]): { persona: string; lugares: string[] }[] {
  const porPersona = new Map<string, Set<string>>()
  for (const h of [...hechos].sort((a, b) => a.desde - b.desde)) {
    if (h.persona === null || h.tipo === 'tumba' || !DONDE[h.tipo]) continue
    porPersona.set(h.persona, (porPersona.get(h.persona) ?? new Set()).add(h.lugar))
  }
  return [...porPersona].map(([persona, lugares]) => ({ persona, lugares: [...lugares] }))
}

/** Quiénes están en unos lugares y qué hicieron ahí, en pocas palabras: primero la persona de la que más se cuenta, y al
 *  final lo que no es de nadie. Una obra o una curiosidad no dicen que haya estado, así que van solo si no hay más. */
export function queHicieron(hechos: Hecho[]): { nombre: string | null; que: string }[] {
  const grupos = new Map<string | null, Hecho[]>()
  for (const hecho of hechos) grupos.set(hecho.persona, [...(grupos.get(hecho.persona) ?? []), hecho])
  return [...grupos]
    .sort(([a, suyosA], [b, suyosB]) => Number(a === null) - Number(b === null) || suyosB.length - suyosA.length)
    .map(([, suyos]) => {
      const tipos = new Set(suyos.map((h) => h.tipo))
      const estuvo = (Object.keys(DONDE) as TipoHecho[]).filter((t) => tipos.has(t)).map((t) => DONDE[t]!)
      return { nombre: suyos[0].corto, que: enumerar(estuvo.length ? estuvo : [...tipos].map((t) => ETIQUETAS_HECHO[t])) }
    })
}
