import * as THREE from 'three'
import type { Constructor, Pieza } from '../piezas'
import { cilindro, cono, esfera, PI, pieza, suelo } from '../piezas'

const BASE = 0.06, ESCALON = 0.108, HONDO = 0.15
/** La terraza `k`: su borde de adelante, que se curva hacia atrás, el de atrás y el radio que la corta a los lados. */
const borde = (k: number, x: number) => 0.67 - k * HONDO - 0.95 * x * x
const fondo = (k: number, x: number) => -0.74 + k * 0.055 + 0.4 * x * x
const RADIO = [0.72, 0.7, 0.69, 0.68, 0.64, 0.54]

/** Una terraza de la loma, maciza desde el suelo: se busca su contorno girando alrededor de un punto de la cima. */
function terraza(k: number, alto: number) {
  const puntos: THREE.Vector2[] = []
  for (let i = 0; i < 48; i++) {
    const t = (i / 48) * 2 * PI, x = Math.cos(t), z = Math.sin(t)
    let r = 0
    while (Math.hypot(r * x, r * z - 0.3) < RADIO[k] && r * z - 0.3 < borde(k, r * x) && r * z - 0.3 > fondo(k, r * x)) r += 0.004
    puntos.push(new THREE.Vector2(r * x, -(r * z - 0.3)))
  }
  return new THREE.ExtrudeGeometry(new THREE.Shape(puntos), { depth: alto, bevelEnabled: false }).rotateX(-PI / 2)
}

/**
 * El campamento otomano frente a Viena, en 1683: una ciudad de carpas redondas que sube por una loma en terrazas, una
 * por país. El camino del medio lleva al pabellón del gran visir, que se levanta con el Imperio completo.
 */
export const otomano: Constructor = (L, { diorama: D }) => {
  const P: Pieza[] = [suelo(D.tierra)]
  for (let k = 1; k <= 5; k++) P.push(pieza(terraza(k, ESCALON * k), D.salvia, [0, BASE, 0], 'escena'))
  // El camino, una rampa derecha hasta la cima.
  const perfil = new THREE.Shape([[-0.7, 0], [0.13, 0], [0.13, ESCALON * 5 + 0.004], [-0.67 + HONDO * 5, ESCALON * 5 + 0.004]].map(([u, v]) => new THREE.Vector2(u, v)))
  P.push(pieza(new THREE.ExtrudeGeometry(perfil, { depth: 0.1, bevelEnabled: false }).rotateY(PI / 2), D.arena, [-0.05, BASE, 0], 'escena'))

  /** Una carpa redonda: las paredes, que se abren abajo, el techo en punta y la entrada, un triángulo oscuro. */
  const carpa = ([x, y, z]: Pieza['p'], r: number, alto: number, lona: string, o: Pieza['o'], techo = lona) => {
    const pared = alto * 0.36
    P.push(pieza(cilindro(r * 0.86, r, pared, 8), lona, [x, y + pared / 2, z], o, [0, PI / 8, 0]))
    P.push(pieza(cono(r * 1.08, alto - pared, 8), techo, [x, y + (alto + pared) / 2, z], o, [0, PI / 8, 0]))
    const puerta = new THREE.Shape([[-r * 0.34, 0], [r * 0.34, 0], [0, pared * 0.95]].map(([u, v]) => new THREE.Vector2(u, v)))
    P.push(pieza(new THREE.ExtrudeGeometry(puerta, { depth: 0.006, bevelEnabled: false }), D.roca, [x, y, z + r * 0.925], o, [-Math.atan((r * 0.13) / pared), 0, 0]))
  }

  // Las carpas, repartidas entre las terrazas: chicas adelante y más altas atrás, mitad a cada lado del camino.
  const filas = [{ peso: 10, x0: 0.12, x1: 0.58 }, { peso: 8, x0: 0.18, x1: 0.6 }, { peso: 8, x0: 0.12, x1: 0.56 }, { peso: 8, x0: 0.18, x1: 0.58 }, { peso: 8, x0: 0.12, x1: 0.52 }]
  const lonas = [D.acento, D.blanco, D.ocre, D.cielo, D.techo, D.malva]
  const largo = filas.reduce((n, { peso }) => n + peso, 0), total = L.objetivos.length
  let o = 0, hasta = 0
  filas.forEach(({ peso, x0, x1 }, k) => {
    hasta += peso
    const cuantas = Math.round((hasta / largo) * total) - o, izquierda = Math.ceil(cuantas / 2)
    for (let i = 0; i < cuantas; i++, o++) {
      const lado = i < izquierda ? -1 : 1, n = lado < 0 ? izquierda : cuantas - izquierda, j = lado < 0 ? i : i - izquierda
      const x = lado * (x0 + (n > 1 ? ((x1 - x0) * j) / (n - 1) : 0))
      const z = k ? borde(k, x) - HONDO / 2 : Math.sqrt(0.64 * 0.64 - x * x)
      carpa([x, BASE + ESCALON * k, z], 0.053 + k * 0.003, 0.12 + k * 0.013, lonas[(j + k * 2 + (lado > 0 ? 3 : 0)) % lonas.length], o)
    }
  })

  // Del otro lado de la loma, el bosque.
  for (const [k, x] of [[0, -0.36], [0, -0.12], [0, 0.2], [1, 0.04], [1, 0.38], [2, -0.26], [2, 0.2], [3, -0.34], [3, 0.02], [3, 0.36]]) {
    const alto = 0.2 - k * 0.015
    P.push(pieza(cono(0.05, alto, 6), D.vegetacion, [x, BASE + ESCALON * k + alto / 2, fondo(k + 1, x) - 0.03], 'escena'))
  }

  // El pabellón del gran visir: tres carpas unidas, la del medio más alta, con sus bolas doradas.
  const cima = BASE + ESCALON * 5, Z = -0.29
  for (const [x, r, alto] of [[0, 0.15, 0.34], [-0.22, 0.1, 0.23], [0.22, 0.1, 0.23]]) {
    carpa([x, cima, Z], r, alto, D.acento, 'todos', D.ocre)
    P.push(pieza(esfera(0.016, 8, 6), D.acento, [x, cima + alto + 0.008, Z], 'todos', undefined, { metal: true }))
  }
  // Los tugh, estandartes de cola de caballo: uno a cada lado del pabellón.
  for (const [x, y, z] of [[-0.37, cima, -0.27], [0.37, cima, -0.27]]) {
    P.push(pieza(cilindro(0.007, 0.007, 0.26, 6), D.ocre, [x, y + 0.13, z], 'todos'))
    P.push(pieza(cono(0.026, 0.12, 6), D.roca, [x, y + 0.19, z], 'todos'))
    P.push(pieza(esfera(0.016, 8, 6), D.acento, [x, y + 0.268, z], 'todos', undefined, { metal: true }))
  }
  return { piezas: P }
}
