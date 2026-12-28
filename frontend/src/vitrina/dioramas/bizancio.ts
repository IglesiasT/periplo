import * as THREE from 'three'
import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, esfera, PI, pieza } from '../piezas'

/** Un vano que baja hasta el piso: dónde está su eje, su medio ancho y su alto. */
type Vano = readonly [x: number, r: number, alto: number]

/** Un muro parado en y = 0, con almenas arriba y, si hace falta, sus arcos: una sola pieza. */
function almenado(ancho: number, alto: number, espesor: number, almenas: number, vanos: Vano[] = []) {
  const forma = new THREE.Shape(), x0 = -ancho / 2, paso = ancho / (almenas * 2 - 1), merlon = 0.026
  forma.moveTo(x0, 0)
  for (const [x, r, h] of vanos) for (let k = 0; k <= 8; k++) {
    if (!k) forma.lineTo(x - r, 0)
    forma.lineTo(x - Math.cos((k / 8) * PI) * r, h - r + Math.sin((k / 8) * PI) * r)
    if (k === 8) forma.lineTo(x + r, 0)
  }
  forma.lineTo(-x0, 0)
  for (let k = almenas * 2 - 2; k >= 0; k--) {
    const y = alto - (k % 2 ? merlon : 0)
    forma.lineTo(x0 + (k + 1) * paso, y)
    forma.lineTo(x0 + k * paso, y)
  }
  return new THREE.ExtrudeGeometry(forma, { depth: espesor, bevelEnabled: false }).translate(0, 0, -espesor / 2)
}

/** Un arco visto desde arriba, abierto hacia el fondo: su centro sobre el eje, su radio y hasta qué ángulo llega. */
interface Arco { z: number; r: number; fin: number }

const punto = ({ z, r }: Arco, a: number, afuera = 0) => [Math.sin(a) * (r + afuera), z + Math.cos(a) * (r + afuera)] as const

/** El terreno que queda detrás de un arco de muralla, hasta la costa. */
function terraza(arco: Arco, costa: number, alto: number) {
  const borde = Array.from({ length: 25 }, (_, k) => punto(arco, arco.fin * (k / 12 - 1), 0.05))
  const [x, z] = borde[24], desde = Math.atan2(x, z)
  for (let k = 0; k <= 16; k++) {
    const a = desde + ((2 * PI - 2 * desde) * k) / 16
    borde.push([Math.sin(a) * costa, Math.cos(a) * costa])
  }
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(borde.map(([u, v]) => new THREE.Vector2(u, -v))), { depth: alto, bevelEnabled: false })
  return g.rotateX(-PI / 2)
}

/**
 * Las murallas de Teodosio, en Constantinopla: tres líneas en escalera que cierran la península. Adelante el pretil del
 * foso, después el muro exterior con sus torres bajas y atrás el interior, el más alto, con la Puerta de Oro entre dos
 * torres de mármol. Cada torre y cada tramo son un país. Con el Imperio completo asoma Santa Sofía, como la
 * dejó Justiniano: sin minaretes.
 */
export const bizancio: Constructor = (L, { diorama: D }) => {
  const P: Pieza[] = []
  const FOSO: Arco = { z: 0, r: 0.655, fin: 1.36 }, EXTERIOR: Arco = { z: -0.344, r: 0.744, fin: 1.12 }, INTERIOR: Arco = { z: -0.497, r: 0.657, fin: 1.235 }
  const Y = 0.06, Y_EXTERIOR = 0.1, Y_INTERIOR = 0.17
  // El mar alrededor, el foso y los tres escalones del terreno.
  P.push(pieza(cilindro(0.76, 0.78, 0.045, 32), D.agua, [0, 0.0225, 0], 'escena'))
  P.push(pieza(cilindro(0.69, 0.69, Y, 32), D.tierra, [0, Y / 2, 0], 'escena'))
  P.push(pieza(terraza(EXTERIOR, 0.68, Y_EXTERIOR - Y), D.arena, [0, Y, 0], 'escena'))
  P.push(pieza(terraza(INTERIOR, 0.67, Y_INTERIOR - Y_EXTERIOR), D.tierra, [0, Y_EXTERIOR, 0], 'escena'))

  // Con 37: 9 tramos de pretil, 13 partes del muro exterior y 15 del interior. Si la lista cambia, cambian con ella.
  const total = L.objetivos.length, lado = Math.round((total * 6) / 37), pretil = total - (lado * 4 + 4)
  let o = 0
  for (let i = 0; i < pretil; i++, o++) {
    const paso = (2 * FOSO.fin) / pretil, a = -FOSO.fin + (i + 0.5) * paso, [x, z] = punto(FOSO, a)
    P.push(pieza(almenado(2 * FOSO.r * Math.sin(paso / 2) - 0.02, 0.085, 0.035, 4), D.muroSombra, [x, Y, z], o, [0, a, 0]))
  }

  /** Los dos lados de una muralla, desde su puerta: tramo, torre, tramo, torre. Hacia el fondo va subiendo. */
  const lados = (arco: Arco, y: number, puerta: number, tramo: number, torre: number, hondo: number, sube: number) => {
    const desde = Math.asin(puerta / arco.r), paso = (arco.fin - desde) / lado
    for (const s of [-1, 1]) for (let i = 0; i < lado; i++, o++) {
      const a = s * (desde + (i + 0.5) * paso), ancho = 2 * arco.r * Math.sin(paso / 2), giro: Pieza['r'] = [0, a, 0]
      const esTorre = i % 2 === 1, alto = (esTorre ? torre : tramo) + sube * i, [x, z] = punto(arco, a, esTorre ? 0.02 : 0)
      const w = esTorre ? ancho * 0.98 : ancho * 1.02, d = esTorre ? hondo : hondo * 0.4
      P.push(pieza(almenado(w, alto, d, 3), esTorre ? D.muro : D.arena, [x, y, z], o, giro))
      // Las hiladas de ladrillo que cruzan la piedra de las torres.
      const franjas = esTorre ? (arco === INTERIOR ? 2 : 1) : 0
      for (let k = 1; k <= franjas; k++) {
        P.push(pieza(caja(w + 0.01, 0.018, d + 0.01), D.techo, [x, y + ((alto - 0.03) * k) / (franjas + 1), z], o, giro))
      }
    }
  }

  // El muro exterior, con su puerta chica delante de la Puerta de Oro.
  const [, zExterior] = punto(EXTERIOR, 0)
  P.push(pieza(almenado(0.2, 0.17, 0.06, 4, [[0, 0.035, 0.11]]), D.muro, [0, Y_EXTERIOR, zExterior], o++))
  lados(EXTERIOR, Y_EXTERIOR, 0.1, 0.12, 0.18, 0.1, 0.008)

  // La Puerta de Oro: tres arcos con hojas doradas, entre dos torres cuadradas de mármol.
  const [, zInterior] = punto(INTERIOR, 0)
  P.push(pieza(almenado(0.23, 0.38, 0.05, 5, [[-0.074, 0.025, 0.2], [0, 0.036, 0.28], [0.074, 0.025, 0.2]]), D.muro, [0, Y_INTERIOR, zInterior - 0.03], o))
  P.push(pieza(caja(0.21, 0.29, 0.012), D.ocre, [0, Y_INTERIOR + 0.145, zInterior - 0.035], o++))
  for (const s of [-1, 1]) {
    P.push(pieza(almenado(0.14, 0.47, 0.14, 3), D.blanco, [s * 0.183, Y_INTERIOR, zInterior - 0.02], o))
    P.push(pieza(caja(0.156, 0.022, 0.156), D.muro, [s * 0.183, Y_INTERIOR + 0.41, zInterior - 0.02], o++))
  }
  lados(INTERIOR, Y_INTERIOR, 0.255, 0.25, 0.37, 0.12, 0.018)

  // Santa Sofía: la cúpula entre dos medias cúpulas, sobre su nave; a los costados, el gran arco entre contrafuertes.
  const z = -0.33, nave = 0.48, y = Y_INTERIOR + nave
  P.push(pieza(caja(0.68, 0.22, 0.44), D.malva, [0, Y_INTERIOR + 0.11, z], 'todos'))
  P.push(pieza(caja(0.62, nave - 0.22, 0.3), D.malva, [0, y - (nave - 0.22) / 2, z], 'todos'))
  P.push(pieza(caja(0.3, 0.12, 0.3), D.malva, [0, y + 0.06, z], 'todos'))
  for (const s of [-1, 1]) {
    P.push(pieza(esfera(0.15, 12, 5, 0, PI * 2, 0, PI / 2).scale(1.05, 0.8, 1), D.cielo, [s * 0.155, y, z], 'todos'))
    P.push(pieza(new THREE.ExtrudeGeometry(new THREE.Shape().absarc(0, 0, 0.125, 0, PI), { depth: 0.03, bevelEnabled: false, curveSegments: 10 }), D.muro, [0, y - 0.08, z + s * 0.15 - 0.015], 'todos'))
    for (const t of [-1, 1]) P.push(pieza(caja(0.06, nave + 0.08, 0.09), D.malva, [s * 0.165, Y_INTERIOR + nave / 2 + 0.04, z + t * 0.185], 'todos'))
  }
  for (const u of [-0.06, 0, 0.06]) P.push(pieza(caja(0.03, 0.055, 0.036), D.cielo, [u, y - 0.04, z - 0.15], 'todos'))
  P.push(pieza(cilindro(0.15, 0.15, 0.035, 12), D.muro, [0, y + 0.1375, z], 'todos'))
  P.push(pieza(esfera(0.145, 12, 6, 0, PI * 2, 0, PI / 2).scale(1, 0.85, 1), D.cielo, [0, y + 0.155, z], 'todos'))
  // Casas de la ciudad, puertas adentro.
  for (const [u, v, h] of [[-0.42, -0.42, 0.08], [0.42, -0.42, 0.1], [-0.2, -0.56, 0.07], [0.2, -0.56, 0.08]] as const) {
    P.push(pieza(caja(0.11, h, 0.09), D.muro, [u, Y_INTERIOR + h / 2, v], 'escena'))
    P.push(pieza(cono(0.085, 0.05, 4), D.techo, [u, Y_INTERIOR + h + 0.025, v], 'escena', [0, PI / 4, 0]))
  }
  return { piezas: P }
}
