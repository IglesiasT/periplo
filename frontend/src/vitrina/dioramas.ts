/*
 * Un diorama por logro. Cada pieza pertenece a un objetivo: con el objetivo cumplido está construida y pintada,
 * y si no queda grabada en líneas. Los objetivos se reconocen por su región (`ARG`, `AR-A`) y no por el nombre.
 * Un logro que no está acá se muestra con el pedestal tapado: para sumarle diorama, un constructor nuevo.
 * Las medidas son de un diorama de radio ~0,75 parado en y = 0.
 */
import * as THREE from 'three'
import type { Constructor, Pieza } from './piezas'
import { caja, cilindro, cono, esfera, objetivoDe, pieza, suelo } from './piezas'

const PI = Math.PI

/** Las Islas del Atlántico Sur son argentinas en todos los niveles del mapa, y también acá. */
const ISLAS_DEL_ATLANTICO_SUR: [number, number] = [-59.2, -51.7]

// Dónde va cada jurisdicción en el mapa de las 24: la capital, en lon/lat.
const CAPITALES: Record<string, [number, number]> = {
  'AR-Y': [-65.6, -23.2], 'AR-A': [-65.4, -24.8], 'AR-P': [-59.5, -25], 'AR-H': [-60.5, -26.4],
  'AR-N': [-54.6, -27], 'AR-T': [-65.2, -26.9], 'AR-K': [-66.5, -27.8], 'AR-G': [-63.5, -27.8],
  'AR-W': [-58, -28.7], 'AR-F': [-67.2, -29.6], 'AR-S': [-60.7, -30.5], 'AR-J': [-68.8, -31],
  'AR-X': [-64, -31.8], 'AR-E': [-59.3, -32], 'AR-D': [-66.3, -33.6], 'AR-M': [-68.8, -34.6],
  'AR-C': [-58.4, -34.6], 'AR-B': [-60.5, -36.6], 'AR-L': [-65.5, -37], 'AR-Q': [-70, -38.6],
  'AR-R': [-66.5, -40.2], 'AR-U': [-68.5, -43.8], 'AR-Z': [-70, -48.8], 'AR-V': [-67.7, -54.2],
}

// Los continentes sobre el globo: centro y tamaño en grados [lat, lon, alto, ancho].
const CONTINENTES: Record<string, [number, number, number, number]> = {
  Sudamérica: [-15, -60, 32, 30], Norteamérica: [45, -100, 40, 50], Europa: [52, 15, 20, 30],
  África: [5, 20, 50, 40], Asia: [48, 90, 40, 70], Oceanía: [-25, 135, 22, 34],
}

const bandera = (codigo: string) => `/banderas/${codigo}.svg`

export const DIORAMAS: Record<string, Constructor> = {
  /** El Cabildo y el Obelisco de un lado; el faro y la muralla de Colonia del otro; un barco cruzando. */
  plata(L, { diorama: D, madera }) {
    const [argentina, uruguaya] = [0, 1].map((i) => (i < L.objetivos.length ? i : -1))
    const P: Pieza[] = [pieza(caja(0.5, 0.05, 1.5), D.agua, [0, 0.025, 0], 'escena')]
    P.push(pieza(caja(0.5, 0.06, 1.3), D.tierra, [-0.5, 0.03, 0], argentina))
    P.push(pieza(caja(0.34, 0.16, 0.12), D.muro, [-0.5, 0.14, -0.2], argentina))
    P.push(pieza(caja(0.08, 0.14, 0.08), D.muro, [-0.5, 0.29, -0.2], argentina))
    P.push(pieza(cono(0.065, 0.08, 4), D.acento, [-0.5, 0.4, -0.2], argentina, [0, PI / 4, 0]))
    P.push(pieza(cilindro(0.012, 0.04, 0.5, 4), D.muro, [-0.45, 0.31, 0.25], argentina))
    ;([[-0.62, 0.15, 0.1], [-0.38, 0.1, 0.42], [-0.65, 0.2, 0.45], [-0.36, 0.12, 0.05]] as const).forEach(([x, h, z], i) => {
      P.push(pieza(caja(0.12, h, 0.12), i % 2 ? D.muroSombra : D.muro, [x, 0.06 + h / 2, z], argentina))
      P.push(pieza(cono(0.1, 0.07, 4), D.techo, [x, 0.06 + h + 0.035, z], argentina, [0, PI / 4, 0]))
    })
    P.push(pieza(caja(0.5, 0.06, 1.3), D.tierra, [0.5, 0.03, 0], uruguaya))
    P.push(pieza(cilindro(0.05, 0.065, 0.42, 10), D.muro, [0.5, 0.27, 0.1], uruguaya))
    P.push(pieza(cilindro(0.067, 0.067, 0.05, 10), D.acento, [0.5, 0.31, 0.1], uruguaya))
    P.push(pieza(cilindro(0.045, 0.045, 0.06, 10), D.blanco, [0.5, 0.51, 0.1], uruguaya, undefined, { metal: true }))
    P.push(pieza(caja(0.06, 0.09, 0.6), D.muroSombra, [0.3, 0.105, -0.15], uruguaya))
    P.push(pieza(caja(0.18, 0.12, 0.14), D.muro, [0.55, 0.12, -0.35], uruguaya))
    P.push(pieza(caja(0.2, 0.025, 0.16), D.techo, [0.55, 0.19, -0.35], uruguaya))
    P.push(pieza(caja(0.07, 0.04, 0.2), madera, [0.02, 0.07, 0.3], 'escena'))
    P.push(pieza(cono(0.07, 0.18, 3), D.muro, [0.02, 0.18, 0.3], 'escena', [0, PI / 2, 0]))
    return { piezas: P }
  },

  /** Los cuatro firmantes del Tratado de Asunción: un obelisco con su bandera cada uno, y el tratado en el medio. */
  mercosur(L, { diorama: D }) {
    const P: Pieza[] = [pieza(cilindro(0.62, 0.66, 0.05, 24), D.muroSombra, [0, 0.025, 0], 'escena')]
    P.push(pieza(caja(0.3, 0.12, 0.22), D.muro, [0, 0.11, 0], 'escena'))
    P.push(pieza(caja(0.13, 0.015, 0.17), D.muro, [-0.065, 0.18, 0], 'escena', [0, 0, 0.18]))
    P.push(pieza(caja(0.13, 0.015, 0.17), D.muro, [0.065, 0.18, 0], 'escena', [0, 0, -0.18]))
    ;['ARG', 'BRA', 'PRY', 'URY'].forEach((codigo, i) => {
      const o = objetivoDe(L, codigo)
      const a = PI / 4 + i * (PI / 2), x = Math.cos(a) * 0.42, z = Math.sin(a) * 0.42
      P.push(pieza(caja(0.1, 0.06, 0.1), D.muroSombra, [x, 0.08, z], o))
      P.push(pieza(cilindro(0.035, 0.05, 0.55, 4), D.muro, [x, 0.38, z], o, [0, PI / 4, 0]))
      P.push(pieza(cono(0.036, 0.07, 4), D.blanco, [x, 0.69, z], o, [0, PI / 4, 0], { metal: true }))
      // La bandera de verdad, que flamea; la que falta queda solo en su contorno.
      const tela = new THREE.PlaneGeometry(0.24, 0.16, 14, 4)
      tela.translate(0.12, 0, 0)
      P.push(pieza(tela, D.blanco, [x + 0.03, 0.58, z], o, undefined, { bandera: bandera(codigo) }))
    })
    return { piezas: P }
  },

  /** Seis cerros de colores, uno por provincia, entre cardones. */
  noa(L, { diorama: D }) {
    const P: Pieza[] = [pieza(cilindro(0.7, 0.74, 0.06, 24), D.tierra, [0, 0.03, 0], 'escena')]
    const capas = [D.techo, D.ocre, D.salvia, D.acento, D.malva, D.arena]
    ;['AR-Y', 'AR-A', 'AR-T', 'AR-K', 'AR-F', 'AR-G'].forEach((codigo, i) => {
      const o = objetivoDe(L, codigo)
      const a = (i / 6) * PI * 2 + 0.3, x = Math.cos(a) * 0.4, z = Math.sin(a) * 0.4
      const alto = 0.32 + (i % 3) * 0.08, base = 0.2, h = alto / 4
      for (let k = 0; k < 4; k++) {
        const abajo = base * (1 - k / 4), arriba = base * (1 - (k + 1) / 4) + 0.02
        P.push(pieza(cilindro(arriba, abajo, h, 7), capas[(i + k) % capas.length], [x, 0.06 + h * k + h / 2, z], o, [0, i, 0]))
      }
    })
    ;([[0.05, -0.05], [-0.12, 0.12], [0.14, 0.18]] as const).forEach(([x, z]) => {
      P.push(pieza(cilindro(0.025, 0.025, 0.2, 6), D.vegetacion, [x, 0.16, z], 'escena'))
      P.push(pieza(cilindro(0.015, 0.015, 0.08, 6), D.vegetacion, [x + 0.04, 0.17, z], 'escena', [0, 0, -0.5]))
    })
    return { piezas: P }
  },

  /** El mapa en relieve, parado como un atril: cada jurisdicción es un prisma en su lugar; las conocidas, más altas. */
  jurisdicciones(L, { diorama: D }) {
    const escala = 0.046
    const enMapa = ([lon, lat]: [number, number]) => [(lon + 63.5) * escala, -(lat + 38.5) * escala] as const
    const P: Pieza[] = [pieza(cilindro(0.78, 0.8, 0.05, 32), D.agua, [0, 0.025, 0], 'escena')]
    L.objetivos.forEach((objetivo, o) => {
      const capital = CAPITALES[objetivo.regiones[0]]
      if (!capital) return
      const [x, z] = enMapa(capital)
      const radio = objetivo.regiones[0] === 'AR-C' ? 0.03 : 0.066
      const alto = objetivo.cumplido ? 0.16 : 0.1
      P.push(pieza(cilindro(radio, radio, alto, 6), D.tierra, [x, 0.05 + alto / 2, z], o))
      P.push(pieza(cilindro(radio * 0.98, radio * 0.98, 0.02, 6), D.acento, [x, 0.05 + alto + 0.01, z], o))
    })
    const [x, z] = enMapa(ISLAS_DEL_ATLANTICO_SUR)
    P.push(pieza(cilindro(0.04, 0.045, 0.06, 6), D.tierra, [x, 0.08, z], 'escena'))
    return { piezas: P, inclinar: 1 }
  },

  /** Un globo de escritorio que gira; cada continente pisado se pinta. */
  continentes(L, { diorama: D, madera }) {
    const P: Pieza[] = [
      pieza(cilindro(0.22, 0.3, 0.08, 16), madera, [0, 0.04, 0], 'escena'),
      pieza(cilindro(0.03, 0.04, 0.22, 8), D.blanco, [0, 0.19, 0], 'escena', undefined, { metal: true }),
      pieza(esfera(0.4, 40, 24), D.agua, [0, 0.72, 0], 'escena', undefined, { gira: true, suave: true }),
      pieza(new THREE.TorusGeometry(0.46, 0.012, 6, 48), D.blanco, [0, 0.72, 0], 'escena', [0, PI / 2, 0.41], { metal: true, gira: true }),
    ]
    const rad = PI / 180
    L.objetivos.forEach((objetivo, o) => {
      const lugar = CONTINENTES[objetivo.nombre]
      if (!lugar) return
      const [lat, lon, alto, ancho] = lugar
      const g = esfera(0.408, 10, 6, (lon - ancho / 2 + 180) * rad, ancho * rad, (90 - lat - alto / 2) * rad, alto * rad)
      P.push(pieza(g, D.acento, [0, 0.72, 0], o, undefined, { gira: true, suave: true }))
    })
    return { piezas: P }
  },

  /** La cordillera con el camino del Inca: un tambo por país, y el tramo que llega hasta él. */
  qhapaq_nan(L, { diorama: D }) {
    const P: Pieza[] = [suelo(D.tierra)]
    ;([[-0.45, -0.35, 0.55], [-0.1, -0.5, 0.7], [0.3, -0.42, 0.5], [0.52, -0.1, 0.4], [-0.55, 0.05, 0.38]] as const)
      .forEach(([x, z, h]) => {
        P.push(pieza(cono(0.24, h, 5), D.roca, [x, 0.06 + h / 2, z], 'escena', [0, x * 3, 0]))
        P.push(pieza(cono(0.09, h * 0.33, 5), D.nieve, [x, 0.06 + h - h * 0.165 + 0.005, z], 'escena', [0, x * 3, 0]))
      })
    const paises = ['COL', 'ECU', 'PER', 'BOL', 'CHL', 'ARG']
    const ruta = paises.map((_, i) => {
      const t = i / (paises.length - 1)
      return [Math.sin(t * PI * 2.2) * 0.32, -0.15 + t * 0.7] as const
    })
    paises.forEach((codigo, i) => {
      const o = objetivoDe(L, codigo)
      const [x, z] = ruta[i]
      P.push(pieza(cilindro(0.05, 0.055, 0.07, 8), D.muroSombra, [x, 0.095, z], o))
      P.push(pieza(cono(0.075, 0.08, 8), D.ocre, [x, 0.17, z], o))
      if (i === 0) return
      const [px, pz] = ruta[i - 1], dx = x - px, dz = z - pz
      P.push(pieza(caja(0.04, 0.02, Math.hypot(dx, dz)), D.muro, [(x + px) / 2, 0.07, (z + pz) / 2], o, [0, Math.atan2(dx, dz), 0]))
    })
    return { piezas: P }
  },

  /** El Lanín, Bariloche, una ballena en Chubut, el Fitz Roy con su glaciar y el faro del fin del mundo. */
  patagonia(L, { diorama: D, madera }) {
    const [neuquen, rioNegro, chubut, santaCruz, fuego] = ['AR-Q', 'AR-R', 'AR-U', 'AR-Z', 'AR-V'].map((c) => objetivoDe(L, c))
    const P: Pieza[] = [suelo(D.tierra), pieza(cilindro(0.42, 0.42, 0.02, 20), D.agua, [0.08, 0.065, 0.22], 'escena')]
    P.push(pieza(cono(0.24, 0.5, 9), D.roca, [-0.45, 0.31, -0.3], neuquen), pieza(cono(0.09, 0.19, 9), D.nieve, [-0.45, 0.47, -0.3], neuquen))
    P.push(pieza(caja(0.13, 0.08, 0.1), madera, [-0.35, 0.1, 0.32], rioNegro))
    P.push(pieza(cono(0.11, 0.09, 4), D.acento, [-0.35, 0.185, 0.32], rioNegro, [0, PI / 4, 0]))
    ;([[-0.52, 0.18], [-0.48, 0.45], [-0.2, 0.5]] as const).forEach(([x, z]) => P.push(pieza(cono(0.05, 0.2, 6), D.vegetacion, [x, 0.16, z], rioNegro)))
    P.push(pieza(caja(0.18, 0.03, 0.06), D.cielo, [0.15, 0.09, 0.25], chubut, [0, 0.4, 0]))
    P.push(pieza(cono(0.05, 0.08, 3), D.cielo, [0.27, 0.12, 0.3], chubut, [0, 0, -1.2]))
    ;([[0.05, -0.4, 0.62], [0.22, -0.3, 0.48], [-0.12, -0.28, 0.42], [0.36, -0.45, 0.38]] as const).forEach(([x, z, h]) => {
      P.push(pieza(cono(0.1, h, 4), D.roca, [x, 0.06 + h / 2, z], santaCruz, [0, x * 5, 0]))
      P.push(pieza(cono(0.035, h * 0.3, 4), D.nieve, [x, 0.06 + h * 0.85, z], santaCruz, [0, x * 5, 0]))
    })
    P.push(pieza(caja(0.3, 0.06, 0.12), D.hielo, [0.2, 0.09, -0.12], santaCruz, [0, -0.3, 0]))
    P.push(pieza(cilindro(0.08, 0.1, 0.06, 7), D.roca, [0.52, 0.09, 0.42], fuego))
    P.push(pieza(cilindro(0.03, 0.035, 0.2, 10), D.muro, [0.52, 0.22, 0.42], fuego))
    P.push(pieza(cilindro(0.036, 0.036, 0.05, 10), D.acento, [0.52, 0.22, 0.42], fuego))
    P.push(pieza(cono(0.04, 0.05, 10), D.roca, [0.52, 0.345, 0.42], fuego))
    return { piezas: P }
  },

  /** Una mezquita con sus minaretes en Europa, casas y la Torre de la Doncella en Asia; el puente, con las dos. */
  bosforo(L, { diorama: D }) {
    const [europea, asiatica] = [0, 1].map((i) => (i < L.objetivos.length ? i : -1))
    const P: Pieza[] = [suelo(D.tierra), pieza(caja(0.36, 0.02, 1.5), D.agua, [0, 0.065, 0], 'escena', [0, 0.35, 0])]
    P.push(pieza(caja(0.36, 0.14, 0.32), D.muro, [-0.42, 0.13, -0.05], europea))
    P.push(pieza(esfera(0.14, 14, 8, 0, PI * 2, 0, PI / 2), D.muroSombra, [-0.42, 0.2, -0.05], europea))
    ;([[-0.62, -0.25], [-0.22, -0.25], [-0.62, 0.15], [-0.22, 0.15]] as const).forEach(([x, z]) => {
      P.push(pieza(cilindro(0.018, 0.022, 0.42, 8), D.muro, [x, 0.27, z], europea))
      P.push(pieza(cono(0.024, 0.08, 8), D.cielo, [x, 0.52, z], europea))
    })
    ;([[0.4, -0.3, 0.12], [0.55, -0.05, 0.16], [0.38, 0.2, 0.1], [0.58, 0.32, 0.13]] as const).forEach(([x, z, h], i) => {
      P.push(pieza(caja(0.13, h, 0.12), i % 2 ? D.muroSombra : D.muro, [x, 0.06 + h / 2, z], asiatica))
      P.push(pieza(cono(0.1, 0.06, 4), D.techo, [x, 0.06 + h + 0.03, z], asiatica, [0, PI / 4, 0]))
    })
    P.push(pieza(cilindro(0.04, 0.04, 0.12, 8), D.muro, [0.14, 0.13, 0.45], asiatica))
    P.push(pieza(cono(0.045, 0.07, 8), D.cielo, [0.14, 0.225, 0.45], asiatica))
    P.push(pieza(caja(0.04, 0.4, 0.04), D.roca, [-0.25, 0.25, -0.55], 'todos'))
    P.push(pieza(caja(0.04, 0.4, 0.04), D.roca, [0.3, 0.25, -0.35], 'todos'))
    P.push(pieza(caja(0.62, 0.025, 0.07), D.acento, [0.025, 0.24, -0.45], 'todos', [0, 0.35, 0]))
    return { piezas: P }
  },

  /** Un zigurat escalonado entre palmeras: cada nivel, la escalinata y cada palmera son un país del imperio. */
  asiria(L, { diorama: D, madera }) {
    const de = (i: number) => (i < L.objetivos.length ? i : -1)
    const P: Pieza[] = [suelo(D.arena)]
    let y = 0.06
    ;([[0.62, 0.14], [0.46, 0.13], [0.31, 0.12], [0.18, 0.1]] as const).forEach(([ancho, alto], i) => {
      P.push(pieza(caja(ancho, alto, ancho), i % 2 ? D.arena : D.ocre, [0, y + alto / 2, -0.05], de(i)))
      y += alto
    })
    P.push(pieza(caja(0.1, 0.08, 0.1), D.acento, [0, y + 0.04, -0.05], de(4)))
    P.push(pieza(caja(0.08, 0.02, 0.32), D.muroSombra, [0, 0.2, 0.38], de(5), [-0.75, 0, 0]))
    ;([[-0.55, 0.3], [0.55, 0.28], [-0.4, 0.5], [0.45, -0.45]] as const).forEach(([x, z], k) => {
      P.push(pieza(cilindro(0.015, 0.02, 0.32, 5), madera, [x, 0.22, z], de(6 + k)))
      for (let j = 0; j < 5; j++) {
        const a = j * 1.26
        P.push(pieza(cono(0.03, 0.17, 3), D.vegetacion, [x + Math.cos(a) * 0.07, 0.38, z + Math.sin(a) * 0.07], de(6 + k),
          [PI / 2 - 0.5, 0, a + PI / 2]))
      }
    })
    return { piezas: P }
  },
}

/** Las piezas del diorama de un logro, sin las de objetivos que el logro no tiene. null si todavía no tiene diorama. */
export function armarDiorama(...[logro, vitrina]: Parameters<Constructor>) {
  const constructor = DIORAMAS[logro.id]
  if (!constructor) return null
  const diorama = constructor(logro, vitrina)
  return { ...diorama, piezas: diorama.piezas.filter((p) => p.o !== -1) }
}
