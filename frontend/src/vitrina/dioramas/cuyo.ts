import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, esfera, objetivoDe, PI, pieza, suelo } from '../piezas'

/** El desierto al pie de los Andes: el Aconcagua y los viñedos, el Hongo de Ischigualasto y las sierras puntanas. */
export const cuyo: Constructor = (L, { diorama: D, madera }) => {
  const [mendoza, sanJuan, sanLuis] = ['AR-M', 'AR-J', 'AR-D'].map((c) => objetivoDe(L, c))
  const P: Pieza[] = [suelo(D.arena)]
  const y = 0.06
  // La cordillera al fondo, de escenografía.
  ;([[-0.05, -0.58, 0.3], [0.22, -0.56, 0.26], [0.45, -0.45, 0.22], [-0.55, -0.4, 0.24]] as const).forEach(([x, z, h]) => {
    P.push(pieza(cono(0.16, h, 5), D.roca, [x, y + h / 2, z], 'escena', [0, x * 4, 0]))
    P.push(pieza(cono(0.06, h * 0.3, 5), D.nieve, [x, y + h * 0.85, z], 'escena', [0, x * 4, 0]))
  })
  // Mendoza: el Aconcagua, el más alto, y los viñedos con su bodega.
  P.push(pieza(cono(0.22, 0.56, 6), D.roca, [-0.32, y + 0.28, -0.28], mendoza, [0, 0.4, 0]))
  P.push(pieza(cono(0.09, 0.2, 6), D.nieve, [-0.32, y + 0.46, -0.28], mendoza, [0, 0.4, 0]))
  for (let k = 0; k < 5; k++) P.push(pieza(caja(0.32, 0.035, 0.022), D.vegetacion, [-0.32, y + 0.0175, 0.08 + k * 0.06], mendoza))
  P.push(pieza(caja(0.12, 0.07, 0.08), D.muro, [-0.32, y + 0.035, 0.45], mendoza))
  P.push(pieza(cono(0.1, 0.05, 4), D.techo, [-0.32, y + 0.095, 0.45], mendoza, [0, PI / 4, 0]))
  P.push(pieza(cilindro(0.025, 0.025, 0.06, 10), madera, [-0.2, y + 0.03, 0.47], mendoza, [PI / 2, 0, 0]))
  // San Juan: el Hongo de Ischigualasto y las barrancas del Valle de la Luna.
  P.push(pieza(cilindro(0.028, 0.045, 0.14, 7), D.ocre, [0.26, y + 0.07, -0.06], sanJuan))
  P.push(pieza(cilindro(0.075, 0.06, 0.05, 7), D.techo, [0.26, y + 0.165, -0.06], sanJuan, [0, 0, 0.12]))
  ;([[0.44, -0.12, 0.1], [0.38, 0.06, 0.07]] as const).forEach(([x, z, h]) => {
    P.push(pieza(caja(0.14, h, 0.1), D.ocre, [x, y + h / 2, z], sanJuan, [0, 0.4, 0]))
    P.push(pieza(caja(0.14, 0.02, 0.1), D.techo, [x, y + h + 0.01, z], sanJuan, [0, 0.4, 0]))
  })
  // San Luis: las sierras redondeadas y el lago del Potrero de los Funes.
  ;([[0.18, 0.36, 0.11], [0.36, 0.3, 0.09], [0.32, 0.5, 0.08]] as const).forEach(([x, z, r]) => {
    P.push(pieza(esfera(r, 10, 6, 0, PI * 2, 0, PI / 2).scale(1.4, 0.8, 1), D.salvia, [x, y, z], sanLuis, [0, 0, 0], { suave: true }))
  })
  P.push(pieza(cilindro(0.08, 0.08, 0.01, 18), D.agua, [0.12, y + 0.005, 0.54], sanLuis))
  return { piezas: P }
}
