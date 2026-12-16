import type * as maplibregl from 'maplibre-gl'
import { ANCHO_HALO, SOURCES } from './estilo'
import { sinMovimiento } from './tinta'

// Medio ciclo: lo que tarda el halo en ensancharse, y otro tanto en volver (ms).
const MEDIO_CICLO = 2800
const ANCHO_INSPIRADO = ANCHO_HALO + 5

const halos = SOURCES.map((source) => `${source}-resaltada-halo`)

/**
 * El viaje elegido respira: el halo de papel de su resaltado se ensancha y se angosta, muy despacio. MapLibre hace el
 * tránsito (`line-width-transition`): acá solo se le da el valor nuevo cada medio ciclo, sin calcular cuadro por
 * cuadro. Con la pestaña oculta no cambia nada, y con prefers-reduced-motion no respira. Devuelve cómo frenarlo,
 * que deja el halo en su ancho de siempre.
 */
export function respirar(map: maplibregl.Map): () => void {
  if (sinMovimiento()) return () => {}
  const fijar = (ancho: number, duration: number) => {
    for (const capa of halos) {
      if (!map.getLayer(capa)) continue
      map.setPaintProperty(capa, 'line-width-transition', { duration, delay: 0 })
      map.setPaintProperty(capa, 'line-width', ancho)
    }
  }
  let inspirado = false
  const paso = () => {
    if (document.hidden) return
    inspirado = !inspirado
    fijar(inspirado ? ANCHO_INSPIRADO : ANCHO_HALO, MEDIO_CICLO)
  }
  paso()
  const reloj = setInterval(paso, MEDIO_CICLO)
  return () => {
    clearInterval(reloj)
    // Si el mapa ya se borró (otro tema), no hay halo que devolver.
    try {
      fijar(ANCHO_HALO, 0)
    } catch { /* el mapa ya no está */ }
  }
}
