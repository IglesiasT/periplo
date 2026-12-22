import type { Feature, FeatureCollection } from 'geojson'
import type * as maplibregl from 'maplibre-gl'
import { queHicieron } from '../../colecciones'
import type { Tema } from '../../tema'
import type { Hecho } from '../../types'

/** Un rombo, para no confundirlos con las fotos, que son círculos: lleno si estuve en esa provincia, hueco si no. */
export const ROMBO_LLENO = 'personaje-lleno'
export const ROMBO_HUECO = 'personaje-hueco'

const LADO = 18
const DENSIDAD = 2

/** Qué lugar es, para juntar en un punto todo lo que pasó en las mismas coordenadas. */
export const lugarDe = ({ lat, lon }: Pick<Hecho, 'lat' | 'lon'>): string => `${lat},${lon}`

// Lugares a menos de esto (en píxeles) van en un solo rombo, hasta el zoom en el que ya no se juntan más.
const DISTANCIA_GRUPO = 20
export const ZOOM_SIN_GRUPOS = 10
// Los que recién se separan de tan cerca son de una misma ciudad (Gotinga y su cementerio): su rombo se lee como un solo
// lugar, sin tener que acercarse.
const ZOOM_CIUDAD = 8
// El mapa entero mide esto a zoom 0.
const LADO_MUNDO = 512
const SEPARADOR = '|'

interface Lugar {
  clave: string
  hechos: Hecho[]
  /** En el mapa entero de 1×1 (Mercator). */
  x: number
  y: number
}

/** Los lugares, del que más tiene para contar al que menos: el primero de un grupo es el que le da su posición. */
function lugaresDe(hechos: Hecho[]): Lugar[] {
  const lugares = new Map<string, Lugar>()
  for (const hecho of hechos) {
    const clave = lugarDe(hecho)
    const lugar = lugares.get(clave)
    if (lugar) lugar.hechos.push(hecho)
    else {
      const seno = Math.sin((hecho.lat * Math.PI) / 180)
      const y = 0.5 - Math.log((1 + seno) / (1 - seno)) / (4 * Math.PI)
      lugares.set(clave, { clave, hechos: [hecho], x: hecho.lon / 360 + 0.5, y })
    }
  }
  return [...lugares.values()].sort((a, b) => b.hechos.length - a.hechos.length)
}

function agrupar(lugares: Lugar[], zoom: number): Lugar[][] {
  const distancia = zoom >= ZOOM_SIN_GRUPOS ? 0 : DISTANCIA_GRUPO / (LADO_MUNDO * 2 ** zoom)
  const grupos: Lugar[][] = []
  for (const lugar of lugares) {
    const cerca = grupos.find(([centro]) => Math.hypot(centro.x - lugar.x, centro.y - lugar.y) < distancia)
    if (cerca) cerca.push(lugar)
    else grupos.push([lugar])
  }
  return grupos
}

/** "Gauss", "Gauss · Riemann" o "Borges y 2 más". Un hecho que no es de nadie lleva el nombre del lugar. */
export function rotuloDe(hechos: Hecho[]): string {
  const nombres = queHicieron(hechos).flatMap(({ nombre }) => nombre ?? [])
  if (nombres.length === 0) return hechos[0].lugar
  return nombres.length > 2 ? `${nombres[0]} y ${nombres.length - 1} más` : nombres.join(' · ')
}

/** Los rombos de cada zoom, con el rótulo de quiénes están ahí. Los lugares cercanos se juntan acá y no con el
 *  `cluster` de MapLibre, que no sabe armar "Gauss · Riemann" sin repetir nombres: cada rombo dice en qué zoom va
 *  (`zoom`), y la capa muestra los del suyo. */
export function personajesComoGeoJSON(hechos: Hecho[]): FeatureCollection {
  const lugares = lugaresDe(hechos)
  const porZoom = Array.from({ length: ZOOM_SIN_GRUPOS + 1 }, (_, zoom) => agrupar(lugares, zoom))
  return {
    type: 'FeatureCollection',
    features: porZoom.flatMap((grupos, zoom) => grupos.map((grupo): Feature => {
      const suyos = grupo.flatMap((l) => l.hechos)
      // El primer zoom en el que alguno de los suyos ya va en otro rombo.
      const abre = porZoom.findIndex((otros, z) => z > zoom && !otros.some((o) => grupo.every((l) => o.includes(l))))
      return {
        type: 'Feature',
        properties: {
          zoom, lugares: grupo.map((l) => l.clave).join(SEPARADOR), rotulo: rotuloDe(suyos),
          visitada: suyos.some((h) => h.visitada), cantidad: suyos.length, 
          // Hasta dónde acercarse para separarlo; sin esto, es un solo lugar.
          ...(abre !== -1 && abre < ZOOM_CIUDAD ? { abre } : {}),
        },
        geometry: { type: 'Point', coordinates: [suyos[0].lon, suyos[0].lat] },
      }
    })),
  }
}

/** Los hechos de un rombo, a partir de su propiedad `lugares`. */
export function hechosDelRombo(lugares: string, hechos: Hecho[] = []): Hecho[] {
  const claves = lugares.split(SEPARADOR)
  return claves.flatMap((clave) => hechos.filter((h) => lugarDe(h) === clave))
}

/** Dibuja los dos rombos con los colores del tema: MapLibre no tiene capas con esa forma. */
export function agregarRombos(map: maplibregl.Map, { mapa }: Tema) {
  for (const [id, relleno, borde] of [[ROMBO_LLENO, mapa.personaje, mapa.halo], [ROMBO_HUECO, mapa.halo, mapa.personaje]]) {
    const lienzo = document.createElement('canvas')
    lienzo.width = lienzo.height = LADO * DENSIDAD
    const ctx = lienzo.getContext('2d')!
    ctx.scale(DENSIDAD, DENSIDAD)
    ctx.beginPath()
    for (const [x, y] of [[LADO / 2, 2], [LADO - 2, LADO / 2], [LADO / 2, LADO - 2], [2, LADO / 2]]) ctx.lineTo(x, y)
    ctx.closePath()
    ctx.fillStyle = relleno
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = borde
    ctx.stroke()
    map.addImage(id, ctx.getImageData(0, 0, lienzo.width, lienzo.height), { pixelRatio: DENSIDAD })
  }
}
