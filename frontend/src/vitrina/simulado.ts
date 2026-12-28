/*
 * Logros de mentira para probar los dioramas sin el servidor: los usan los tests y las capturas (e2e/dioramas.mjs).
 * La app no lo importa.
 */
import * as THREE from 'three'
import { gabinete } from '../tema/atlas'
import type { Logro } from '../types'
import { type Constructor, construida } from './piezas'

type Simulado = Pick<Logro['objetivos'][number], 'regiones' | 'contenedoras'>

/** Un objetivo por región. */
const regiones = (...codigos: string[]): Simulado[] => codigos.map((c) => ({ regiones: [c], contenedoras: [] }))
/** Un objetivo por país que se cumple con provincias suyas, como los de `nacion_formable`: el país llega como contenedor. */
const enPaises = (...codigos: string[]): Simulado[] => codigos.map((c) => ({ regiones: [`${c}-0`], contenedoras: [c] }))

/**
 * Los objetivos de cada logro, en el orden en que los manda el backend (mapa/logros.py). Los que todavía no tienen
 * diorama también están: son los pendientes.
 */
export const OBJETIVOS: Record<string, Simulado[]> = {
  plata: regiones('AR-C', 'URY'),
  mercosur: regiones('ARG', 'BRA', 'PRY', 'URY'),
  noa: regiones('AR-Y', 'AR-A', 'AR-T', 'AR-K', 'AR-F', 'AR-G'),
  litoral: regiones('AR-S', 'AR-E', 'AR-W', 'AR-N'),
  cuyo: regiones('AR-M', 'AR-J', 'AR-D'),
  jurisdicciones: regiones('AR-A', 'AR-B', 'AR-C', 'AR-D', 'AR-E', 'AR-F', 'AR-G', 'AR-H', 'AR-J', 'AR-K', 'AR-L', 'AR-M',
    'AR-N', 'AR-P', 'AR-Q', 'AR-R', 'AR-S', 'AR-T', 'AR-U', 'AR-V', 'AR-W', 'AR-X', 'AR-Y', 'AR-Z'),
  // Los continentes se reconocen por el nombre; el resto, por su región.
  continentes: regiones('Sudamérica', 'Norteamérica', 'Europa', 'África', 'Asia', 'Oceanía'),
  qhapaq_nan: regiones('COL', 'ECU', 'PER', 'BOL', 'CHL', 'ARG'),
  patagonia: regiones('AR-Q', 'AR-R', 'AR-U', 'AR-Z', 'AR-V'),
  bosforo: regiones('TR-34', 'TR-34'),
  virreinato: enPaises('ARG', 'BOL', 'BRA', 'CHL', 'PRY', 'PER', 'URY'),
  sudamerica: regiones('ARG', 'BOL', 'BRA', 'CHL', 'COL', 'ECU', 'GUY', 'PRY', 'PER', 'SUR', 'URY', 'VEN'),
  pacto_de_varsovia: regiones('RUS', 'POL', 'DE-BE', 'CZE', 'HUN', 'ROU', 'BGR', 'ALB'),
  campania_libertadora: regiones('AR-M', 'AR-J', 'CL-RM', 'CL-ML', 'CL-VS', 'PE-ICA', 'PER-591', 'EC-G'),
  ruta_de_la_seda: regiones('CN-SN', 'CN-GS', 'CN-XJ', 'UZ-SA', 'UZ-BU', 'TM-M', 'IR-30', 'IRN-3216', 'IQ-BG', 'SY-HL', 'TR-34'),
  asiria: enPaises('CYP', 'EGY', 'IRQ', 'IRN', 'ISR', 'JOR', 'LBN', 'PSX', 'SYR', 'TUR'),
  babilonia: enPaises('SAU', 'IRQ', 'IRN', 'ISR', 'JOR', 'KWT', 'LBN', 'PSX', 'SYR', 'TUR'),
  roma: enPaises('WSB', 'ALB', 'DEU', 'AND', 'SAU', 'DZA', 'ARM', 'AUT', 'BIH', 'BGR', 'BEL', 'CYP', 'VAT', 'HRV', 'ESB',
    'EGY', 'SVN', 'ESP', 'FRA', 'GIB', 'GRC', 'GGY', 'HUN', 'IRQ', 'ISR', 'ITA', 'JEY', 'JOR', 'KOS', 'KWT', 'LBY', 'LIE',
    'LUX', 'LBN', 'MKD', 'MAR', 'MDA', 'MNE', 'MCO', 'PSX', 'NLD', 'PRT', 'GBR', 'CYN', 'ROU', 'SMR', 'SRB', 'SYR', 'CHE',
    'TUR', 'TUN', 'UKR'),
  bizancio: enPaises('WSB', 'ALB', 'SAU', 'DZA', 'BIH', 'BGR', 'CYP', 'VAT', 'HRV', 'ESB', 'EGY', 'SVN', 'ESP', 'GEO', 'GIB',
    'GRC', 'ISR', 'ITA', 'JOR', 'KOS', 'LBY', 'LBN', 'MKD', 'MAR', 'MDA', 'MNE', 'PSX', 'PRT', 'CYN', 'ROU', 'RUS', 'SMR',
    'SRB', 'SYR', 'TUR', 'TUN', 'UKR'),
  primer_reich: enPaises('DEU', 'AUT', 'BEL', 'HRV', 'SVN', 'FRA', 'ITA', 'LIE', 'LUX', 'NLD', 'CZE', 'SMR', 'CHE'),
  habsburgo: enPaises('DEU', 'AUT', 'BEL', 'HRV', 'SVK', 'SVN', 'HUN', 'ITA', 'LUX', 'POL', 'CZE', 'ROU', 'SRB', 'UKR'),
  otomano: enPaises('WSB', 'ALB', 'SAU', 'DZA', 'ARM', 'AZE', 'BHR', 'BIH', 'BGR', 'QAT', 'CYP', 'HRV', 'ESB', 'EGY', 'ERI',
    'SVK', 'GEO', 'GRC', 'HUN', 'IRQ', 'IRN', 'ISR', 'JOR', 'KOS', 'KWT', 'LBY', 'LBN', 'MKD', 'MDA', 'MNE', 'PSX', 'CYN',
    'ROU', 'RUS', 'SRB', 'SYR', 'SDN', 'SDS', 'TUR', 'TUN', 'UKR', 'YEM'),
  austria_hungria: enPaises('AUT', 'BIH', 'HRV', 'SVK', 'SVN', 'HUN', 'ITA', 'POL', 'CZE', 'ROU', 'SRB', 'UKR'),
  segundo_reich: enPaises('DEU', 'BEL', 'DNK', 'FRA', 'LTU', 'POL', 'RUS'),
  tercer_reich: enPaises('DEU', 'AUT', 'BLR', 'BEL', 'DNK', 'SVN', 'EST', 'FRA', 'GRC', 'GGY', 'JEY', 'LVA', 'LTU', 'LUX',
    'NOR', 'NLD', 'POL', 'CZE', 'RUS', 'SRB', 'UKR'),
}

/** El código con que se nombra un objetivo simulado: el del país si lo tiene, o el de su región. */
export const codigoDe = ({ regiones: [region], contenedoras: [pais] }: Simulado) => pais ?? region

/** Un logro como los del backend, con los objetivos que diga `cumplido` (por posición y código). */
export function logroSimulado(id: string, cumplido: (indice: number, codigo: string) => boolean): Logro {
  const objetivos = OBJETIVOS[id].map((o, i) => ({ ...o, nombre: codigoDe(o), cumplido: cumplido(i, codigoDe(o)) }))
  const cumplidos = objetivos.filter((o) => o.cumplido).length
  return {
    id, nombre: id.replaceAll('_', ' '), descripcion: '', cumplidos, total: objetivos.length,
    completo: cumplidos === objetivos.length, objetivos,
  }
}

/** Hasta dónde puede llegar un diorama: más ancho se mete en el nicho de al lado, más alto en el estante de arriba. */
const RADIO = 1
const ALTO = 1.2
/** Más piezas que esto y la vitrina, que muestra todos los dioramas a la vez, tarda en armarse. */
const PIEZAS = 240
const TRIANGULOS = 8000

/** Cuánto tienen que medir, sumados, los cantos de alguna pieza de cada objetivo. */
const CANTOS = 0.15

/** Los cantos que dibujan los estilos (el mismo ángulo que usan ellos), sumados. */
function cantos(g: THREE.BufferGeometry): number {
  const p = new THREE.EdgesGeometry(g, 25).attributes.position
  const a = new THREE.Vector3(), b = new THREE.Vector3()
  let largo = 0
  for (let k = 0; k < p.count; k += 2) largo += a.fromBufferAttribute(p, k).distanceTo(b.fromBufferAttribute(p, k + 1))
  return largo
}

/** Lo que está mal en un diorama, en palabras. Vacío si está todo bien. */
export function revisarDiorama(id: string, constructor: Constructor): string[] {
  const problemas: string[] = []
  const vacio = logroSimulado(id, () => false), completo = logroSimulado(id, () => true)
  const { piezas, inclinar } = constructor(vacio, gabinete)
  const piezasCompleto = constructor(completo, gabinete).piezas

  OBJETIVOS[id].forEach((o, i) => {
    if (!piezas.some((p) => p.o === i)) problemas.push(`el objetivo ${i} (${codigoDe(o)}) no tiene ninguna pieza`)
  })
  // Lo que falta se dibuja solo con sus cantos: una esfera muy lisa no tiene ninguno y no se vería.
  OBJETIVOS[id].forEach((o, i) => {
    const suyas = piezas.filter((p) => p.o === i)
    if (suyas.length && !suyas.some(({ g }) => cantos(g) >= CANTOS)) problemas.push(`el objetivo ${i} (${codigoDe(o)}) casi no se ve mientras falta: sus piezas no tienen cantos`)
  })
  if (piezas.some((p) => p.o === -1)) problemas.push('hay piezas de un objetivo que el logro no tiene')
  if (piezas.some((p) => p.o !== 'escena' && construida(p, vacio))) problemas.push('sin nada cumplido hay algo construido que no es escenografía')
  if (!piezasCompleto.every((p) => construida(p, completo))) problemas.push('completo, queda algo sin construir')

  const colores = new Set([...Object.values(gabinete.diorama), gabinete.madera])
  if (piezas.some((p) => !colores.has(p.c))) problemas.push('hay un color que no sale del tema')

  const triangulos = piezas.reduce((n, { g }) => n + (g.index ?? g.attributes.position).count / 3, 0)
  if (piezas.length > PIEZAS) problemas.push(`tiene ${piezas.length} piezas y el máximo es ${PIEZAS}`)
  if (triangulos > TRIANGULOS) problemas.push(`tiene ${triangulos} triángulos y el máximo es ${TRIANGULOS}`)

  // El que va en un atril se para inclinado: sus medidas son otras.
  if (inclinar) return problemas
  const punto = new THREE.Vector3(), giro = new THREE.Euler()
  let radio = 0, alto = 0, bajo = 0
  for (const { g, p, r } of piezas) {
    const vertices = g.attributes.position
    for (let k = 0; k < vertices.count; k++) {
      punto.fromBufferAttribute(vertices, k).applyEuler(giro.set(...r)).add({ x: p[0], y: p[1], z: p[2] })
      radio = Math.max(radio, Math.hypot(punto.x, punto.z))
      alto = Math.max(alto, punto.y)
      bajo = Math.min(bajo, punto.y)
    }
  }
  if (radio > RADIO) problemas.push(`llega a ${radio.toFixed(2)} del centro y el máximo es ${RADIO}`)
  if (alto > ALTO) problemas.push(`mide ${alto.toFixed(2)} de alto y el máximo es ${ALTO}`)
  if (bajo < -0.01) problemas.push(`se hunde ${(-bajo).toFixed(2)} en el pedestal`)
  return problemas
}
