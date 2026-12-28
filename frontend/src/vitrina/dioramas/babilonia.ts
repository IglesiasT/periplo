import * as THREE from 'three'
import type { Constructor, Duenio, Pieza } from '../piezas'
import { caja, objetivoDelPais, PI, pieza, suelo } from '../piezas'

type Puntos = readonly (readonly [number, number])[]

/** Una silueta con espesor, centrada en el fondo y apoyada en `y = 0`. */
function recorte(forma: THREE.Shape, prof: number) {
  return new THREE.ExtrudeGeometry(forma, { depth: prof, bevelEnabled: false }).translate(0, 0, -prof / 2)
}

// Media almena de perfil, por peldaños, en partes de su ancho; la otra media es su espejo.
const PELDANIO = 0.3
const MEDIA: Puntos = [[0.47, 0], [0.47, 1], [0.31, 1], [0.31, 2], [0.14, 2], [0.14, 3]]
const ESCALONES: Puntos = [...MEDIA, ...MEDIA.map(([u, v]) => [-u, v] as const).reverse()]

/** Un muro con `n` almenas escalonadas, una pirámide de tres peldaños cada una, y si hace falta un arco que baja hasta el piso. */
function almenado(ancho: number, alto: number, prof: number, n: number, arco?: { r: number, alto: number }) {
  const forma = new THREE.Shape()
  forma.moveTo(-ancho / 2, 0)
  if (arco) {
    const { r } = arco
    forma.lineTo(-r, 0)
    for (let k = 0; k <= 8; k++) forma.lineTo(-Math.cos((k / 8) * PI) * r, arco.alto - r + Math.sin((k / 8) * PI) * r)
    forma.lineTo(r, 0)
  }
  forma.lineTo(ancho / 2, 0)
  forma.lineTo(ancho / 2, alto)
  const c = ancho / n, e = c * PELDANIO
  for (let i = 0; i < n; i++) {
    const x = ancho / 2 - c * (i + 0.5)
    for (const [u, v] of ESCALONES) forma.lineTo(x + u * c, alto + v * e)
  }
  forma.lineTo(-ancho / 2, alto)
  return recorte(forma, prof)
}

// Los animales de los relieves, de perfil y mirando a la derecha: miden 1 de largo.
const LEON: Puntos = [[-0.4, 0], [-0.28, 0], [-0.22, 0.2], [0.1, 0.2], [0.16, 0], [0.3, 0], [0.28, 0.24], [0.36, 0.34], [0.5, 0.36],
  [0.5, 0.5], [0.4, 0.62], [0.22, 0.66], [0.04, 0.52], [-0.3, 0.48], [-0.42, 0.56], [-0.5, 0.4], [-0.4, 0.38]]
const DRAGON: Puntos = [[-0.36, 0], [-0.26, 0], [-0.22, 0.24], [0.02, 0.26], [0.06, 0], [0.16, 0], [0.16, 0.32], [0.3, 0.66], [0.5, 0.62],
  [0.5, 0.71], [0.36, 0.8], [0.26, 0.98], [0.22, 0.76], [0.04, 0.42], [-0.28, 0.4], [-0.4, 0.52], [-0.38, 0.8], [-0.5, 0.9], [-0.48, 0.44], [-0.36, 0.28]]
const TORO: Puntos = [[-0.4, 0], [-0.28, 0], [-0.24, 0.24], [0.1, 0.24], [0.14, 0], [0.26, 0], [0.26, 0.32], [0.38, 0.4], [0.5, 0.38],
  [0.48, 0.52], [0.38, 0.62], [0.46, 0.84], [0.3, 0.66], [0.12, 0.62], [-0.36, 0.54], [-0.5, 0.2], [-0.42, 0.3]]

function animal(perfil: Puntos, largo: number, prof: number, mira: number) {
  return recorte(new THREE.Shape(perfil.map(([x, y]) => new THREE.Vector2(x * largo * mira, y * largo))), prof)
}

/**
 * La Puerta de Ishtar, de ladrillo azul: la puerta baja adelante y la alta detrás, cada una un arco entre dos torres,
 * y las murallas de los costados con sus leones. Cada arco, cada torre y cada tramo de muralla es un país.
 */
export const babilonia: Constructor = (L, { diorama: D }) => {
  const P: Pieza[] = [suelo(D.arena)]
  const BASE = 0.06
  // Irak, donde está Babilonia, es el arco de adelante; el resto da igual y va en orden.
  const irak = objetivoDelPais(L, 'IRQ')
  const orden = L.objetivos.map((_, i) => i).sort((a, b) => Number(b === irak) - Number(a === irak))
  const de = (k: number) => orden[k % orden.length]

  /** El arco: el muro almenado con su vano y la guarda de rosetas que lo bordea. */
  const arco = (o: Duenio, z: number, ancho: number, alto: number, prof: number, n: number, vano: { r: number, alto: number }) => {
    P.push(pieza(almenado(ancho, alto, prof, n, vano), D.cielo, [0, BASE, z], o))
    const { r } = vano, R = r + 0.025, eje = vano.alto - r, borde = new THREE.Shape()
    borde.moveTo(R, 0)
    for (let k = 0; k <= 8; k++) borde.lineTo(Math.cos((k / 8) * PI) * R, eje + Math.sin((k / 8) * PI) * R)
    borde.lineTo(-R, 0)
    borde.lineTo(-r, 0)
    for (let k = 8; k >= 0; k--) borde.lineTo(Math.cos((k / 8) * PI) * r, eje + Math.sin((k / 8) * PI) * r)
    borde.lineTo(r, 0)
    P.push(pieza(recorte(borde, prof + 0.024), D.ocre, [0, BASE, z], o))
  }
  /** Una torre lisa hasta arriba, con las almenas a plomo al frente y un pretil bajo detrás, y el animal en relieve en las `caras` que se ven. */
  const torre = (o: Duenio, x: number, z: number, ancho: number, alto: number, prof: number, perfil: Puntos, altura: number, caras: number[]) => {
    const t = 0.05, peldanio = (ancho / 2) * PELDANIO
    P.push(pieza(caja(ancho, alto, prof), D.cielo, [x, BASE + alto / 2, z], o))
    P.push(pieza(caja(ancho + 0.006, 0.022, prof + 0.006), D.muro, [x, BASE + alto - 0.05, z], o))
    P.push(pieza(almenado(ancho, 0.002, t, 2), D.cielo, [x, BASE + alto, z + (prof - t) / 2], o))
    P.push(pieza(caja(ancho * 0.97, peldanio, prof - t), D.cielo, [x, BASE + alto + peldanio / 2, z - t / 2], o))
    for (const s of caras) P.push(pieza(animal(perfil, 0.165, 0.02, -Math.sign(x)), D.ocre, [x, BASE + altura, z + s * prof / 2], o))
  }

  arco(de(0), 0.17, 0.26, 0.35, 0.09, 3, { r: 0.085, alto: 0.27 })
  torre(de(1), -0.24, 0.17, 0.22, 0.43, 0.17, DRAGON, 0.2, [1])
  torre(de(2), 0.24, 0.17, 0.22, 0.43, 0.17, DRAGON, 0.2, [1])
  arco(de(3), -0.2, 0.34, 0.62, 0.1, 3, { r: 0.115, alto: 0.53 })
  torre(de(4), -0.3, -0.2, 0.26, 0.74, 0.2, TORO, 0.53, [1, -1])
  torre(de(5), 0.3, -0.2, 0.26, 0.74, 0.2, TORO, 0.53, [1, -1])

  // Las murallas salen de la puerta alta y se abren hacia adelante, sobre una curva, mitad de cada lado.
  const curva = new THREE.QuadraticBezierCurve(new THREE.Vector2(0.435, -0.16), new THREE.Vector2(0.63, -0.12), new THREE.Vector2(0.71, 0.21))
  const tramos = Math.max(0, L.objetivos.length - 6)
  for (let i = 0; i < tramos; i++) {
    const s = i % 2 ? 1 : -1, n = s < 0 ? Math.ceil(tramos / 2) : Math.floor(tramos / 2), k = Math.floor(i / 2)
    const a = curva.getPointAt(k / n), b = curva.getPointAt((k + 1) / n)
    const largo = a.distanceTo(b), giro = -s * Math.atan2(b.y - a.y, b.x - a.x)
    const ubicar = (g: THREE.BufferGeometry, c: string, y: number, v = 0) =>
      P.push(pieza(g, c, [s * (a.x + b.x) / 2 + Math.sin(giro) * v, BASE + y, (a.y + b.y) / 2 + Math.cos(giro) * v], de(6 + i), [0, giro, 0]))
    const alto = 0.34 - k * 0.05
    ubicar(almenado(largo - 0.01, alto, 0.06, 2), D.cielo, 0)
    ubicar(caja(largo - 0.01, 0.022, 0.066), D.muro, alto - 0.04)
    ubicar(animal(LEON, largo * 0.74, 0.02, -s), D.ocre, 0.07, 0.03)
  }

  // La Vía Procesional, que cruza las dos puertas.
  P.push(pieza(caja(0.2, 0.012, 1.3), D.muroSombra, [0, BASE + 0.006, 0], 'escena'))
  // Los toros de bronce que Nabucodonosor cuenta que puso en la entrada.
  for (const s of [-1, 1]) {
    P.push(pieza(caja(0.2, 0.04, 0.09), D.muro, [s * 0.26, BASE + 0.02, 0.46], 'todos'))
    P.push(pieza(animal(TORO, 0.17, 0.05, -s), D.acento, [s * 0.26, BASE + 0.04, 0.46], 'todos', undefined, { metal: true }))
  }
  return { piezas: P }
}
