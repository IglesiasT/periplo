import * as THREE from 'three'
import type { Constructor, Pieza } from '../piezas'
import { cilindro, esfera, PI, pieza } from '../piezas'

// Los continentes sobre el globo: centro y tamaño en grados [lat, lon, alto, ancho].
const CONTINENTES: Record<string, [number, number, number, number]> = {
  Sudamérica: [-15, -60, 32, 30], Norteamérica: [45, -100, 40, 50], Europa: [52, 15, 20, 30],
  África: [5, 20, 50, 40], Asia: [48, 90, 40, 70], Oceanía: [-25, 135, 22, 34],
}

/** Un globo de escritorio que gira; cada continente pisado se pinta. */
export const continentes: Constructor = (L, { diorama: D, madera }) => {
  const P: Pieza[] = [
    pieza(cilindro(0.22, 0.3, 0.08, 16), madera, [0, 0.04, 0], 'escena'),
    pieza(cilindro(0.03, 0.04, 0.22, 8), D.blanco, [0, 0.19, 0], 'escena', undefined, { metal: true }),
    pieza(esfera(0.4, 40, 24), D.agua, [0, 0.72, 0], 'escena', undefined, { gira: true, suave: true }),
    pieza(new THREE.TorusGeometry(0.46, 0.012, 6, 48), D.blanco, [0, 0.72, 0], 'escena', [0, PI / 2, 0.41], { metal: true, gira: true }),
  ]
  const rad = PI / 180
  L.objetivos.forEach((objetivo, o) => {
    const lugar = CONTINENTES[objetivo.nombre]
    if (!lugar) return
    const [lat, lon, alto, ancho] = lugar
    const g = esfera(0.408, 10, 6, (lon - ancho / 2 + 180) * rad, ancho * rad, (90 - lat - alto / 2) * rad, alto * rad)
    P.push(pieza(g, D.acento, [0, 0.72, 0], o, undefined, { gira: true, suave: true }))
  })
  return { piezas: P }
}
