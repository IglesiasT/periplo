import * as THREE from 'three'
import type { Constructor, Duenio, Pieza } from '../piezas'
import { caja, cilindro, cono, esfera, objetivoDelPais, PI, pieza, suelo } from '../piezas'

type Punto = [number, number]

const extruir = (forma: THREE.Shape, fondo: number) =>
  new THREE.ExtrudeGeometry(forma, { depth: fondo, bevelEnabled: false }).translate(0, 0, -fondo / 2)
const contorno = (puntos: Punto[]) => puntos.map(([x, y]) => new THREE.Vector2(x, y))
const rectangulo = (x: number, y: number, ancho: number, alto: number) =>
  contorno([[x - ancho / 2, y], [x + ancho / 2, y], [x + ancho / 2, y + alto], [x - ancho / 2, y + alto]])

/** Un muro con sus ventanas caladas, centrado en x y apoyado en y = 0. `filas` dice a qué altura va cada una y cuánto mide. */
function fachada(ancho: number, alto: number, columnas: number, filas: Punto[], fondo: number) {
  const forma = new THREE.Shape(rectangulo(0, 0, ancho, alto))
  const paso = ancho / columnas
  for (let k = 0; k < columnas; k++) {
    for (const [y, h] of filas) forma.holes.push(new THREE.Path(rectangulo((k + 0.5) * paso - ancho / 2, y, paso * 0.46, h)))
  }
  return extruir(forma, fondo)
}

/** Una galería de arcos que bajan hasta el piso, centrada en x: cada arco, su medio ancho y su alto. */
function arcada(ancho: number, alto: number, arcos: { x: number; r: number; h: number }[], fondo: number) {
  const forma = new THREE.Shape()
  forma.moveTo(-ancho / 2, 0)
  for (const { x, r, h } of arcos) {
    forma.lineTo(x - r, 0)
    for (let k = 0; k <= 8; k++) forma.lineTo(x - Math.cos((k / 8) * PI) * r, h - r + Math.sin((k / 8) * PI) * r)
    forma.lineTo(x + r, 0)
  }
  for (const [x, y] of [[ancho / 2, 0], [ancho / 2, alto], [-ancho / 2, alto]]) forma.lineTo(x, y)
  return extruir(forma, fondo)
}

/** Un tejado de cuatro aguas con la cumbrera a lo ancho. */
function tejado(ancho: number, alto: number, fondo: number) {
  const g = caja(ancho, alto, fondo), v = g.attributes.position
  for (let i = 0; i < v.count; i++) {
    if (v.getY(i) > 0) v.setXYZ(i, v.getX(i) - Math.sign(v.getX(i)) * fondo * 0.42, v.getY(i), v.getZ(i) * 0.16)
  }
  g.computeVertexNormals()
  return g
}

/** Una colina entre dos contornos vistos desde el cielo, el de abajo y el de arriba: cada punto es [x, hacia el fondo]. */
function colina(abajo: Punto[], arriba: Punto[], alto: number) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(contorno(abajo)), { depth: 1, bevelEnabled: false }), v = g.attributes.position
  for (let i = 0; i < v.count; i++) {
    const k = abajo.findIndex(([x, z]) => Math.hypot(x - v.getX(i), z - v.getY(i)) < 1e-4)
    const cima = v.getZ(i) > 0.5, [x, z] = (cima ? arriba : abajo)[k]
    v.setXYZ(i, x, cima ? alto : 0, -z)
  }
  g.computeVertexNormals()
  return g
}

/**
 * Schönbrunn, en Viena, visto desde la ciudad: el portón con sus obeliscos, el palacio, los parterres, la fuente de
 * Neptuno y, en lo alto de la colina, la Glorieta. Cada parte es un país; el águila de la Glorieta llega al final.
 */
export const habsburgo: Constructor = (L, { diorama: D }) => {
  const P: Pieza[] = [suelo(D.arena)]
  const BASE = 0.06, CIMA = 0.56, PIE = 0.22, BORDE = -0.2
  // La colina, desde el pie (z = PIE) hasta el borde de la cima (z = BORDE).
  P.push(pieza(colina(
    [[-0.6, -PIE], [0.6, -PIE], [0.69, 0.08], [0.56, 0.42], [0.3, 0.61], [-0.3, 0.61], [-0.56, 0.42], [-0.69, 0.08]],
    [[-0.46, -BORDE], [0.46, -BORDE], [0.52, 0.28], [0.47, 0.4], [0.28, 0.48], [-0.28, 0.48], [-0.47, 0.4], [-0.52, 0.28]],
    CIMA - BASE), D.vegetacion, [0, BASE, 0], 'escena'))
  const inclinacion = Math.atan2(CIMA - BASE, PIE - BORDE)
  /** Un punto de la ladera, de 0 (el pie) a 1 (la cima). */
  const ladera = (t: number) => [BASE + (CIMA - BASE) * t, PIE + (BORDE - PIE) * t] as const

  /** Un cuerpo del palacio: el bloque y, adelante, su fachada con las ventanas caladas. `frente` es la z de la fachada. */
  const cuerpo = (o: Duenio, x: number, frente: number, ancho: number, alto: number, fondo: number, columnas: number, filas: Punto[], y = BASE) => {
    P.push(pieza(caja(ancho - 0.004, alto - 0.002, fondo - 0.018), D.ocre, [x, y + alto / 2 - 0.001, frente - 0.018 - (fondo - 0.018) / 2], o))
    P.push(pieza(fachada(ancho, alto, columnas, filas, 0.018), D.arena, [x, y, frente - 0.009], o))
  }
  const partes: ((o: Duenio) => void)[] = []
  // El cuerpo central, con el piso de más en el medio y la escalinata doble.
  partes.push((o) => {
    cuerpo(o, 0, 0.445, 0.3, 0.22, 0.17, 5, [[0.03, 0.045], [0.105, 0.075]])
    P.push(pieza(caja(0.32, 0.018, 0.19), D.muro, [0, BASE + 0.229, 0.36], o))
    cuerpo(o, 0, 0.425, 0.18, 0.06, 0.13, 3, [[0.015, 0.032]], BASE + 0.238)
    P.push(pieza(tejado(0.2, 0.04, 0.15), D.techo, [0, BASE + 0.318, 0.36], o))
    const escalera = new THREE.Shape(contorno([[-0.14, 0], [0.14, 0], [0.05, 0.085], [-0.05, 0.085]]))
    P.push(pieza(extruir(escalera, 0.05), D.muro, [0, BASE, 0.472], o))
  })
  for (const s of [-1, 1]) {
    // Un ala.
    partes.push((o) => {
      cuerpo(o, s * 0.251, 0.415, 0.2, 0.18, 0.13, 4, [[0.025, 0.045], [0.095, 0.06]])
      P.push(pieza(caja(0.2, 0.014, 0.15), D.muro, [s * 0.251, BASE + 0.187, 0.35], o))
      P.push(pieza(tejado(0.2, 0.04, 0.14), D.techo, [s * 0.251, BASE + 0.214, 0.35], o))
    })
  }
  for (const s of [-1, 1]) {
    // Un pabellón, que avanza sobre el patio.
    partes.push((o) => {
      cuerpo(o, s * 0.443, 0.52, 0.18, 0.21, 0.24, 3, [[0.03, 0.05], [0.105, 0.075]])
      P.push(pieza(caja(0.196, 0.016, 0.256), D.muro, [s * 0.443, BASE + 0.218, 0.4], o))
      P.push(pieza(tejado(0.18, 0.055, 0.24), D.techo, [s * 0.443, BASE + 0.254, 0.4], o))
    })
  }
  // El portón del patio de honor: dos obeliscos y la reja.
  partes.push((o) => {
    for (const x of [-0.3, 0.3]) {
      P.push(pieza(caja(0.05, 0.045, 0.05), D.muroSombra, [x, BASE + 0.0225, 0.61], o))
      P.push(pieza(cilindro(0.012, 0.028, 0.19, 4), D.muro, [x, BASE + 0.14, 0.61], o, [0, PI / 4, 0]))
      P.push(pieza(esfera(0.018, 6, 4), D.ocre, [x, BASE + 0.248, 0.61], o))
    }
    P.push(pieza(fachada(0.55, 0.045, 9, [[0.008, 0.026]], 0.012), D.roca, [0, BASE, 0.61], o))
  })
  const tridente = new THREE.Shape(contorno([[-0.005, 0], [0.005, 0], [0.005, 0.085], [0.03, 0.095], [0.03, 0.14], [0.019, 0.14], [0.019, 0.105],
    [0.005, 0.1], [0.005, 0.155], [-0.005, 0.155], [-0.005, 0.1], [-0.019, 0.105], [-0.019, 0.14], [-0.03, 0.14], [-0.03, 0.095], [-0.005, 0.085]]))
  // La fuente de Neptuno, al pie de la colina: el estanque ovalado, las rocas, el dios con su tridente y dos chorros.
  partes.push((o) => {
    const [y, z] = ladera(0.66)
    P.push(pieza(cilindro(0.14, 0.12, 0.08, 10).scale(1, 1, 0.55), D.muro, [0, y + 0.01, z + 0.06], o))
    P.push(pieza(cilindro(0.12, 0.12, 0.01, 10).scale(1, 1, 0.5), D.agua, [0, y + 0.056, z + 0.06], o))
    P.push(pieza(cono(0.08, 0.07, 6).scale(1, 1, 0.6), D.roca, [0, y + 0.09, z + 0.04], o))
    P.push(pieza(cilindro(0.022, 0.016, 0.075, 6), D.muro, [0, y + 0.145, z + 0.05], o))
    P.push(pieza(esfera(0.018, 6, 4), D.muro, [0, y + 0.198, z + 0.05], o))
    P.push(pieza(extruir(tridente, 0.012), D.ocre, [0.045, y + 0.08, z + 0.06], o))
    for (const s of [-1, 1]) P.push(pieza(cilindro(0.028, 0.008, 0.08, 6), D.hielo, [s * 0.105, y + 0.095, z + 0.06], o, [0, 0, -s * 0.35]))
  })
  // La Glorieta: el arco de triunfo del medio y una galería a cada lado.
  const Z = -0.31
  partes.push((o) => {
    P.push(pieza(arcada(0.26, 0.24, [{ x: -0.084, r: 0.027, h: 0.15 }, { x: 0, r: 0.04, h: 0.2 }, { x: 0.084, r: 0.027, h: 0.15 }], 0.13), D.muro, [0, CIMA, Z], o))
    P.push(pieza(caja(0.28, 0.018, 0.15), D.muroSombra, [0, CIMA + 0.249, Z], o))
    P.push(pieza(caja(0.2, 0.045, 0.1), D.muro, [0, CIMA + 0.2805, Z], o))
  })
  for (const s of [-1, 1]) {
    partes.push((o) => {
      P.push(pieza(arcada(0.28, 0.17, [-0.09, 0, 0.09].map((x) => ({ x, r: 0.031, h: 0.138 })), 0.1), D.muro, [s * 0.271, CIMA, Z], o))
      P.push(pieza(caja(0.28, 0.016, 0.12), D.muroSombra, [s * 0.281, CIMA + 0.178, Z], o))
      P.push(pieza(cono(0.022, 0.06, 4), D.ocre, [s * 0.39, CIMA + 0.216, Z], o, [0, PI / 4, 0]))
    })
  }
  // Los parterres: los que hagan falta para que cada país tenga su parte, mitad a cada lado.
  const total = L.objetivos.length, parterres = Math.max(2, total - partes.length)
  for (let i = 0; i < parterres; i++) {
    const s = i % 2 ? 1 : -1, porLado = s < 0 ? Math.ceil(parterres / 2) : Math.floor(parterres / 2)
    const ancho = 0.42 / porLado, x = s * (0.15 + ancho * (Math.floor(i / 2) + 0.5)), a = ancho - 0.025, l = 0.23
    partes.push((o) => {
      const [y, z] = ladera(0.62)
      const seto = new THREE.Shape(rectangulo(0, -l / 2, a, l))
      // Cuatro canteros en cruz y, en el medio, uno de flores.
      for (const u of [-1, 1]) for (const v of [-1, 1]) {
        const [x0, y0, x1, y1] = [0.011 * u, 0.011 * v, (a / 2 - 0.02) * u, (l / 2 - 0.02) * v]
        seto.holes.push(new THREE.Path(contorno([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])))
      }
      const giro: Pieza['r'] = [inclinacion, 0, 0]
      P.push(pieza(caja(a - 0.004, 0.03, l - 0.004), D.arena, [x, y, z], o, giro))
      P.push(pieza(extruir(seto, 0.03).rotateX(-PI / 2).translate(0, 0.028, 0), D.salvia, [x, y, z], o, giro))
      P.push(pieza(cilindro(0.03, 0.03, 0.03, 8).translate(0, 0.05, 0), D.acento, [x, y, z], o, giro))
    })
  }
  // A Austria le toca el cuerpo central; los demás, en su orden.
  const austria = objetivoDelPais(L, 'AUT'), orden = L.objetivos.map((_, i) => i).sort((a, b) => Number(b === austria) - Number(a === austria))
  partes.forEach((parte, i) => parte(orden[Math.floor((i * total) / partes.length)]))

  // El bosque de los costados y del fondo.
  for (const s of [-1, 1]) {
    for (const [x, y, z, alto] of [[0.6, 0.06, 0.12, 0.2], [0.63, 0.1, -0.03, 0.26], [0.6, 0.18, -0.19, 0.26], [0.47, 0.08, -0.52, 0.34], [0.28, 0.08, -0.64, 0.38], [0.09, 0.08, -0.64, 0.3], [0.19, 0.2, -0.56, 0.34]]) {
      P.push(pieza(cono(0.055, alto, 7), D.salvia, [s * x, y + alto / 2, z], 'escena'))
    }
  }
  // El águila imperial, sobre su globo.
  const aguila = new THREE.Shape(contorno(
    [[-0.022, -0.05], [0.022, -0.05], [0.016, -0.015], [0.055, -0.005], [0.095, 0.06], [0.05, 0.05], [0.018, 0.022], [0.012, 0.055], [0.03, 0.062], [0.008, 0.078],
      [-0.012, 0.07], [-0.018, 0.022], [-0.05, 0.05], [-0.095, 0.06], [-0.055, -0.005], [-0.016, -0.015]]))
  P.push(pieza(esfera(0.022, 8, 6), D.ocre, [0, CIMA + 0.323, Z], 'todos'))
  P.push(pieza(extruir(aguila, 0.014), D.ocre, [0, CIMA + 0.385, Z], 'todos'))
  return { piezas: P }
}
