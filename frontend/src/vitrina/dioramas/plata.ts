import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, PI, pieza } from '../piezas'

/** El Cabildo y el Obelisco de un lado; el faro y la muralla de Colonia del otro; un barco cruzando. */
export const plata: Constructor = (L, { diorama: D, madera }) => {
  const [argentina, uruguaya] = [0, 1].map((i) => (i < L.objetivos.length ? i : -1))
  const P: Pieza[] = [pieza(caja(0.5, 0.05, 1.5), D.agua, [0, 0.025, 0], 'escena')]
  P.push(pieza(caja(0.5, 0.06, 1.3), D.tierra, [-0.5, 0.03, 0], argentina))
  P.push(pieza(caja(0.34, 0.16, 0.12), D.muro, [-0.5, 0.14, -0.2], argentina))
  P.push(pieza(caja(0.08, 0.14, 0.08), D.muro, [-0.5, 0.29, -0.2], argentina))
  P.push(pieza(cono(0.065, 0.08, 4), D.acento, [-0.5, 0.4, -0.2], argentina, [0, PI / 4, 0]))
  P.push(pieza(cilindro(0.012, 0.04, 0.5, 4), D.muro, [-0.45, 0.31, 0.25], argentina))
  ;([[-0.62, 0.15, 0.1], [-0.38, 0.1, 0.42], [-0.65, 0.2, 0.45], [-0.36, 0.12, 0.05]] as const).forEach(([x, h, z], i) => {
    P.push(pieza(caja(0.12, h, 0.12), i % 2 ? D.muroSombra : D.muro, [x, 0.06 + h / 2, z], argentina))
    P.push(pieza(cono(0.1, 0.07, 4), D.techo, [x, 0.06 + h + 0.035, z], argentina, [0, PI / 4, 0]))
  })
  P.push(pieza(caja(0.5, 0.06, 1.3), D.tierra, [0.5, 0.03, 0], uruguaya))
  P.push(pieza(cilindro(0.05, 0.065, 0.42, 10), D.muro, [0.5, 0.27, 0.1], uruguaya))
  P.push(pieza(cilindro(0.067, 0.067, 0.05, 10), D.acento, [0.5, 0.31, 0.1], uruguaya))
  P.push(pieza(cilindro(0.045, 0.045, 0.06, 10), D.blanco, [0.5, 0.51, 0.1], uruguaya, undefined, { metal: true }))
  P.push(pieza(caja(0.06, 0.09, 0.6), D.muroSombra, [0.3, 0.105, -0.15], uruguaya))
  P.push(pieza(caja(0.18, 0.12, 0.14), D.muro, [0.55, 0.12, -0.35], uruguaya))
  P.push(pieza(caja(0.2, 0.025, 0.16), D.techo, [0.55, 0.19, -0.35], uruguaya))
  P.push(pieza(caja(0.07, 0.04, 0.2), madera, [0.02, 0.07, 0.3], 'escena'))
  P.push(pieza(cono(0.07, 0.18, 3), D.muro, [0.02, 0.18, 0.3], 'escena', [0, PI / 2, 0]))
  return { piezas: P }
}
