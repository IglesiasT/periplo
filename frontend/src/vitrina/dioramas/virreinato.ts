import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, esfera, objetivoDelPais, PI } from '../piezas'
import { mapa } from './mapa'

/** El Virreinato del Río de la Plata en 1776, simplificado: del Alto Perú a la Patagonia, con la Banda Oriental. */
const VIRREINATO: [number, number][] = [
  [-70, -14], [-64, -12.5], [-58, -16], [-57.5, -22], [-54, -25], [-53.5, -27.5], [-53.2, -33.5], [-57.5, -35],
  [-58.5, -38.5], [-62.5, -39], [-65, -42], [-67.5, -46], [-69, -51], [-68.5, -53], [-71.5, -53.5], [-74, -50],
  [-75.5, -46], [-73.5, -41], [-70.5, -33], [-70.3, -26], [-70.3, -18.5],
]

/**
 * El virreinato de 1776 sobre el mapa: el Camino Real que sube de Buenos Aires a Potosí y un edificio de la época
 * por cada país de hoy que tiene tierra de entonces. Los objetivos se cumplen con regiones de cada país.
 */
export const virreinato: Constructor = (L, colores) => {
  const { diorama: D, madera } = colores
  const P: Pieza[] = []
  const m = mapa(P, colores, VIRREINATO, [-62, -33], 0.031, 1.3)
  m.montanias([[-69.5, -30], [-70.5, -36], [-71.5, -42], [-72.5, -47]])
  // El Paraná y el Río de la Plata, y el Camino Real con sus postas: Córdoba, Tucumán, Salta.
  m.linea([[-54.6, -25.6], [-58.8, -27.5], [-60.7, -32.9], [-58.5, -34.2]], D.agua, 0.014)
  m.linea([[-58.4, -34.6], [-64.2, -31.4], [-65.2, -26.8], [-65.4, -24.8], [-65.75, -19.6]], D.muroSombra, 0.01)
  const pais = (adm0: string, iso: string) => objetivoDelPais(L, adm0, iso)
  // Argentina: el Cabildo de Buenos Aires, con su torre.
  m.emblema(pais('ARG', 'AR'), [-58.6, -35.2], [
    [caja(0.09, 0.035, 0.03), D.muro, [0, 0.0175, 0]],
    [caja(0.09, 0.02, 0.028), D.muroSombra, [0, 0.045, 0]],
    [caja(0.022, 0.05, 0.022), D.muro, [0, 0.08, 0]],
    [cono(0.02, 0.03, 4), D.techo, [0, 0.12, 0], [0, PI / 4, 0]],
  ])
  // Uruguay, la Banda Oriental: el portón de la Ciudadela de Montevideo.
  m.emblema(pais('URY', 'UY'), [-55.4, -33.6], [
    [caja(0.018, 0.05, 0.02), D.arena, [-0.025, 0.025, 0]],
    [caja(0.018, 0.05, 0.02), D.arena, [0.025, 0.025, 0]],
    [caja(0.07, 0.015, 0.022), D.arena, [0, 0.0575, 0]],
    // El frontón: un prisma de tres lados, con la punta para arriba.
    [cilindro(0.028, 0.028, 0.02, 3), D.arena, [0, 0.074, 0], [-PI / 2, 0, 0]],
  ])
  // Paraguay: una casa colonial de Asunción, con su techo de tejas.
  m.emblema(pais('PRY', 'PY'), [-57.6, -25.3], [
    [caja(0.07, 0.03, 0.04), D.muro, [0, 0.015, 0]],
    [cono(0.056, 0.03, 4), D.techo, [0, 0.045, 0], [0, PI / 4, 0]],
  ])
  // Bolivia, el Alto Perú: el Cerro Rico de Potosí y la boca de la mina.
  m.emblema(pais('BOL', 'BO'), [-65.75, -19.6], [
    [cono(0.07, 0.12, 7), D.techo, [0, 0.06, 0]],
    [caja(0.016, 0.02, 0.01), D.roca, [0, 0.012, 0.05]],
  ])
  // Perú (Puno): una balsa de totora en el Titicaca.
  m.emblema(pais('PER', 'PE'), [-69.5, -15.8], [
    [cilindro(0.075, 0.075, 0.006, 20), D.agua, [0, 0.003, 0]],
    [caja(0.05, 0.012, 0.016), D.arena, [0, 0.012, 0]],
    [cono(0.009, 0.03, 5), D.arena, [0.03, 0.02, 0], [0, 0, -1.1]],
    [cono(0.009, 0.03, 5), D.arena, [-0.03, 0.02, 0], [0, 0, 1.1]],
    [cono(0.02, 0.045, 3), D.muro, [0, 0.04, 0]],
  ])
  // Chile (Atacama): la iglesia de adobe de San Pedro, entre dunas.
  m.emblema(pais('CHL', 'CL'), [-68.4, -23.2], [
    [esfera(0.04, 10, 6, 0, PI * 2, 0, PI / 2), D.arena, [-0.04, 0, 0.02]],
    [caja(0.05, 0.03, 0.03), D.muro, [0.01, 0.015, 0]],
    [caja(0.018, 0.05, 0.018), D.muro, [0.045, 0.025, 0]],
    [cono(0.014, 0.025, 4), madera, [0.045, 0.0625, 0], [0, PI / 4, 0]],
  ])
  // Brasil (Rio Grande do Sul): la fachada en ruinas de la reducción de São Miguel.
  m.emblema(pais('BRA', 'BR'), [-54.3, -28.6], [
    [caja(0.07, 0.06, 0.012), D.arena, [0, 0.03, 0]],
    [caja(0.022, 0.085, 0.022), D.arena, [0.045, 0.0425, 0]],
    [cilindro(0.03, 0.03, 0.012, 3), D.arena, [-0.005, 0.07, 0], [-PI / 2, 0, 0]],
  ])
  return { piezas: P }
}
