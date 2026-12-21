import { useMemo, useSyncExternalStore } from 'react'
import type { Coleccion } from '../types'
import { useColecciones } from './consultas'

/** Lo que se elige en el chip Personajes. Se guarda en el navegador. */
export interface PreferenciaPersonajes {
  /** Los puntos sobre el mapa: apagados hasta que se los pide. */
  enMapa: boolean
  /** Ids de las colecciones que no se quieren ver en ningún lado. Las ocultas y no las elegidas: así una colección
   *  nueva aparece sola. */
  ocultas: string[]
}

export const CLAVE = 'periplo.personajes'
const POR_DEFECTO: PreferenciaPersonajes = { enMapa: false, ocultas: [] }

/** Lo guardado puede ser de otra versión: lo que no tiene la forma de siempre vuelve al valor por defecto. */
export function leerPreferencia(texto: string | null): PreferenciaPersonajes {
  try {
    const { enMapa, ocultas } = { ...POR_DEFECTO, ...JSON.parse(texto ?? '{}') }
    return {
      enMapa: enMapa === true,
      ocultas: Array.isArray(ocultas) ? ocultas.filter((id): id is string => typeof id === 'string') : [],
    }
  } catch {
    return POR_DEFECTO
  }
}

function leerGuardada(): PreferenciaPersonajes {
  try {
    return leerPreferencia(localStorage.getItem(CLAVE))
  } catch {
    return POR_DEFECTO
  }
}

// Afuera de React porque la usan el mapa, la ficha, la época y Números, que no están uno adentro del otro.
let actual: PreferenciaPersonajes | null = null
const oyentes = new Set<() => void>()

const obtener = () => (actual ??= leerGuardada())

function suscribir(oyente: () => void) {
  oyentes.add(oyente)
  return () => { oyentes.delete(oyente) }
}

function cambiar(parcial: Partial<PreferenciaPersonajes>) {
  actual = { ...obtener(), ...parcial }
  try {
    localStorage.setItem(CLAVE, JSON.stringify(actual))
  } catch {
    // Sin almacenamiento dura hasta recargar.
  }
  for (const oyente of oyentes) oyente()
}

export const usePreferenciaPersonajes = () => ({ ...useSyncExternalStore(suscribir, obtener), cambiar })

const NINGUNA: Coleccion[] = []

/** Las colecciones que se quieren ver. Vacío mientras cargan. */
export function useColeccionesVisibles(): Coleccion[] {
  const { data } = useColecciones()
  const { ocultas } = usePreferenciaPersonajes()
  return useMemo(() => data?.filter((c) => !ocultas.includes(c.id)) ?? NINGUNA, [data, ocultas])
}
