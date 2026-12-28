import * as THREE from 'three'
import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, objetivoDelPais, PI, pieza, suelo } from '../piezas'
import type { Parte } from './mapa'

type Punto = [number, number]

/** Acostado a lo largo del vagón (una caldera) o de lado a lado (una rueda). */
const alLargo = (g: THREE.BufferGeometry) => g.rotateZ(-PI / 2)
const alAncho = (g: THREE.BufferGeometry) => g.rotateX(PI / 2)
/** Algo torneado: un tonel, un tarro de leche, el globo de un zepelín. Los puntos son radio y altura. */
const torno = (perfil: Punto[], lados: number) => new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), lados)

/** Una pared de lado a lado del vagón con sus ventanas, que lo atraviesan: se ve el cielo del otro lado. */
function cabina(largo: number, alto: number, prof: number, ventanas: [x: number, y: number, ancho: number, alto: number][]) {
  const forma = new THREE.Shape(([[-largo / 2, 0], [largo / 2, 0], [largo / 2, alto], [-largo / 2, alto]] as Punto[]).map(([x, y]) => new THREE.Vector2(x, y)))
  for (const [x, y, a, h] of ventanas) {
    forma.holes.push(new THREE.Path(([[x, y], [x, y + h], [x + a, y + h], [x + a, y]] as Punto[]).map(([u, v]) => new THREE.Vector2(u, v))))
  }
  return new THREE.ExtrudeGeometry(forma, { depth: prof, bevelEnabled: false }).translate(0, 0, -prof / 2)
}

/** Un techo curvo, apoyado en y = 0. */
function techoCurvo(largo: number, ancho: number, alto: number) {
  const forma = new THREE.Shape()
  forma.moveTo(ancho / 2, 0)
  for (let k = 0; k <= 6; k++) forma.lineTo(Math.cos((k / 6) * PI) * ancho / 2, 0.012 + Math.sin((k / 6) * PI) * alto)
  forma.lineTo(-ancho / 2, 0)
  return new THREE.ExtrudeGeometry(forma, { depth: largo, bevelEnabled: false }).translate(0, 0, -largo / 2).rotateY(PI / 2)
}

/**
 * Un tren a vapor que da la vuelta entera por un viaducto: la locomotora, adelante y abajo, y seis vagones que suben
 * hasta el fondo. Cada país es un vagón, distinto por su carga, con su tramo de vía. Arriba, un zepelín de pasajeros,
 * como los que volaron desde 1910: llega con el Imperio completo.
 */
export const segundo_reich: Constructor = (L, { diorama: D, madera }) => {
  const P: Pieza[] = [suelo(D.salvia)]
  const PISO = 0.06, R = 0.655, MEDIO = 0.075
  // Los vértices de la vía, desde el que está detrás de la locomotora (adelante, a la derecha) hacia atrás del tren.
  // El tramo de la locomotora es más largo y va llano, justo de perfil.
  const frente = 0.54, resto = (2 * PI - 2 * frente) / 6
  const ALTURAS = [0.12, 0.24, 0.49, 0.6, 0.49, 0.24, 0.12, 0.12]
  const angulo = (i: number) => (i === 7 ? PI / 2 - frente - 2 * PI : PI / 2 - frente - i * resto)
  const TREN = ['BEL', 'LTU', 'RUS', 'FRA', 'POL', 'DNK', 'DEU']

  /** El tramo de vía de un vagón, con su viaducto, y dónde se para el vagón: el medio y el giro. */
  const via = (codigo: string) => {
    const i = TREN.indexOf(codigo), o = objetivoDelPais(L, codigo)
    const atras = angulo(i + 1), adelante = angulo(i), hAtras = ALTURAS[i + 1], hAdelante = ALTURAS[i]
    const en = (t: number, r: number) => new THREE.Vector2(Math.cos(t) * r, Math.sin(t) * r)
    const a = en(atras, R), b = en(adelante, R), largo = a.distanceTo(b), centro = a.clone().add(b).multiplyScalar(0.5)
    // La pared del viaducto se dibuja plana, con dos arcos si entran, y se lleva a la cuerda; las puntas siguen el radio.
    const alto = (u: number) => hAdelante + (hAtras - hAdelante) * (u / largo) - PISO
    const forma = new THREE.Shape()
    forma.moveTo(0, 0)
    if (Math.min(hAtras, hAdelante) > 0.2) {
      for (const x of [largo * 0.27, largo * 0.73]) {
        const r = Math.min(largo * 0.19, (alto(x) - 0.03) * 0.7), arranque = Math.min(alto(x - r), alto(x + r), alto(x) - 0.01) - 0.03 - r
        forma.lineTo(x - r, 0)
        for (let k = 0; k <= 8; k++) forma.lineTo(x - Math.cos((k / 8) * PI) * r, Math.max(arranque, 0) + Math.sin((k / 8) * PI) * r)
        forma.lineTo(x + r, 0)
      }
    }
    forma.lineTo(largo, 0)
    forma.lineTo(largo, alto(largo))
    forma.lineTo(0, alto(0))
    const g = new THREE.ExtrudeGeometry(forma, { depth: 1, bevelEnabled: false }), v = g.attributes.position
    for (let k = 0; k < v.count; k++) {
      const r = R - MEDIO + v.getZ(k) * 2 * MEDIO
      const p = en(adelante, r).lerp(en(atras, r), v.getX(k) / largo).sub(centro)
      v.setXYZ(k, p.x, v.getY(k), p.y)
    }
    g.computeVertexNormals()
    P.push(pieza(g, D.muroSombra, [centro.x, PISO, centro.y], o))
    const giro = new THREE.Euler(0, Math.atan2(a.y - b.y, b.x - a.x), Math.atan2(hAdelante - hAtras, largo))
    /** Suma piezas en las medidas del vagón: x hacia adelante, y desde la vía, z a un costado. */
    const poner = (partes: Parte[]) => {
      for (const [geometria, c, [x, y, z], r, extra] of partes) {
        const p = new THREE.Vector3(x, y, z).applyEuler(giro)
        if (r) geometria.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)))
        P.push(pieza(geometria, c, [centro.x + p.x, (hAtras + hAdelante) / 2 + p.y, centro.y + p.z], o, [0, giro.y, giro.z], extra))
      }
    }
    poner([
      ...[-0.62, 0, 0.62].map((x): Parte => [caja(0.03, 0.01, 0.17), madera, [(x * largo) / 2, 0.005, 0]]),
      ...[-0.042, 0.042].map((z): Parte => [caja(largo - 0.03, 0.012, 0.012), D.roca, [0, 0.016, z]]),
    ])
    return poner
  }
  /** El chasis de un vagón, con sus cuatro ruedas y el enganche. El piso queda en y = 0,08. */
  const vagon = (codigo: string, largo: number, partes: Parte[]) => via(codigo)([
    [caja(largo, 0.024, 0.115), D.roca, [0, 0.068, 0]],
    [caja(0.06, 0.014, 0.02), D.roca, [-largo / 2 - 0.03, 0.064, 0]],
    ...[-1, 1].flatMap((s) => [-0.05, 0.05].map((z): Parte => [alAncho(cilindro(0.032, 0.032, 0.014, 16)), D.acento, [s * (largo / 2 - 0.08), 0.054, z]])),
    ...partes,
  ])

  // Alemania: la locomotora, con la caldera verde y las ruedas rojizas de los ferrocarriles prusianos.
  via('DEU')([
    [caja(0.58, 0.026, 0.11), D.roca, [0, 0.09, 0]],
    ...[-0.18, -0.045, 0.09].flatMap((x) => [-0.056, 0.056].map((z): Parte => [alAncho(cilindro(0.058, 0.058, 0.016, 16)), D.acento, [x, 0.08, z]])),
    ...[-0.056, 0.056].map((z): Parte => [alAncho(cilindro(0.034, 0.034, 0.016, 16)), D.acento, [0.22, 0.056, z]]),
    ...[-0.07, 0.07].map((z): Parte => [caja(0.36, 0.014, 0.01), D.muroSombra, [0.0, 0.08, z]]),
    [alLargo(cilindro(0.075, 0.075, 0.32, 10)), D.vegetacion, [0.03, 0.185, 0]],
    [alLargo(cilindro(0.083, 0.083, 0.09, 10)), D.roca, [0.235, 0.185, 0]],
    [alLargo(cilindro(0.045, 0.06, 0.02, 10)), D.acento, [0.29, 0.185, 0], undefined, { metal: true }],
    [cilindro(0.03, 0.026, 0.13, 10), D.roca, [0.23, 0.32, 0]],
    [cilindro(0.045, 0.03, 0.035, 10), D.roca, [0.23, 0.4, 0]],
    [cilindro(0.028, 0.034, 0.06, 10), D.acento, [0.09, 0.275, 0], undefined, { metal: true }],
    [cilindro(0.026, 0.03, 0.045, 10), D.vegetacion, [-0.03, 0.27, 0]],
    [cabina(0.17, 0.24, 0.15, [[-0.055, 0.13, 0.1, 0.075]]), D.vegetacion, [-0.205, 0.1, 0]],
    [techoCurvo(0.22, 0.18, 0.03), D.roca, [-0.205, 0.342, 0]],
    [caja(0.02, 0.04, 0.14), D.acento, [0.3, 0.085, 0]],
    [caja(0.08, 0.014, 0.02), D.roca, [-0.32, 0.062, 0]],
  ])
  // El humo, que se va hacia atrás.
  const humo = objetivoDelPais(L, 'DEU')
  ;([[-0.17, 0.585, 0.034], [-0.09, 0.63, 0.044], [0.02, 0.67, 0.055]] as const).forEach(([x, y, r]) => {
    P.push(pieza(new THREE.IcosahedronGeometry(r, 0), D.nieve, [x, y, 0.56], humo, [x * 9, x * 5, 0]))
  })
  // Bélgica: el ténder, con el carbón asomando.
  vagon('BEL', 0.38, [
    [caja(0.36, 0.115, 0.13), D.vegetacion, [0, 0.137, 0]],
    ...([[-0.1, 0.055], [0.01, 0.068], [0.11, 0.055]] as Punto[]).map(([x, r]): Parte => [new THREE.OctahedronGeometry(r, 0), D.roca, [x, 0.2, 0], [0.5, x * 9, 0.4]]),
  ])
  // Lituania: los troncos que salían por el puerto de Memel, entre sus estacas.
  vagon('LTU', 0.44, [
    ...([[-0.04, 0.115], [0.04, 0.115], [0, 0.183]] as Punto[]).flatMap(([z, y]): Parte[] => [
      [alLargo(cilindro(0.038, 0.038, 0.44, 8)), madera, [0, y, z]],
      [alLargo(cilindro(0.028, 0.028, 0.006, 16)), D.arena, [0.222, y, z]],
    ]),
    ...[-0.13, 0.13].flatMap((x) => [-0.084, 0.084].map((z): Parte => [caja(0.016, 0.16, 0.01), D.roca, [x, 0.14, z]])),
  ])
  // Rusia: un coche de pasajeros del Ferrocarril del Este, que unía Berlín con Königsberg.
  vagon('RUS', 0.46, [
    [cabina(0.45, 0.155, 0.125, [-0.19, -0.11, -0.03, 0.05, 0.13].map((x) => [x, 0.065, 0.055, 0.06])), D.ocre, [0, 0.08, 0]],
    [techoCurvo(0.48, 0.145, 0.03), D.roca, [0, 0.235, 0]],
    [caja(0.34, 0.025, 0.05), D.muroSombra, [0, 0.285, 0]],
  ])
  // Francia: un vagón de toneles, con el vino de Alsacia.
  vagon('FRA', 0.46, [-0.112, 0.112].flatMap((x): Parte[] => [
    [alLargo(torno([[0, -0.1], [0.06, -0.1], [0.082, -0.035], [0.082, 0.035], [0.06, 0.1], [0, 0.1]], 10)), D.arena, [x, 0.165, 0]],
    ...[-0.04, 0.04].map((dx): Parte => [alLargo(cilindro(0.086, 0.086, 0.014, 16)), D.acento, [x + dx, 0.165, 0], undefined, { metal: true }]),
    [cilindro(0.016, 0.016, 0.025, 6), D.roca, [x, 0.255, 0]],
  ]))
  // Polonia: un vagón de carga cerrado, para el grano de Posnania, con la garita del guardafrenos.
  vagon('POL', 0.44, [
    [caja(0.35, 0.15, 0.125), D.techo, [-0.04, 0.155, 0]],
    [caja(0.11, 0.125, 0.135), D.muroSombra, [-0.04, 0.147, 0]],
    [techoCurvo(0.36, 0.145, 0.035), D.roca, [-0.04, 0.23, 0]],
    [caja(0.07, 0.22, 0.1), D.techo, [0.18, 0.19, 0]],
    [techoCurvo(0.09, 0.12, 0.025), D.roca, [0.18, 0.3, 0]],
  ])
  // Dinamarca: los tarros de leche de los tambos del Schleswig.
  vagon('DNK', 0.44, [
    [caja(0.44, 0.03, 0.125), madera, [0, 0.09, 0]],
    ...[-0.14, 0, 0.14].map((x): Parte => [torno([[0, 0], [0.056, 0], [0.056, 0.11], [0.03, 0.145], [0.036, 0.175], [0, 0.175]], 8), D.hielo, [x, 0.105, 0]]),
  ])
  // Escenografía: unos abetos en el medio.
  ;([[-0.3, -0.05, 0.22], [-0.16, -0.2, 0.28], [0.3, -0.1, 0.24], [0.14, 0.1, 0.16], [0.2, -0.26, 0.2]] as const).forEach(([x, z, h]) => {
    P.push(pieza(cono(h * 0.32, h * 0.6, 7), D.vegetacion, [x, PISO + h * 0.42, z], 'escena'))
    P.push(pieza(cono(h * 0.22, h * 0.5, 7), D.vegetacion, [x, PISO + h * 0.78, z], 'escena'))
    P.push(pieza(cilindro(0.012, 0.012, h * 0.14, 5), madera, [x, PISO + h * 0.07, z], 'escena'))
  })
  // El zepelín, en su varilla.
  const Y = 1.03, zepelin: Parte[] = [
    [alLargo(torno([[0, -0.4], [0.03, -0.36], [0.07, -0.22], [0.08, -0.05], [0.08, 0.15], [0.062, 0.29], [0.035, 0.37], [0, 0.4]], 10)), D.muroSombra, [0, 0, 0]],
    [caja(0.1, 0.19, 0.008), D.acento, [-0.31, 0, 0]],
    [caja(0.1, 0.008, 0.19), D.acento, [-0.31, 0, 0]],
    [caja(0.12, 0.03, 0.04), madera, [0.06, -0.095, 0]],
  ]
  for (const [g, c, [x, y, z]] of zepelin) P.push(pieza(g.rotateY(PI + 0.2), c, [-x * Math.cos(0.2), Y + y, z + x * Math.sin(0.2)], 'todos'))
  P.push(pieza(cilindro(0.006, 0.006, Y - 0.08 - PISO, 6), D.acento, [0, (Y - 0.08 + PISO) / 2, 0], 'todos', undefined, { metal: true }))
  return { piezas: P }
}
