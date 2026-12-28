import * as THREE from 'three'
import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, esfera, objetivoDe, PI } from '../piezas'
import { type Lugar, type Parte, mapa } from './mapa'

/** Europa del Rin al Volga, simplificada: el Báltico, el Mar Negro y el Adriático quedan de agua. */
const EUROPA_ORIENTAL: [number, number][] = [
  [13, 45.5], [9, 45.2], [6.5, 47.5], [6, 50], [7, 53.3], [10.8, 54], [14, 54], [18.5, 54.6], [21, 55.5], [21.5, 57.5],
  [24, 57.2], [23.7, 59.2], [30, 60], [29, 62.5], [37, 63.5], [45, 59.5], [50.5, 54], [51.5, 49], [50, 46], [47, 45],
  [47.5, 42.5], [46, 40.5], [41.5, 41.3], [39, 43.8], [37, 45.2], [35, 45], [33.5, 44.5], [32.5, 46], [30.5, 46],
  [28.7, 44], [28, 42], [28.5, 41], [26, 40.8], [23.5, 40.3], [23.5, 38], [21.5, 37.2], [20.5, 39.2], [19.4, 40.5],
  [19.4, 42], [15.5, 44],
]

/**
 * El bloque del Este sobre el mapa de Europa, detrás del Telón de Acero: un edificio por país, y para la Unión
 * Soviética, que se queda con medio mapa, el Kremlin, San Basilio y un cohete Vostok.
 */
export const pacto_de_varsovia: Constructor = (L, colores) => {
  const { diorama: D, madera } = colores
  const P: Pieza[] = []
  // A esta latitud un grado de latitud mide una vez y media uno de longitud: sin estirarlo, Europa sale aplastada.
  const en = ([lon, lat]: Lugar): Lugar => [lon, (lat - 49) * 1.5]
  const m = mapa(P, colores, EUROPA_ORIENTAL.map(en), [28, 0], 0.031, 1)
  const [urss, polonia, alemania, checoslovaquia, hungria, rumania, bulgaria, albania] =
    ['RUS', 'POL', 'DE-BE', 'CZE', 'HUN', 'ROU', 'BGR', 'ALB'].map((c) => objetivoDe(L, c))
  // Los Cárpatos y el Cáucaso; el Danubio y el Volga; los bosques del norte.
  m.montanias(([[24.2, 48.9], [27, 47.9], [41, 43.4], [43.3, 42.9], [45.4, 42.2]] as Lugar[]).map(en))
  m.linea(([[9.5, 48.3], [13.5, 48.4], [16.8, 48.1], [18.9, 47.8], [19, 46], [21.5, 44.7], [25, 43.8], [27.9, 44.2]] as Lugar[]).map(en), D.agua, 0.012)
  m.linea(([[35, 57.2], [40, 57.8], [45, 56.2], [49, 55], [47.5, 52], [45, 49], [47, 46.6]] as Lugar[]).map(en), D.agua, 0.014)
  ;([[33, 60.6], [36, 61.6], [40.5, 60], [43.5, 59.2], [29.5, 57.6], [32.5, 58.2]] as Lugar[]).map(en).forEach((lugar, i) => {
    m.emblema('escena', lugar, [[cono(0.028, 0.07 + (i % 3) * 0.015, 6), D.vegetacion, [0, 0.035 + (i % 3) * 0.0075, 0]]])
  })
  // El Telón de Acero: la frontera occidental de los firmantes, del Báltico a Hungría.
  m.linea(([[10.8, 53.9], [11, 52.3], [10.2, 51], [12.3, 50.2], [13.9, 48.7], [16.9, 48.3], [16.3, 46.7], [18.6, 45.8]] as Lugar[]).map(en),
    D.roca, 0.007, 'escena', 0.024)
  // Alemania Oriental: la torre de televisión de Berlín, entre bloques de viviendas.
  m.emblema(alemania, en([13.2, 52.4]), [
    [cilindro(0.005, 0.012, 0.15, 10), D.muro, [0, 0.075, 0]],
    [esfera(0.019, 14, 10), D.blanco, [0, 0.14, 0], undefined, { metal: true, suave: true }],
    [cilindro(0.0015, 0.004, 0.07, 6), D.acento, [0, 0.19, 0]],
    [caja(0.06, 0.03, 0.016), D.muroSombra, [-0.015, 0.015, 0.035]],
    [caja(0.016, 0.04, 0.04), D.muroSombra, [0.04, 0.02, -0.005]],
  ])
  // Polonia: el Palacio de la Cultura de Varsovia.
  m.emblema(polonia, en([20.8, 52.3]), [
    [caja(0.1, 0.035, 0.07), D.arena, [0, 0.0175, 0]],
    [caja(0.045, 0.09, 0.045), D.arena, [0, 0.08, 0]],
    [caja(0.03, 0.03, 0.03), D.muro, [0, 0.14, 0]],
    [cono(0.012, 0.06, 6), D.muroSombra, [0, 0.185, 0]],
    ...[-0.042, 0.042].flatMap((dx) => [-0.027, 0.027].map((dz): Parte => [caja(0.014, 0.05, 0.014), D.muro, [dx, 0.025, dz]])),
  ])
  // Checoslovaquia: la iglesia de Týn, en Praga, con sus dos agujas.
  m.emblema(checoslovaquia, en([15.9, 49.8]), [
    [caja(0.05, 0.04, 0.06), D.muroSombra, [0, 0.02, -0.02]],
    ...[-0.02, 0.02].flatMap((dx): Parte[] => [
      [caja(0.022, 0.075, 0.022), D.muroSombra, [dx, 0.0375, 0.015]],
      [cono(0.015, 0.05, 4), D.roca, [dx, 0.1, 0.015], [0, PI / 4, 0]],
    ]),
    [caja(0.022, 0.028, 0.02), D.ocre, [-0.05, 0.014, 0.015]],
    [cono(0.018, 0.016, 4), D.techo, [-0.05, 0.036, 0.015], [0, PI / 4, 0]],
  ])
  // Hungría: el Parlamento de Budapest, a orillas del Danubio.
  m.emblema(hungria, en([20, 46.9]), [
    [caja(0.12, 0.03, 0.032), D.muro, [0, 0.015, 0]],
    [cilindro(0.017, 0.019, 0.03, 10), D.muro, [0, 0.045, 0]],
    [esfera(0.018, 12, 6, 0, PI * 2, 0, PI / 2), D.techo, [0, 0.06, 0], undefined, { suave: true }],
    [cono(0.004, 0.025, 6), D.techo, [0, 0.088, 0]],
    ...[-0.056, -0.028, 0.028, 0.056].map((dx): Parte => [cono(0.006, 0.05, 5), D.muroSombra, [dx, 0.045, 0.012]]),
  ])
  // Rumania: el castillo de Bran sobre su peñasco.
  m.emblema(rumania, en([25.6, 45.7]), [
    [cilindro(0.035, 0.05, 0.035, 7), D.roca, [0, 0.0175, 0]],
    [caja(0.045, 0.035, 0.032), D.muro, [0, 0.0525, 0]],
    [cono(0.034, 0.022, 4), D.techo, [0, 0.081, 0], [0, PI / 4, 0]],
    [cilindro(0.011, 0.011, 0.065, 8), D.muro, [0.025, 0.066, 0.012]],
    [cono(0.015, 0.03, 8), D.techo, [0.025, 0.114, 0.012]],
  ])
  // Bulgaria: el platillo de Buzludzha, con su torre.
  m.emblema(bulgaria, en([25, 42.6]), [
    [cono(0.065, 0.03, 8), D.salvia, [0, 0.015, 0]],
    [cilindro(0.045, 0.022, 0.018, 20), D.muroSombra, [-0.008, 0.036, 0]],
    [cilindro(0.026, 0.045, 0.012, 20), D.muro, [-0.008, 0.051, 0]],
    [caja(0.018, 0.085, 0.011), D.muroSombra, [0.046, 0.052, -0.005]],
    [caja(0.01, 0.01, 0.012), D.acento, [0.046, 0.08, -0.005]],
  ])
  // Albania: los búnkeres.
  m.emblema(albania, en([20.2, 41]), ([[0, 0.012, 0.026], [0.05, -0.014, 0.02], [0.01, -0.045, 0.018]] as const).flatMap(([dx, dz, r]): Parte[] => [
    [cilindro(r, r * 1.05, r * 0.5, 14), D.muroSombra, [dx, r * 0.25, dz]],
    [esfera(r, 14, 6, 0, PI * 2, 0, PI / 2), D.muro, [dx, r * 0.5, dz], undefined, { suave: true }],
    [caja(r * 1.1, r * 0.22, 0.006), D.roca, [dx, r * 0.45, dz + r * 1.02]],
  ]))
  // Unión Soviética: la torre Spásskaya y la muralla del Kremlin, San Basilio y un Vostok en su rampa.
  const estrella = new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 0.007 : 0.017, a = (i / 10) * PI * 2 + PI / 2
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)
  }))
  m.emblema(urss, en([35.6, 54.6]), [
    [caja(0.13, 0.04, 0.016), D.techo, [0, 0.02, 0]],
    ...[-0.05, -0.025, 0.025, 0.05].map((dx): Parte => [caja(0.012, 0.012, 0.016), D.techo, [dx, 0.046, 0]]),
    [caja(0.036, 0.11, 0.036), D.techo, [0, 0.055, 0]],
    [caja(0.026, 0.03, 0.026), D.muro, [0, 0.125, 0]],
    [cono(0.02, 0.055, 4), D.vegetacion, [0, 0.1675, 0], [0, PI / 4, 0]],
    [new THREE.ExtrudeGeometry(estrella, { depth: 0.004, bevelEnabled: false }), D.acento, [0, 0.207, -0.002]],
  ])
  m.emblema(urss, en([41.3, 53.6]), [
    [caja(0.075, 0.025, 0.06), D.muro, [0, 0.0125, 0]],
    ...([[0, 0, 0.09, 0.02, D.acento], [-0.027, 0.018, 0.045, 0.015, D.cielo], [0.027, 0.018, 0.05, 0.015, D.salvia],
      [-0.027, -0.02, 0.058, 0.015, D.ocre], [0.027, -0.02, 0.042, 0.015, D.malva]] as const).flatMap(([dx, dz, alto, r, c]): Parte[] => [
      [cilindro(r * 0.6, r * 0.75, alto, 8), D.techo, [dx, 0.02 + alto / 2, dz]],
      // La cúpula de cebolla: una esfera con su punta.
      [esfera(r, 12, 8), c, [dx, 0.02 + alto + r * 0.7, dz], undefined, { suave: true }],
      [cono(r * 0.55, r * 1.5, 8), c, [dx, 0.02 + alto + r * 2.1, dz]],
    ]),
  ])
  m.emblema(urss, en([48, 49.2]), [
    [cilindro(0.05, 0.055, 0.01, 12), D.muroSombra, [0, 0.005, 0]],
    ...[0, 1, 2, 3].map((k): Parte => [cono(0.012, 0.075, 8), D.muroSombra, [Math.cos(k * PI / 2) * 0.017, 0.0475, Math.sin(k * PI / 2) * 0.017]]),
    [cilindro(0.011, 0.013, 0.13, 12), D.blanco, [0, 0.075, 0], undefined, { suave: true }],
    [cono(0.013, 0.04, 12), D.acento, [0, 0.16, 0], undefined, { suave: true }],
    ...[-0.038, 0.038].map((dx): Parte => [caja(0.006, 0.09, 0.006), madera, [dx, 0.052, 0], [0, 0, dx * 5]]),
  ])
  return { piezas: P }
}
