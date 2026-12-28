import * as THREE from 'three'
import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, PI, pieza, suelo } from '../piezas'

const RADIO = 0.72

/** El suelo ondula y sube hacia el fondo; en el borde vuelve al ras del zócalo. */
function altura(x: number, z: number) {
  const borde = 1 - Math.min(1, Math.hypot(x, z) / RADIO) ** 4
  return 0.062 + borde * (0.05 - 0.07 * z + 0.02 * Math.sin(x * 7 + z * 4))
}

/** El terreno: un disco con la forma de `altura`, apoyado en el suelo. */
function terreno() {
  const g = new THREE.RingGeometry(0.001, RADIO, 36, 9).rotateX(-PI / 2)
  const v = g.attributes.position
  for (let i = 0; i < v.count; i++) v.setY(i, altura(v.getX(i), v.getZ(i)))
  g.computeVertexNormals()
  return g
}

/**
 * Un campo de estelas de hormigón, en memoria de las víctimas del nazismo. Sigue al Monumento a los judíos
 * de Europa asesinados, en Berlín: losas macizas y sin nombres, en una grilla con pasillos, sobre un suelo que ondula.
 * Hay una por país. Con el logro completo crecen unos árboles en el borde.
 */
export const tercer_reich: Constructor = (L, { diorama: D, madera }) => {
  const P: Pieza[] = [suelo(D.roca), pieza(terreno(), D.roca, [0, 0, 0], 'escena', undefined, { suave: true })]
  // Un lugar por objetivo, los de la grilla más cercanos al centro: con 21, cinco por cinco sin las esquinas. Si son
  // más, la grilla se achica para entrar en el suelo.
  const total = L.objetivos.length, lugares: [number, number][] = []
  for (let f = -total; f <= total; f++) for (let c = -total; c <= total; c++) lugares.push([c, f])
  const grilla = lugares.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)).slice(0, total)
  const paso = Math.min(0.265, 0.6 / Math.max(1, ...grilla.map((l) => Math.hypot(...l))))
  // Va girada: así las losas de atrás asoman entre las de adelante y los pasillos corren en diagonal.
  const GIRO = 0.4, cos = Math.cos(GIRO) * paso, sen = Math.sin(GIRO) * paso
  const estelas = grilla.map(([c, f]) => [c * cos + f * sen, f * cos - c * sen]).sort((a, b) => b[1] - a[1])
  estelas.forEach(([x, z], o) => {
    // Bajas adelante y altas atrás; una de cada tres, apenas inclinada.
    const y = altura(x, z) - 0.02, alto = 0.32 - 0.26 * z + 0.025 * Math.sin(o * 2.4)
    const chueca = o % 3 === 1 ? 0.045 * Math.cos(o * 2) : 0
    P.push(pieza(caja(paso * 0.56, alto, paso * 0.3).translate(0, alto / 2, 0), D.muroSombra, [x, y, z], o, [chueca / 2, GIRO, chueca]))
  })
  // Los árboles: el tronco y la copa en tres matas.
  for (const [x, z, alto, r] of [[-0.55, -0.38, 0.6, 0.12], [0.18, -0.64, 0.66, 0.13], [0.62, -0.18, 0.46, 0.1]]) {
    const y = altura(x, z) - 0.01
    P.push(pieza(cilindro(0.014, 0.026, alto, 5), madera, [x, y + alto / 2, z], 'todos'))
    for (const [dx, dy, dz, e] of [[-0.6, 0, 0.1, 0.85], [0.6, 0.15, 0, 0.9], [0, 0.85, -0.1, 1]]) {
      P.push(pieza(new THREE.IcosahedronGeometry(r * e, 0), D.vegetacion, [x + dx * r, y + alto + dy * r, z + dz * r], 'todos', [dx, dy, 0]))
    }
  }
  return { piezas: P }
}
