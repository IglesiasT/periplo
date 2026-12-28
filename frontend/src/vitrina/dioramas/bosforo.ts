import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, esfera, PI, pieza, suelo } from '../piezas'

/** Una mezquita con sus minaretes en Europa, casas y la Torre de la Doncella en Asia; el puente, con las dos. */
export const bosforo: Constructor = (L, { diorama: D }) => {
  const [europea, asiatica] = [0, 1].map((i) => (i < L.objetivos.length ? i : -1))
  const P: Pieza[] = [suelo(D.tierra), pieza(caja(0.36, 0.02, 1.5), D.agua, [0, 0.065, 0], 'escena', [0, 0.35, 0])]
  P.push(pieza(caja(0.36, 0.14, 0.32), D.muro, [-0.42, 0.13, -0.05], europea))
  P.push(pieza(esfera(0.14, 14, 8, 0, PI * 2, 0, PI / 2), D.muroSombra, [-0.42, 0.2, -0.05], europea))
  ;([[-0.62, -0.25], [-0.22, -0.25], [-0.62, 0.15], [-0.22, 0.15]] as const).forEach(([x, z]) => {
    P.push(pieza(cilindro(0.018, 0.022, 0.42, 8), D.muro, [x, 0.27, z], europea))
    P.push(pieza(cono(0.024, 0.08, 8), D.cielo, [x, 0.52, z], europea))
  })
  ;([[0.4, -0.3, 0.12], [0.55, -0.05, 0.16], [0.38, 0.2, 0.1], [0.58, 0.32, 0.13]] as const).forEach(([x, z, h], i) => {
    P.push(pieza(caja(0.13, h, 0.12), i % 2 ? D.muroSombra : D.muro, [x, 0.06 + h / 2, z], asiatica))
    P.push(pieza(cono(0.1, 0.06, 4), D.techo, [x, 0.06 + h + 0.03, z], asiatica, [0, PI / 4, 0]))
  })
  P.push(pieza(cilindro(0.04, 0.04, 0.12, 8), D.muro, [0.14, 0.13, 0.45], asiatica))
  P.push(pieza(cono(0.045, 0.07, 8), D.cielo, [0.14, 0.225, 0.45], asiatica))
  P.push(pieza(caja(0.04, 0.4, 0.04), D.roca, [-0.25, 0.25, -0.55], 'todos'))
  P.push(pieza(caja(0.04, 0.4, 0.04), D.roca, [0.3, 0.25, -0.35], 'todos'))
  P.push(pieza(caja(0.62, 0.025, 0.07), D.acento, [0.025, 0.24, -0.45], 'todos', [0, 0.35, 0]))
  return { piezas: P }
}
