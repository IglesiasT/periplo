import type { Constructor, Pieza } from '../piezas'
import { cilindro, pieza } from '../piezas'

/** Las Islas del Atlántico Sur son argentinas en todos los niveles del mapa, y también acá. */
const ISLAS_DEL_ATLANTICO_SUR: [number, number] = [-59.2, -51.7]

// Dónde va cada jurisdicción en el mapa de las 24: la capital, en lon/lat.
const CAPITALES: Record<string, [number, number]> = {
  'AR-Y': [-65.6, -23.2], 'AR-A': [-65.4, -24.8], 'AR-P': [-59.5, -25], 'AR-H': [-60.5, -26.4],
  'AR-N': [-54.6, -27], 'AR-T': [-65.2, -26.9], 'AR-K': [-66.5, -27.8], 'AR-G': [-63.5, -27.8],
  'AR-W': [-58, -28.7], 'AR-F': [-67.2, -29.6], 'AR-S': [-60.7, -30.5], 'AR-J': [-68.8, -31],
  'AR-X': [-64, -31.8], 'AR-E': [-59.3, -32], 'AR-D': [-66.3, -33.6], 'AR-M': [-68.8, -34.6],
  'AR-C': [-58.4, -34.6], 'AR-B': [-60.5, -36.6], 'AR-L': [-65.5, -37], 'AR-Q': [-70, -38.6],
  'AR-R': [-66.5, -40.2], 'AR-U': [-68.5, -43.8], 'AR-Z': [-70, -48.8], 'AR-V': [-67.7, -54.2],
}

/** El mapa en relieve, parado como un atril: cada jurisdicción es un prisma en su lugar; las conocidas, más altas. */
export const jurisdicciones: Constructor = (L, { diorama: D }) => {
  const escala = 0.046
  const enMapa = ([lon, lat]: [number, number]) => [(lon + 63.5) * escala, -(lat + 38.5) * escala] as const
  const P: Pieza[] = [pieza(cilindro(0.78, 0.8, 0.05, 32), D.agua, [0, 0.025, 0], 'escena')]
  L.objetivos.forEach((objetivo, o) => {
    const capital = CAPITALES[objetivo.regiones[0]]
    if (!capital) return
    const [x, z] = enMapa(capital)
    const radio = objetivo.regiones[0] === 'AR-C' ? 0.03 : 0.066
    const alto = objetivo.cumplido ? 0.16 : 0.1
    P.push(pieza(cilindro(radio, radio, alto, 6), D.tierra, [x, 0.05 + alto / 2, z], o))
    P.push(pieza(cilindro(radio * 0.98, radio * 0.98, 0.02, 6), D.acento, [x, 0.05 + alto + 0.01, z], o))
  })
  const [x, z] = enMapa(ISLAS_DEL_ATLANTICO_SUR)
  P.push(pieza(cilindro(0.04, 0.045, 0.06, 6), D.tierra, [x, 0.08, z], 'escena'))
  return { piezas: P, inclinar: 1 }
}
