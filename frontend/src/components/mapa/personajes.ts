import type { FeatureCollection } from 'geojson'
import type * as maplibregl from 'maplibre-gl'
import type { Tema } from '../../tema'
import type { Hecho } from '../../types'

/** Un rombo, para no confundirlos con las fotos, que son círculos: lleno si estuve en esa provincia, hueco si no. */
export const ROMBO_LLENO = 'personaje-lleno'
export const ROMBO_HUECO = 'personaje-hueco'

const LADO = 18
const DENSIDAD = 2

/** Qué lugar es, para juntar en un punto todo lo que pasó en las mismas coordenadas. */
export const lugarDe = ({ lat, lon }: Pick<Hecho, 'lat' | 'lon'>): string => `${lat},${lon}`

/** Un punto por lugar. */
export function personajesComoGeoJSON(hechos: Hecho[]): FeatureCollection {
  const lugares = new Map<string, Hecho>()
  for (const hecho of hechos) if (!lugares.has(lugarDe(hecho))) lugares.set(lugarDe(hecho), hecho)
  return {
    type: 'FeatureCollection',
    features: [...lugares].map(([lugar, { lon, lat, visitada }]) => ({
      type: 'Feature', properties: { lugar, visitada }, geometry: { type: 'Point', coordinates: [lon, lat] },
    })),
  }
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
