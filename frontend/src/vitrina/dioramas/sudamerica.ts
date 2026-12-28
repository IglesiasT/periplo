import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, esfera, objetivoDelPais, PI } from '../piezas'
import { type Parte, mapa } from './mapa'

/** El contorno de Sudamérica, simplificado: lon/lat de norte a sur por la costa atlántica y de vuelta por la del Pacífico. */
const SUDAMERICA: [number, number][] = [
  [-77.3, 8.5], [-71.5, 12.4], [-63, 10.7], [-60, 8.5], [-52, 5], [-50, 0], [-44, -2.5], [-35, -5.5], [-39, -13],
  [-41, -22], [-48.5, -26], [-53, -33.7], [-57.5, -35], [-58.5, -38.5], [-62.5, -39], [-65, -42], [-67.5, -46],
  [-69, -51], [-68.5, -53], [-71.5, -53.5], [-74, -50], [-75.5, -46], [-73.5, -41], [-71.6, -33], [-70.3, -18.5],
  [-76, -14], [-81.3, -5], [-80.5, 0], [-77.5, 4],
]

/** El continente sobre el agua, con la cordillera y el Amazonas, y un emblema chico por país en su lugar. */
export const sudamerica: Constructor = (L, colores) => {
  const { diorama: D, madera } = colores
  const P: Pieza[] = []
  const m = mapa(P, colores, SUDAMERICA, [-58, -21], 0.0215, 1.4)
  m.montanias([[-76.5, -7], [-72, 1.5], [-70, -37], [-71.5, -43], [-72.5, -48]])
  m.linea([[-73.5, -4], [-67, -3.5], [-60, -3], [-54, -2], [-50, -0.5]], D.agua)
  const pais = (adm0: string, iso: string) => objetivoDelPais(L, adm0, iso)
  // Brasil: el Cristo Redentor sobre el Corcovado.
  m.emblema(pais('BRA', 'BR'), [-43.2, -22.9], [
    [cono(0.06, 0.1, 6), D.roca, [0, 0.05, 0]],
    [cilindro(0.008, 0.014, 0.07, 6), D.muro, [0, 0.135, 0]],
    [caja(0.07, 0.01, 0.012), D.muro, [0, 0.155, 0]],
    [esfera(0.011, 8, 6), D.muro, [0, 0.18, 0]],
  ])
  // Argentina: el Obelisco.
  m.emblema(pais('ARG', 'AR'), [-60.5, -35], [
    [caja(0.05, 0.015, 0.05), D.muroSombra, [0, 0.0075, 0]],
    [cilindro(0.008, 0.016, 0.2, 4), D.muro, [0, 0.115, 0], [0, PI / 4, 0]],
    [cono(0.0115, 0.025, 4), D.muro, [0, 0.2275, 0], [0, PI / 4, 0]],
  ])
  // Uruguay: el faro de Colonia.
  m.emblema(pais('URY', 'UY'), [-55.2, -32.8], [
    [cilindro(0.012, 0.016, 0.1, 10), D.muro, [0, 0.05, 0]],
    [cilindro(0.0165, 0.0165, 0.015, 10), D.acento, [0, 0.06, 0]],
    [cilindro(0.01, 0.01, 0.015, 10), D.blanco, [0, 0.1075, 0], undefined, { metal: true }],
  ])
  // Paraguay: las ruinas de una misión jesuítica.
  m.emblema(pais('PRY', 'PY'), [-56.5, -25.5], [
    ...[-0.03, 0, 0.03].map((dx): Parte => [caja(0.012, 0.06, 0.012), D.arena, [dx, 0.03, 0]]),
    [caja(0.08, 0.012, 0.016), D.techo, [0, 0.066, 0]],
  ])
  // Bolivia: el salar de Uyuni y un volcán.
  m.emblema(pais('BOL', 'BO'), [-67.5, -20], [
    [cilindro(0.07, 0.07, 0.006, 20), D.nieve, [0, 0.003, 0]],
    [cono(0.035, 0.06, 7), D.roca, [0.05, 0.03, -0.03]],
  ])
  // Perú: las terrazas de Machu Picchu y el Huayna Picchu detrás.
  m.emblema(pais('PER', 'PE'), [-73.5, -13], [
    [caja(0.08, 0.015, 0.06), D.salvia, [0, 0.0075, 0]],
    [caja(0.065, 0.015, 0.045), D.salvia, [0, 0.0225, 0]],
    [caja(0.05, 0.015, 0.03), D.muroSombra, [0, 0.0375, 0]],
    [cono(0.03, 0.09, 5), D.vegetacion, [0.02, 0.045, -0.045]],
  ])
  // Chile: dos moáis.
  m.emblema(pais('CHL', 'CL'), [-71.6, -30.5], [-0.016, 0.016].flatMap((dz): Parte[] => [
    [caja(0.022, 0.06, 0.016), D.roca, [0, 0.03, dz]],
    [caja(0.026, 0.03, 0.022), D.roca, [0, 0.075, dz]],
  ]))
  // Ecuador: el monumento a la Mitad del Mundo.
  m.emblema(pais('ECU', 'EC'), [-78.5, -0.2], [
    [caja(0.035, 0.09, 0.035), D.muroSombra, [0, 0.045, 0]],
    [esfera(0.018, 10, 8), D.blanco, [0, 0.108, 0], undefined, { metal: true }],
  ])
  // Colombia: la muralla y la Torre del Reloj de Cartagena.
  m.emblema(pais('COL', 'CO'), [-74, 7], [
    [caja(0.07, 0.025, 0.02), D.arena, [0, 0.0125, 0.02]],
    [caja(0.022, 0.06, 0.022), D.muro, [0, 0.03, 0]],
    [cono(0.02, 0.03, 4), D.techo, [0, 0.075, 0], [0, PI / 4, 0]],
  ])
  // Venezuela: un tepuy con el Salto Ángel.
  m.emblema(pais('VEN', 'VE'), [-63.5, 5.8], [
    [cilindro(0.04, 0.05, 0.09, 7), D.roca, [0, 0.045, 0]],
    [caja(0.008, 0.08, 0.006), D.agua, [0, 0.045, 0.047]],
  ])
  // Guyana: la catedral de madera de Georgetown.
  m.emblema(pais('GUY', 'GY'), [-59.5, 6], [
    [caja(0.03, 0.035, 0.045), madera, [0, 0.0175, 0]],
    [cono(0.012, 0.06, 4), madera, [0, 0.065, 0], [0, PI / 4, 0]],
  ])
  // Surinam: una casa colonial de Paramaribo.
  m.emblema(pais('SUR', 'SR'), [-55, 3.3], [
    [caja(0.04, 0.03, 0.03), D.muro, [0, 0.015, 0]],
    [cono(0.035, 0.025, 4), D.techo, [0, 0.0425, 0], [0, PI / 4, 0]],
  ])
  return { piezas: P }
}
