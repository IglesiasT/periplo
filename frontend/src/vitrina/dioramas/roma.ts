import * as THREE from 'three'
import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, esfera, PI, pieza, suelo } from '../piezas'

/** Los semiejes de una elipse: a lo ancho y a lo hondo. */
type Elipse = readonly [number, number]

/**
 * Un tramo de muro sobre una elipse, entre los ángulos `t0` y `t1`: se dibuja plano, con su arco o su ventana, y se
 * lleva a la cuerda del arco. Las puntas siguen el radio, así que cierra justo con el de al lado.
 */
function tramo([a, b]: Elipse, espesor: number, t0: number, t1: number, alto: number, vano?: 'arco' | 'ventana') {
  const punto = (t: number, fondo: number) => new THREE.Vector2((a - fondo) * Math.cos(t), (b - fondo) * Math.sin(t))
  const afuera = [punto(t1, 0), punto(t0, 0)], adentro = [punto(t1, espesor), punto(t0, espesor)]
  const ancho = afuera[0].distanceTo(afuera[1])
  const forma = new THREE.Shape()
  forma.moveTo(0, 0)
  if (vano === 'arco') {
    // Baja hasta el piso, como los del Coliseo.
    const x = ancho / 2, r = Math.min(ancho * 0.32, alto * 0.48), arranque = alto * 0.86 - r
    forma.lineTo(x - r, 0)
    for (let k = 0; k <= 8; k++) forma.lineTo(x - Math.cos((k / 8) * PI) * r, arranque + Math.sin((k / 8) * PI) * r)
    forma.lineTo(x + r, 0)
  }
  forma.lineTo(ancho, 0)
  forma.lineTo(ancho, alto)
  forma.lineTo(0, alto)
  if (vano === 'ventana') {
    const x = ancho / 2, y = alto * 0.5, l = 0.025
    forma.holes.push(new THREE.Path([[x - l, y - l], [x - l, y + l], [x + l, y + l], [x + l, y - l]].map(([u, v]) => new THREE.Vector2(u, v))))
  }
  const g = new THREE.ExtrudeGeometry(forma, { depth: 1, bevelEnabled: false })
  const centro = afuera[0].clone().add(afuera[1]).multiplyScalar(0.5)
  const v = g.attributes.position
  for (let i = 0; i < v.count; i++) {
    const u = v.getX(i) / ancho
    const p = adentro[0].clone().lerp(adentro[1], u).lerp(afuera[0].clone().lerp(afuera[1], u), v.getZ(i)).sub(centro)
    v.setXYZ(i, p.x, v.getY(i), p.y)
  }
  g.computeVertexNormals()
  return { g, x: centro.x, z: centro.y }
}

/**
 * El Coliseo, a medio caer como hoy: el anillo de afuera, de tres pisos de arcos y un ático, queda en pie al fondo y
 * a la izquierda; donde se corta asoma el de adentro, de dos pisos. Cada arco y cada ventana son un país. Atrás, la
 * columna de Trajano, que llega con el Imperio completo.
 */
export const roma: Constructor = (L, { diorama: D }) => {
  const P: Pieza[] = [suelo(D.roca)]
  const PISO = 0.2, BASE = 0.06, Z = 0.04
  const AFUERA: Elipse = [0.7, 0.56], ADENTRO: Elipse = [0.615, 0.475]
  // Los ángulos van del este (0) al frente (PI / 2). Una vuelta son 17 tramos: el anillo de afuera va de un corte al
  // otro por la izquierda y el fondo, y el ático se corta un tramo antes en cada punta, en escalón.
  const T = (2 * PI) / 17, corte = 1.9, otroCorte = corte + 10 * T
  const alto = { elipse: AFUERA, t0: corte, t1: otroCorte, peso: 10 }, bajo = { elipse: ADENTRO, t0: otroCorte, t1: corte + 2 * PI, peso: 7 }
  const atico = { elipse: AFUERA, t0: corte + T, t1: otroCorte - T, peso: 8 }
  const hileras = [{ ...alto, piso: 0 }, { ...bajo, piso: 0 }, { ...alto, piso: 1 }, { ...bajo, piso: 1 }, { ...alto, piso: 2 }, { ...atico, piso: 3 }]
  // Los objetivos se reparten entre las hileras según su largo: con 52, los tramos de un piso caen sobre los de abajo.
  const largo = hileras.reduce((n, { peso }) => n + peso, 0), total = L.objetivos.length
  let o = 0, hasta = 0
  for (const { elipse, t0, t1, peso, piso } of hileras) {
    hasta += peso
    const cuantos = Math.round((hasta / largo) * total) - o
    for (let i = 0; i < cuantos; i++, o++) {
      const [desde, fin] = [i, i + 1].map((k) => t0 + ((t1 - t0) * k) / cuantos)
      const y = BASE + piso * PISO, afuera = elipse === AFUERA
      const muro = tramo(elipse, 0.06, desde, fin, PISO - 0.025, piso === 3 ? 'ventana' : 'arco')
      P.push(pieza(muro.g, afuera ? D.muroSombra : D.arena, [muro.x, y, muro.z + Z], o))
      const cornisa = tramo([elipse[0] + 0.014, elipse[1] + 0.014], 0.074, desde, fin, 0.025)
      P.push(pieza(cornisa.g, afuera ? D.muro : D.muroSombra, [cornisa.x, y + PISO - 0.025, cornisa.z + Z], o))
    }
  }
  // La arena, donde peleaban los gladiadores.
  P.push(pieza(cilindro(1, 1, 0.012, 32).scale(0.38, 1, 0.27), D.arena, [0, BASE + 0.006, Z], 'escena'))
  // La columna de Trajano: el pedestal, el fuste y el emperador de bronce.
  const x = 0.52, z = -0.44, giro = Math.atan2(x, z)
  P.push(pieza(caja(0.1, 0.1, 0.1), D.muro, [x, BASE + 0.05, z], 'todos', [0, giro, 0]))
  P.push(pieza(cilindro(0.036, 0.04, 0.56, 10), D.muro, [x, BASE + 0.38, z], 'todos'))
  P.push(pieza(caja(0.095, 0.025, 0.095), D.muroSombra, [x, BASE + 0.6725, z], 'todos', [0, giro, 0]))
  P.push(pieza(cilindro(0.012, 0.022, 0.09, 6), D.acento, [x, BASE + 0.73, z], 'todos', undefined, { metal: true }))
  P.push(pieza(esfera(0.016, 8, 6), D.acento, [x, BASE + 0.788, z], 'todos', undefined, { metal: true }))
  return { piezas: P }
}
