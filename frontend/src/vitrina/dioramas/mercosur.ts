import * as THREE from 'three'
import type { Constructor, Pieza } from '../piezas'
import { bandera, caja, cilindro, cono, objetivoDe, PI, pieza } from '../piezas'

/** Los cuatro firmantes del Tratado de Asunción: un obelisco con su bandera cada uno, y el tratado en el medio. */
export const mercosur: Constructor = (L, { diorama: D }) => {
  const P: Pieza[] = [pieza(cilindro(0.62, 0.66, 0.05, 24), D.muroSombra, [0, 0.025, 0], 'escena')]
  P.push(pieza(caja(0.3, 0.12, 0.22), D.muro, [0, 0.11, 0], 'escena'))
  P.push(pieza(caja(0.13, 0.015, 0.17), D.muro, [-0.065, 0.18, 0], 'escena', [0, 0, 0.18]))
  P.push(pieza(caja(0.13, 0.015, 0.17), D.muro, [0.065, 0.18, 0], 'escena', [0, 0, -0.18]))
  ;['ARG', 'BRA', 'PRY', 'URY'].forEach((codigo, i) => {
    const o = objetivoDe(L, codigo)
    const a = PI / 4 + i * (PI / 2), x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42
    P.push(pieza(caja(0.1, 0.06, 0.1), D.muroSombra, [x, 0.08, z], o))
    P.push(pieza(cilindro(0.035, 0.05, 0.55, 4), D.muro, [x, 0.38, z], o, [0, PI / 4, 0]))
    P.push(pieza(cono(0.036, 0.07, 4), D.blanco, [x, 0.69, z], o, [0, PI / 4, 0], { metal: true }))
    // La bandera de verdad, que flamea; la que falta queda solo en su contorno.
    const tela = new THREE.PlaneGeometry(0.24, 0.16, 14, 4)
    tela.translate(0.12, 0, 0)
    P.push(pieza(tela, D.blanco, [x + 0.03, 0.58, z], o, undefined, { bandera: bandera(codigo) }))
  })
  return { piezas: P }
}
