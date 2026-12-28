import type { Constructor, Pieza } from '../piezas'
import { cilindro, objetivoDe, PI, pieza } from '../piezas'

/** Seis cerros de colores, uno por provincia, entre cardones. */
export const noa: Constructor = (L, { diorama: D }) => {
  const P: Pieza[] = [pieza(cilindro(0.7, 0.74, 0.06, 24), D.tierra, [0, 0.03, 0], 'escena')]
  const capas = [D.techo, D.ocre, D.salvia, D.acento, D.malva, D.arena]
  ;['AR-Y', 'AR-A', 'AR-T', 'AR-K', 'AR-F', 'AR-G'].forEach((codigo, i) => {
    const o = objetivoDe(L, codigo)
    const a = (i / 6) * PI * 2 + 0.3, x = Math.cos(a) * 0.4, z = Math.sin(a) * 0.4
    const alto = 0.32 + (i % 3) * 0.08, base = 0.2, h = alto / 4
    for (let k = 0; k < 4; k++) {
      const abajo = base * (1 - k / 4), arriba = base * (1 - (k + 1) / 4) + 0.02
      P.push(pieza(cilindro(arriba, abajo, h, 7), capas[(i + k) % capas.length], [x, 0.06 + h * k + h / 2, z], o, [0, i, 0]))
    }
  })
  ;([[0.05, -0.05], [-0.12, 0.12], [0.14, 0.18]] as const).forEach(([x, z]) => {
    P.push(pieza(cilindro(0.025, 0.025, 0.2, 6), D.vegetacion, [x, 0.16, z], 'escena'))
    P.push(pieza(cilindro(0.015, 0.015, 0.08, 6), D.vegetacion, [x + 0.04, 0.17, z], 'escena', [0, 0, -0.5]))
  })
  return { piezas: P }
}
