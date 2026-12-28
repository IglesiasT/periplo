import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, objetivoDe, PI, pieza, suelo } from '../piezas'

/** El Lanín, Bariloche, una ballena en Chubut, el Fitz Roy con su glaciar y el faro del fin del mundo. */
export const patagonia: Constructor = (L, { diorama: D, madera }) => {
  const [neuquen, rioNegro, chubut, santaCruz, fuego] = ['AR-Q', 'AR-R', 'AR-U', 'AR-Z', 'AR-V'].map((c) => objetivoDe(L, c))
  const P: Pieza[] = [suelo(D.tierra), pieza(cilindro(0.42, 0.42, 0.02, 20), D.agua, [0.08, 0.065, 0.22], 'escena')]
  P.push(pieza(cono(0.24, 0.5, 9), D.roca, [-0.45, 0.31, -0.3], neuquen), pieza(cono(0.09, 0.19, 9), D.nieve, [-0.45, 0.47, -0.3], neuquen))
  P.push(pieza(caja(0.13, 0.08, 0.1), madera, [-0.35, 0.1, 0.32], rioNegro))
  P.push(pieza(cono(0.11, 0.09, 4), D.acento, [-0.35, 0.185, 0.32], rioNegro, [0, PI / 4, 0]))
  ;([[-0.52, 0.18], [-0.48, 0.45], [-0.2, 0.5]] as const).forEach(([x, z]) => P.push(pieza(cono(0.05, 0.2, 6), D.vegetacion, [x, 0.16, z], rioNegro)))
  P.push(pieza(caja(0.18, 0.03, 0.06), D.cielo, [0.15, 0.09, 0.25], chubut, [0, 0.4, 0]))
  P.push(pieza(cono(0.05, 0.08, 3), D.cielo, [0.27, 0.12, 0.3], chubut, [0, 0, -1.2]))
  ;([[0.05, -0.4, 0.62], [0.22, -0.3, 0.48], [-0.12, -0.28, 0.42], [0.36, -0.45, 0.38]] as const).forEach(([x, z, h]) => {
    P.push(pieza(cono(0.1, h, 4), D.roca, [x, 0.06 + h / 2, z], santaCruz, [0, x * 5, 0]))
    P.push(pieza(cono(0.035, h * 0.3, 4), D.nieve, [x, 0.06 + h * 0.85, z], santaCruz, [0, x * 5, 0]))
  })
  P.push(pieza(caja(0.3, 0.06, 0.12), D.hielo, [0.2, 0.09, -0.12], santaCruz, [0, -0.3, 0]))
  P.push(pieza(cilindro(0.08, 0.1, 0.06, 7), D.roca, [0.52, 0.09, 0.42], fuego))
  P.push(pieza(cilindro(0.03, 0.035, 0.2, 10), D.muro, [0.52, 0.22, 0.42], fuego))
  P.push(pieza(cilindro(0.036, 0.036, 0.05, 10), D.acento, [0.52, 0.22, 0.42], fuego))
  P.push(pieza(cono(0.04, 0.05, 10), D.roca, [0.52, 0.345, 0.42], fuego))
  return { piezas: P }
}
