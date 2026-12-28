import * as THREE from 'three'
import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, esfera, PI, pieza, suelo } from '../piezas'

/** Una placa de punta redondeada, parada en y = 0. Con `marco`, solo el borde de ese ancho. */
function placa(ancho: number, alto: number, espesor: number, marco = 0) {
  const contorno = (m: number) => {
    const r = ancho / 2 - m, arranque = alto - ancho / 2
    const arco = Array.from({ length: 11 }, (_, k) => new THREE.Vector2(Math.cos((k / 10) * PI) * r, arranque + Math.sin((k / 10) * PI) * r))
    return [new THREE.Vector2(-r, m), new THREE.Vector2(r, m), ...arco]
  }
  const forma = new THREE.Shape(contorno(0))
  if (marco) forma.holes.push(new THREE.Path(contorno(marco)))
  return new THREE.ExtrudeGeometry(forma, { depth: espesor, bevelEnabled: false })
}

/** Una figura chata y simétrica, dibujada por su mitad derecha, de abajo hacia arriba. */
function silueta(mitad: [number, number][], espesor: number) {
  const puntos = [...mitad, ...mitad.map(([u, v]): [number, number] => [-u, v]).reverse()]
  return new THREE.ExtrudeGeometry(new THREE.Shape(puntos.map(([u, v]) => new THREE.Vector2(u, v))), { depth: espesor, bevelEnabled: false })
}

/** Un rey de pie: la túnica, las mangas y los hombros. Y su corona, de tres puntas. */
const MANTO: [number, number][] = [[0.052, 0], [0.032, 0.085], [0.07, 0.075], [0.074, 0.1], [0.042, 0.148], [0.014, 0.158]]
const CORONITA: [number, number][] = [[0.026, 0], [0.036, 0.034], [0.013, 0.018], [0, 0.04]]

/** Una cruz con los brazos que se abren en las puntas, parada en y = 0. */
function cruz(ancho: number, alto: number, grueso: number, espesor: number) {
  const a = ancho / 2, g = grueso / 2, G = grueso * 0.85, y = alto - a
  return silueta([[G, 0], [g, y - g], [a, y - G], [a, y + G], [g, y + g], [G, alto]], espesor).translate(0, 0, -espesor / 2)
}

/** Un tramo del arco de la corona, de adelante hacia atrás: el borde de arriba va en ocho lóbulos. */
function arco(radio: number, alto: number, t0: number, t1: number) {
  const pasos = Math.max(8, Math.round((48 * (t1 - t0)) / PI)), forma: THREE.Vector2[] = [], adentro: THREE.Vector2[] = []
  for (let k = 0; k <= pasos; k++) {
    const t = t0 + ((t1 - t0) * k) / pasos, lobulo = 0.032 * Math.abs(Math.sin(8 * t))
    forma.push(new THREE.Vector2(Math.cos(t) * (radio + lobulo), Math.sin(t) * (alto + lobulo)))
    adentro.unshift(new THREE.Vector2(Math.cos(t) * (radio - 0.045), Math.sin(t) * (alto - 0.045)))
  }
  return new THREE.ExtrudeGeometry(new THREE.Shape([...forma, ...adentro]), { depth: 0.05, bevelEnabled: false })
    .translate(0, 0, -0.025).rotateY(-PI / 2)
}

/** Un almohadón: una caja inflada en el medio y fina en los bordes. */
function almohadon(lado: number, alto: number) {
  const g = new THREE.BoxGeometry(lado, alto, lado, 8, 2, 8), v = g.attributes.position
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i) / (lado / 2), z = v.getZ(i) / (lado / 2)
    const cintura = 1 - 0.07 * (1 - x * x) * z * z, cinturaZ = 1 - 0.07 * (1 - z * z) * x * x
    v.setXYZ(i, v.getX(i) * cinturaZ, v.getY(i) * (0.3 + 0.7 * Math.sqrt(Math.max(0, (1 - x ** 4) * (1 - z ** 4)))), v.getZ(i) * cintura)
  }
  g.computeVertexNormals()
  return g
}

/**
 * La corona del Sacro Imperio, enorme, inclinada sobre un almohadón: ocho placas, cuatro altas con piedras y cuatro
 * bajas de esmalte, la cruz y el arco. A los lados, la espada, el cetro y el orbe. Cada parte es un país.
 */
export const primer_reich: Constructor = (L, { diorama: D, madera }) => {
  const P: Pieza[] = [suelo(D.roca)]
  const total = L.objetivos.length
  // Ocho placas, la cruz, el orbe, el cetro y la espada; el arco se parte en tantos tramos como países queden.
  const de = (k: number) => k % total
  const CRUZ = 8, ORBE = 9, CETRO = 10, ESPADA = 11, ARCO = 12
  const TUMBA = 0.2, GIRO = -0.46, S = 1.13, A = 0.37, LADO = 2 * A * Math.tan(PI / 8), GRUESO = 0.03
  const centro = new THREE.Vector3(-0.01, 0.25, -0.12)
  /** Pone algo en la corona, que está girada, inclinada y `S` veces más grande: `lado` es la placa y (x, y, z) se mide mirándola de frente. */
  const enCorona = (g: THREE.BufferGeometry, c: string, lado: number, [x, y, z]: Pieza['p'], o: Pieza['o']) => {
    const r: Pieza['r'] = [TUMBA, GIRO + (lado * PI) / 4, 0]
    g.scale(S, S, S)
    const p = new THREE.Vector3(x, y, z).multiplyScalar(S).applyEuler(new THREE.Euler(...r)).add(centro)
    P.push(pieza(g, c, [p.x, p.y, p.z], o, r))
  }
  const piedra = (r: number, lados = 6) => cilindro(r * 0.55, r, 0.03, lados).rotateX(PI / 2)

  // El almohadón, sobre su atril de madera.
  const cuna = new THREE.Shape([[-0.36, 0], [0.36, 0], [0.36, 0.02], [-0.36, 0.165]].map(([u, v]) => new THREE.Vector2(u, v)))
  P.push(pieza(new THREE.ExtrudeGeometry(cuna, { depth: 0.72, bevelEnabled: false }).translate(0, 0, -0.36).rotateY(-PI / 2),
    madera, [centro.x, 0.06, centro.z], 'escena'))
  P.push(pieza(almohadon(1.02, 0.2), D.acento, [centro.x, centro.y - 0.075, centro.z], 'escena', [TUMBA, 0, 0], { suave: true }))

  // Una borla en cada punta.
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const p = new THREE.Vector3(x * 0.51, 0, z * 0.51).applyEuler(new THREE.Euler(TUMBA, 0, 0)).add(centro)
    P.push(pieza(esfera(0.026, 8, 6), D.ocre, [p.x, p.y - 0.072, p.z], 'escena'))
    P.push(pieza(cono(0.034, 0.08, 6).translate(0, -0.05, 0).rotateX(-PI / 2), D.ocre, [p.x, p.y - 0.072, p.z], 'escena', [0, Math.atan2(x, z), 0]))
  }

  for (let k = 0; k < 8; k++) {
    const o = de(k), alta = k % 2 === 0, alto = alta ? 0.43 : 0.33, z = A
    enCorona(placa(LADO - 0.012, alto, GRUESO), D.ocre, k, [0, 0, z - GRUESO], o)
    enCorona(placa(LADO - 0.012, alto, 0.014, 0.022), D.arena, k, [0, 0, z], o)
    if (alta) {
      // Las de piedras: una grande al medio, cuatro en las esquinas y otra en la punta.
      enCorona(piedra(0.056, 8), k % 4 ? D.vegetacion : D.acento, k, [0, 0.205, z + 0.015], o)
      for (const [x, y] of [[-0.075, 0.09], [0.075, 0.09], [-0.075, 0.31], [0.075, 0.31]]) {
        enCorona(piedra(0.034), x * (y - 0.2) > 0 ? D.cielo : D.blanco, k, [x, y, z + 0.015], o)
      }
      enCorona(piedra(0.03), k % 4 ? D.acento : D.vegetacion, k, [0, 0.365, z + 0.015], o)
    } else {
      // Las de esmalte: tres reyes de la Biblia, con su corona, y Cristo, con su aureola.
      enCorona(placa(LADO - 0.075, alto - 0.06, 0.006), D.cielo, k, [0, 0.03, z], o)
      enCorona(silueta(MANTO, 0.02), D.techo, k, [0, 0.045, z + 0.004], o)
      if (k === 7) enCorona(cilindro(0.046, 0.046, 0.012, 8).rotateX(PI / 2), D.arena, k, [0, 0.222, z + 0.01], o)
      else enCorona(silueta(CORONITA, 0.024), D.arena, k, [0, 0.232, z + 0.006], o)
      enCorona(cilindro(0.025, 0.025, 0.026, 6).rotateX(PI / 2), D.blanco, k, [0, 0.215, z + 0.018], o)
    }
  }
  // La cruz, sobre la placa del frente.
  enCorona(cruz(0.19, 0.27, 0.05, 0.03), D.ocre, 0, [0, 0.42, A - 0.005], de(CRUZ))
  enCorona(piedra(0.03, 8), D.acento, 0, [0, 0.595, A + 0.02], de(CRUZ))
  // El arco, de la frente a la nuca.
  const tramos = Math.max(1, total - ARCO)
  for (let i = 0; i < tramos; i++) {
    enCorona(arco(A - 0.055, 0.32, (PI * i) / tramos, (PI * (i + 1)) / tramos), D.ocre, 0, [0, 0.37, 0], de(ARCO + i))
  }

  // La espada imperial, de punta en su taco.
  const [ex, ez] = [-0.66, 0.06]
  P.push(pieza(caja(0.11, 0.05, 0.11), madera, [ex, 0.085, ez], 'escena'))
  P.push(pieza(cilindro(0.045, 0.024, 0.5, 4).scale(1, 1, 0.35), D.hielo, [ex, 0.36, ez], de(ESPADA)))
  P.push(pieza(caja(0.2, 0.035, 0.035), D.ocre, [ex, 0.6275, ez], de(ESPADA)))
  P.push(pieza(cilindro(0.018, 0.018, 0.13, 6), D.techo, [ex, 0.71, ez], de(ESPADA)))
  P.push(pieza(cilindro(0.045, 0.045, 0.03, 8).rotateX(PI / 2), D.ocre, [ex, 0.81, ez], de(ESPADA)))
  // El cetro: una vara que termina en hojas de roble y una bellota.
  const [cx, cz] = [0.65, -0.02]
  P.push(pieza(caja(0.11, 0.05, 0.11), madera, [cx, 0.085, cz], 'escena'))
  P.push(pieza(cilindro(0.018, 0.022, 0.55, 6), D.ocre, [cx, 0.385, cz], de(CETRO)))
  P.push(pieza(cilindro(0.036, 0.036, 0.035, 6), D.ocre, [cx, 0.36, cz], de(CETRO)))
  for (let k = 0; k < 4; k++) {
    const a = (k * PI) / 2 + PI / 4
    P.push(pieza(cono(0.034, 0.15, 4).translate(0, 0.075, 0).rotateZ(-0.75).rotateY(a), D.ocre, [cx, 0.65, cz], de(CETRO)))
  }
  P.push(pieza(esfera(0.045, 6, 5).scale(1, 1.4, 1), D.ocre, [cx, 0.75, cz], de(CETRO)))
  // El orbe, con su cruz.
  const [ox, oz] = [0.45, 0.5]
  P.push(pieza(cilindro(0.05, 0.065, 0.04, 8), madera, [ox, 0.08, oz], 'escena'))
  P.push(pieza(esfera(0.105, 8, 6), D.ocre, [ox, 0.195, oz], de(ORBE)))
  P.push(pieza(cilindro(0.11, 0.11, 0.026, 8), D.acento, [ox, 0.195, oz], de(ORBE)))
  P.push(pieza(cruz(0.1, 0.13, 0.03, 0.022), D.ocre, [ox, 0.295, oz], de(ORBE)))
  return { piezas: P }
}
