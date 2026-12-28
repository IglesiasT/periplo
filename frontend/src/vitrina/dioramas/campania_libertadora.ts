import * as THREE from 'three'
import type { Constructor, Pieza } from '../piezas'
import { bandera, caja, cilindro, cono, esfera, objetivoDe, PI, pieza } from '../piezas'
import { type Lugar, type Parte, mapa } from './mapa'

/**
 * La costa del Pacífico de la Campaña Libertadora. No va por lon/lat: de Mendoza a Guayaquil el mapa es una tira larga
 * y angosta, así que está acortado de norte a sur y ensanchado al pie de los Andes. Son medidas del diorama, con el
 * norte al fondo, como en los otros mapas.
 */
const PACIFICO: [number, number][] = [
  [-0.1, -0.74], [-0.12, -0.5], [-0.24, -0.22], [-0.27, -0.1], [-0.2, 0.04], [-0.17, 0.14], [-0.32, 0.31], [-0.5, 0.42],
  [-0.55, 0.52], [-0.35, 0.68], [0, 0.76], [0.4, 0.65], [0.66, 0.38], [0.76, 0], [0.66, -0.38], [0.4, -0.65], [0.12, -0.75],
]

/**
 * De Mendoza a Guayaquil: las dos columnas que cruzan los Andes y se juntan en Chacabuco, la flota que zarpa de
 * Valparaíso y la costa del Perú. Cada etapa es una escena y el tramo que llega a ella, por tierra o por mar.
 */
export const campania_libertadora: Constructor = (L, colores) => {
  const { diorama: D, madera } = colores
  const P: Pieza[] = []
  const m = mapa(P, colores, PACIFICO, [0, 0], 1, 1)
  const [mendoza, sanJuan, santiago, maule, valparaiso, ica, lima, guayaquil] =
    ['AR-M', 'AR-J', 'CL-RM', 'CL-ML', 'CL-VS', 'PE-ICA', 'PER-591', 'EC-G'].map((c) => objetivoDe(L, c))
  // Los Andes, con el paso abierto entre Cuyo y Chile; el Titicaca y la selva, al norte.
  ;([[0.25, 0.57, 0.11], [0.25, 0.41, 0.24], [0.25, 0.03, 0.26], [0.19, -0.15, 0.24], [0.07, -0.31, 0.2], [-0.08, -0.46, 0.18], [-0.23, -0.58, 0.15]] as const)
    .forEach(([x, z, h]) => {
      // El de más adelante va petiso: si no, tapa el campamento de Mendoza.
      const r = Math.min(0.1, h * 0.6)
      P.push(pieza(cono(r, h, 5), D.roca, [x, 0.1 + h / 2, z], 'escena', [0, x * 9, 0]))
      P.push(pieza(cono(r * 0.36, h * 0.33, 5), D.nieve, [x, 0.1 + h * 0.845, z], 'escena', [0, x * 9, 0]))
    })
  P.push(pieza(cilindro(0.045, 0.045, 0.006, 12), D.agua, [0.31, 0.103, -0.2], 'escena'))
  ;([[0.18, -0.52], [0.3, -0.45], [0.1, -0.62], [0.42, -0.36], [0.28, -0.6], [0.45, -0.5]] as const).forEach(([x, z], i) => {
    P.push(pieza(cono(0.04, 0.09 + (i % 3) * 0.02, 6), D.vegetacion, [x, 0.145 + (i % 3) * 0.01, z], 'escena'))
  })
  /** Una derrota en el mar: trazos sueltos sobre el agua. */
  const derrota = (lugares: Lugar[], o: number) => lugares.slice(1).forEach(([x, norte], i) => {
    const [px, pn] = lugares[i], dx = x - px, dz = pn - norte
    P.push(pieza(caja(0.012, 0.004, Math.hypot(dx, dz) * 0.6), D.muro, [(x + px) / 2, 0.053, -(norte + pn) / 2], o, [0, Math.atan2(dx, dz), 0]))
  })
  // Las dos columnas: por San Juan y Los Patos, y directo desde Mendoza. Se juntan antes de Chacabuco.
  m.linea([[0.5, -0.42], [0.55, -0.26], [0.5, -0.1]], D.muroSombra, 0.018, sanJuan)
  m.linea([[0.5, -0.1], [0.3, -0.18], [0.16, -0.23], [0.04, -0.27]], D.muroSombra, 0.018, santiago)
  m.linea([[0.5, -0.42], [0.34, -0.26], [0.16, -0.23]], D.muroSombra, 0.018, santiago)
  m.linea([[0.04, -0.27], [0.07, -0.42], [0.03, -0.57]], D.muroSombra, 0.018, maule)
  m.linea([[0.04, -0.27], [-0.06, -0.2], [-0.16, -0.12]], D.muroSombra, 0.018, valparaiso)
  derrota([[-0.28, -0.11], [-0.35, -0.09], [-0.42, -0.04], [-0.45, 0.03], [-0.43, 0.1], [-0.36, 0.14], [-0.28, 0.15], [-0.2, 0.14]], ica)
  m.linea([[-0.06, 0.15], [-0.14, 0.22], [-0.2, 0.32]], D.muroSombra, 0.018, lima)
  derrota([[-0.35, 0.3], [-0.42, 0.29], [-0.5, 0.32], [-0.56, 0.38], [-0.56, 0.45]], guayaquil)
  // Mendoza: las carpas de El Plumerillo y una bandera celeste y blanca.
  const carpa = (dx: number, dz: number, r = 0.045): Parte => [cono(r, r * 1.5, 4), D.muro, [dx, r * 0.75, dz], [0, PI / 4, 0]]
  m.emblema(mendoza, [0.5, -0.42], [
    carpa(-0.055, 0.05), carpa(0.05, 0.06), carpa(0.07, -0.04), carpa(-0.02, 0.12, 0.038),
    [cilindro(0.005, 0.005, 0.17, 5), madera, [0, 0.085, 0]],
    [caja(0.04, 0.055, 0.004), D.cielo, [0.022, 0.14, 0]],
    [caja(0.04, 0.055, 0.004), D.blanco, [0.062, 0.14, 0]],
  ])
  // San Juan: las mulas camino al paso de Los Patos, con la carga y un jinete.
  m.emblema(sanJuan, [0.5, -0.1], [-0.075, 0, 0.075].flatMap((dx, i): Parte[] => [
    [caja(0.045, 0.022, 0.02), madera, [dx, 0.036, 0]],
    [caja(0.012, 0.028, 0.012), madera, [dx - 0.027, 0.052, 0]],
    [caja(0.02, 0.012, 0.01), madera, [dx - 0.034, 0.064, 0]],
    ...[-0.016, 0.016].map((p): Parte => [caja(0.006, 0.026, 0.014), madera, [dx + p, 0.013, 0]]),
    ...(i === 0
      ? [[cilindro(0.007, 0.012, 0.034, 6), D.cielo, [dx, 0.064, 0]], [esfera(0.008, 8, 6), D.arena, [dx, 0.088, 0]]] as Parte[]
      : [[caja(0.024, 0.02, 0.034), D.techo, [dx, 0.055, 0]]] as Parte[]),
  ]))
  // Santiago: el Templo Votivo de Maipú, con un cañón adelante.
  m.emblema(santiago, [0.04, -0.27], [
    [caja(0.1, 0.02, 0.05), D.muroSombra, [0, 0.01, -0.03]],
    [caja(0.022, 0.17, 0.03), D.muro, [-0.02, 0.095, -0.03], [0, 0, -0.07]],
    [caja(0.022, 0.17, 0.03), D.muro, [0.02, 0.095, -0.03], [0, 0, 0.07]],
    [cilindro(0.009, 0.012, 0.06, 8), D.roca, [0, 0.026, 0.045], [0, 0, 1.3]],
    ...[-0.012, 0.012].map((dz): Parte => [cilindro(0.016, 0.016, 0.005, 10), madera, [0.006, 0.016, 0.045 + dz], [PI / 2, 0, 0]]),
  ])
  // Maule: la sorpresa de Cancha Rayada, el campamento deshecho de noche.
  m.emblema(maule, [0.03, -0.58], [
    [cono(0.045, 0.06, 4), D.muroSombra, [-0.055, 0.022, 0.01], [0, 0.3, 1]],
    carpa(0.06, 0.02, 0.036),
    [cilindro(0.005, 0.005, 0.13, 5), madera, [0.01, 0.045, -0.03], [0, 0, -0.95]],
    ...[0.4, 1.5, 2.6].map((a): Parte => [cilindro(0.005, 0.005, 0.05, 5), madera, [0, 0.006, 0.05], [PI / 2, 0, a]]),
    [cono(0.014, 0.036, 5), D.acento, [0, 0.024, 0.05]],
  ])
  // Valparaíso: las casas del puerto y la flota que ya zarpó.
  m.emblema(valparaiso, [-0.16, -0.12], [
    ...([[-0.03, 0.02, D.muro], [0.02, 0.035, D.ocre], [0.0, -0.03, D.malva]] as const).flatMap(([dx, dz, c]): Parte[] => [
      [caja(0.036, 0.034, 0.03), c, [dx, 0.017, dz]],
      [cono(0.028, 0.02, 4), D.techo, [dx, 0.044, dz], [0, PI / 4, 0]],
    ]),
    [caja(0.09, 0.008, 0.016), madera, [-0.11, -0.022, 0.0]],
  ])
  ;([[-0.38, 0.2, 1.15], [-0.52, 0.1, 0.95], [-0.34, 0.42, 0.95]] as const).forEach(([x, z, e]) => {
    const casco = caja(0.1, 0.028, 0.034)
    P.push(pieza(casco.scale(e, e, e), madera, [x, 0.05 + 0.014 * e, z], valparaiso))
    for (const [dx, h] of [[-0.028, 0.09], [0.022, 0.11]]) {
      P.push(pieza(cilindro(0.003, 0.003, h * e, 4), madera, [x + dx * e, 0.05 + (0.028 + h / 2) * e, z], valparaiso))
      P.push(pieza(caja(0.004, h * 0.6 * e, 0.056 * e), D.blanco, [x + dx * e - 0.005, 0.05 + (0.034 + h / 2) * e, z], valparaiso, [0, 0.5, 0]))
    }
  })
  // Ica: el Candelabro de Paracas, dibujado en la ladera que mira al mar.
  m.emblema(ica, [-0.06, 0.13], [
    [cono(0.11, 0.13, 4), D.ocre, [0, 0.065, 0], [0, PI / 4, 0]],
    // Los trazos van apoyados en la cara de adelante, con su misma inclinación.
    ...([[0, 0.052, 0.007, 0.075], [-0.021, 0.055, 0.007, 0.032], [0.021, 0.055, 0.007, 0.032], [0, 0.04, 0.049, 0.007]] as const)
      .map(([dx, h, ancho, alto]): Parte => [caja(ancho, alto, 0.004), D.blanco, [dx, h, 0.0778 * (1 - h / 0.13) + 0.002], [-0.54, 0, 0]]),
  ])
  // Lima: la catedral de las dos torres y la bandera de la independencia.
  const tela = new THREE.PlaneGeometry(0.075, 0.05, 10, 3)
  tela.translate(0.0375, 0, 0)
  m.emblema(lima, [-0.21, 0.32], [
    [caja(0.05, 0.055, 0.05), D.muro, [0, 0.0275, 0]],
    ...[-0.038, 0.038].flatMap((dx): Parte[] => [
      [caja(0.028, 0.085, 0.032), D.muroSombra, [dx, 0.0425, 0.01]],
      [cono(0.02, 0.03, 4), D.roca, [dx, 0.1, 0.01], [0, PI / 4, 0]],
    ]),
    [caja(0.014, 0.028, 0.004), madera, [0, 0.014, 0.027]],
    [cilindro(0.003, 0.003, 0.12, 4), madera, [0, 0.115, 0]],
    [tela, D.blanco, [0, 0.15, 0], undefined, { bandera: bandera('PER') }],
  ])
  // Guayaquil: el Hemiciclo de la Rotonda, con San Martín y Bolívar.
  m.emblema(guayaquil, [-0.4, 0.49], [
    [cilindro(0.075, 0.08, 0.012, 20), D.muroSombra, [0, 0.006, 0]],
    ...Array.from({ length: 6 }, (_, k): Parte => {
      const a = PI + (k / 5) * PI
      return [cilindro(0.007, 0.007, 0.09, 6), D.muro, [Math.cos(a) * 0.06, 0.057, Math.sin(a) * 0.06]]
    }),
    [new THREE.TorusGeometry(0.06, 0.009, 5, 16, PI), D.muro, [0, 0.105, 0], [-PI / 2, 0, 0]],
    ...([[-0.014, D.cielo], [0.014, D.acento]] as const).flatMap(([dx, c]): Parte[] => [
      [cilindro(0.007, 0.011, 0.04, 6), c, [dx, 0.032, 0.01]],
      [esfera(0.008, 8, 6), D.arena, [dx, 0.06, 0.01]],
    ]),
  ])
  return { piezas: P }
}
