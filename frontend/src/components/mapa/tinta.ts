import type * as maplibregl from 'maplibre-gl'
import type { EstadoRegion, EstadosRegiones } from '../../types'
import { aplicarFeatureState } from './aplicar'

// Lo que entra al mapa como tinta: lo visitado. Un deseo es solo un contorno y no se celebra.
const PINTADOS: (EstadoRegion | undefined)[] = ['visitada', 'hogar']

// Cada región arranca un poco después que la anterior, como si se fueran pintando a mano; sin pasar de RETRASO_MAXIMO,
// para que cerrar un viaje grande no se haga eterno. Más de MAXIMAS regiones a la vez se pintan sin animar.
const ESCALON = 90
const RETRASO_MAXIMO = 1200
const MAXIMAS = 80
const APARICION = 700
const PULSO = 1100

/** Las regiones que pasaron a pintarse entre un estado y otro, en el orden en que llegaron. */
export function regionesNuevas(antes: EstadosRegiones, despues: EstadosRegiones): string[] {
  return Object.entries(despues)
    .filter(([codigo, estado]) => PINTADOS.includes(estado) && !PINTADOS.includes(antes[codigo]))
    .map(([codigo]) => codigo)
}

export const sinMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

const salir = (t: number) => 1 - (1 - t) ** 3

/**
 * Hace entrar las regiones como tinta: el relleno aparece y un contorno late y se apaga (ver capaTinta en estilo.ts).
 * Devuelve cómo cortarla: cortar deja las regiones pintadas del todo.
 */
export function entintar(map: maplibregl.Map, codigos: string[]): () => void {
  const animadas = codigos.slice(0, MAXIMAS)
  if (animadas.length === 0) return () => {}
  const retraso = (i: number) => Math.min(i * ESCALON, RETRASO_MAXIMO)
  for (const codigo of animadas) aplicarFeatureState(map, codigo, { aparicion: 0, pulso: 0 })

  let cuadro = 0
  const inicio = performance.now()
  // Con la pestaña en segundo plano no hay cuadros: al tiempo que debía durar, se termina igual y queda pintado.
  const respaldo = setTimeout(() => terminar(), retraso(animadas.length - 1) + Math.max(APARICION, PULSO) + 300)
  const terminar = () => {
    cancelAnimationFrame(cuadro)
    clearTimeout(respaldo)
    try {
      for (const codigo of animadas) aplicarFeatureState(map, codigo, { aparicion: null, pulso: null })
    } catch {
      // Se cortó porque el mapa se fue (otro tema, otra pantalla): ya no hay nada que dejar pintado.
    }
  }
  const paso = (ahora: number) => {
    let quedan = false
    animadas.forEach((codigo, i) => {
      const transcurrido = ahora - inicio - retraso(i)
      if (transcurrido < 0) {
        quedan = true
        return
      }
      const aparicion = salir(Math.min(transcurrido / APARICION, 1))
      const pulso = Math.max(1 - transcurrido / PULSO, 0)
      if (pulso > 0) quedan = true
      aplicarFeatureState(map, codigo, { aparicion, pulso: transcurrido < PULSO ? pulso : null })
    })
    if (quedan) cuadro = requestAnimationFrame(paso)
    else terminar()
  }
  cuadro = requestAnimationFrame(paso)
  return terminar
}
