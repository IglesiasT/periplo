import type * as maplibregl from 'maplibre-gl'
import { MEDIA_HOJA } from '../../hoja'
import type { Estadisticas } from '../../types'

// La vista se guarda en la URL (#zoom/lat/lon): al recargar no se pierde y se puede compartir un enlace a una zona.
// No se usa la opción `hash` de MapLibre porque map.remove() borra el hash, y StrictMode desmonta y vuelve
// a montar el componente en desarrollo: el segundo mapa arrancaba siempre en la vista inicial.
export const VISTA_INICIAL = { center: [-20, 10] as [number, number], zoom: 1.5 }

/** null si el hash no es una posición válida: con una latitud imposible MapLibre tira una excepción. */
export function leerVista(hash: string): typeof VISTA_INICIAL | null {
  const partes = hash.slice(1).split('/')
  if (partes.length !== 3 || partes.some((parte) => parte === '')) return null
  const [zoom, lat, lon] = partes.map(Number)
  if (![zoom, lat, lon].every(Number.isFinite) || zoom < 0 || Math.abs(lat) > 90) return null
  return { center: [lon, lat], zoom }
}

export const vistaDesdeHash = () => leerVista(window.location.hash)

const escribirVista = (map: maplibregl.Map) => {
  const { lat, lng } = map.getCenter()
  return `#${map.getZoom().toFixed(2)}/${lat.toFixed(4)}/${lng.toFixed(4)}`
}

export const guardarVistaEnHash = (map: maplibregl.Map) => window.history.replaceState(null, '', escribirVista(map))

// Dónde arrancó el mapa en el celular la última vez (ver paisDeArranque): la próxima arranca ahí de entrada, sin
// esperar los datos, que con la compu apagada tardan unos segundos. Puede no haber localStorage: arranca en la de siempre.
const CLAVE_ARRANQUE = 'periplo.arranque'

export function guardarArranque(map: maplibregl.Map) {
  try {
    localStorage.setItem(CLAVE_ARRANQUE, escribirVista(map))
  } catch { /* sin almacenamiento */ }
}

/** La vista de la URL; si no trae, la de arranque. */
export function vistaInicial(celular: boolean): typeof VISTA_INICIAL {
  const enlace = vistaDesdeHash()
  if (enlace || !celular) return enlace ?? VISTA_INICIAL
  try {
    return leerVista(localStorage.getItem(CLAVE_ARRANQUE) ?? '') ?? VISTA_INICIAL
  } catch {
    return VISTA_INICIAL
  }
}

export interface Encuadre {
  /** [oeste, sur, este, norte], en grados. */
  limites: [number, number, number, number]
  /** Distingue dos pedidos del mismo lugar: volver a elegir el mismo viaje vuelve a acercar. */
  vez: number
  /** Dónde arranca el mapa, no adónde va: sin animación y con aire alrededor. */
  arranque?: boolean
}

// Al elegir un viaje, un logro o una ficha, el mapa se acerca a sus regiones, hasta este zoom como mucho
// (un departamento chico no queda pegado a los bordes).
export const ZOOM_MAXIMO_ENCUADRE = 8
export const ZOOM_MAXIMO_ARRANQUE = 5

// Lo que tapa el panel, que flota sobre el mapa: su ancho más su margen, los mismos de index.css. Es el padding del
// mapa: el centro y los encuadres quedan en la parte que se ve. Plegado es una cartela chica arriba y no tapa nada.
export const MARGEN_PANEL = 376

// En el celular, lo que tapan abajo la hoja cerrada y los chips. Con la hoja abierta es la mitad de la pantalla.
const PIE_CELULAR = 128

/** Lo que tapa el panel, como padding del mapa: a la izquierda en la compu, abajo en el celular. La hoja entera cuenta
 *  como media: tapa casi todo, y al bajarla el mapa ya está donde tiene que estar. */
export function margenDelPanel({ celular, plegado, alto }: { celular: boolean; plegado: boolean; alto: number }) {
  const margen = { left: 0, top: 0, right: 0, bottom: 0 }
  if (celular) return { ...margen, bottom: plegado ? PIE_CELULAR : Math.round(alto * MEDIA_HOJA) }
  return { ...margen, left: plegado ? 0 : MARGEN_PANEL }
}

/** Dónde arranca el mapa en el celular, donde el mundo entero no entra: el país del que más provincias conozco. */
export function paisDeArranque(paises: Estadisticas['paises']): string | null {
  return paises.reduce<Estadisticas['paises'][number] | null>(
    (mejor, pais) => (mejor && mejor.provincias_visitadas >= pais.provincias_visitadas ? mejor : pais), null,
  )?.codigo ?? null
}

// Margen alrededor de lo encuadrado: deja lugar al selector de época arriba y a los controles.
// Acotado al tamaño del mapa, porque con un margen más grande que el lienzo MapLibre no se mueve.
export function margenEncuadre(map: maplibregl.Map, celular = false) {
  // En el celular los mandos están abajo, adentro del padding del mapa.
  if (celular) return { top: 24, bottom: 24, left: 24, right: 24 }
  const { clientWidth: ancho, clientHeight: alto } = map.getContainer()
  return {
    top: Math.min(90, alto * 0.2), bottom: Math.min(40, alto * 0.1),
    left: Math.min(40, ancho * 0.1), right: Math.min(60, ancho * 0.1),
  }
}
