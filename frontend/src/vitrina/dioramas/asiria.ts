import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, PI, pieza, suelo } from '../piezas'

/** Un zigurat escalonado entre palmeras: cada nivel, la escalinata y cada palmera son un país del imperio. */
export const asiria: Constructor = (L, { diorama: D, madera }) => {
  const de = (i: number) => (i < L.objetivos.length ? i : -1)
  const P: Pieza[] = [suelo(D.arena)]
  let y = 0.06
  ;([[0.62, 0.14], [0.46, 0.13], [0.31, 0.12], [0.18, 0.1]] as const).forEach(([ancho, alto], i) => {
    P.push(pieza(caja(ancho, alto, ancho), i % 2 ? D.arena : D.ocre, [0, y + alto / 2, -0.05], de(i)))
    y += alto
  })
  P.push(pieza(caja(0.1, 0.08, 0.1), D.acento, [0, y + 0.04, -0.05], de(4)))
  P.push(pieza(caja(0.08, 0.02, 0.32), D.muroSombra, [0, 0.2, 0.38], de(5), [-0.75, 0, 0]))
  ;([[-0.55, 0.3], [0.55, 0.28], [-0.4, 0.5], [0.45, -0.45]] as const).forEach(([x, z], k) => {
    P.push(pieza(cilindro(0.015, 0.02, 0.32, 5), madera, [x, 0.22, z], de(6 + k)))
    for (let j = 0; j < 5; j++) {
      const a = j * 1.26
      P.push(pieza(cono(0.03, 0.17, 3), D.vegetacion, [x + Math.cos(a) * 0.07, 0.38, z + Math.sin(a) * 0.07], de(6 + k),
        [PI / 2 - 0.5, 0, a + PI / 2]))
    }
  })
  return { piezas: P }
}
