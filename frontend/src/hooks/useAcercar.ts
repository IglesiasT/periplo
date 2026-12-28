import { useMemo, useState } from 'react'
import { type Encuadre, vistaDesdeHash } from '../components/mapa/vista'
import { regionesDe, type Seleccion } from '../seleccion'
import type { Logro, Viaje } from '../types'
import { useEncuadre } from './consultas'

/**
 * Adónde acercar el mapa. Se fija al elegir algo, no se recalcula con cada cambio: marcar regiones en
 * modo edición cambia las visitas del viaje y no tiene que mover el mapa.
 */
export function useAcercar(
  seleccion: Seleccion, viajes: Viaje[] | undefined, logros: Logro[] | undefined,
  /** Dónde arranca el mapa si no hay nada elegido; null = en la vista de siempre, undefined = todavía no se sabe. */
  arranque: string | null | undefined,
) {
  const [destino, setDestino] = useState<{ codigos: string[]; vez: number; arranque?: boolean } | null>(null)
  const irA = (codigos: string[]) => {
    if (codigos.length) setDestino({ codigos, vez: Date.now() })
  }

  // Un enlace sin posición: se acerca a lo elegido en cuanto llegan los datos, o si no hay nada, a donde arranca.
  const [porAcercar, setPorAcercar] = useState(() => vistaDesdeHash() === null)
  if (porAcercar && viajes && logros) {
    const elegidas = regionesDe(seleccion, viajes, logros)
    if (elegidas.length || arranque !== undefined) {
      setPorAcercar(false)
      if (elegidas.length) setDestino({ codigos: elegidas, vez: 0 })
      else if (arranque) setDestino({ codigos: [arranque], vez: 0, arranque: true })
    }
  }

  const limites = useEncuadre(destino?.codigos ?? null).data?.limites
  const encuadre = useMemo<Encuadre | undefined>(
    () => (limites && destino ? { limites, vez: destino.vez, arranque: destino.arranque } : undefined),
    [limites, destino],
  )

  return { encuadre, irA }
}
