/*
 * Un diorama por logro. Cada pieza pertenece a un objetivo: con el objetivo cumplido está construida y pintada,
 * y si no queda grabada en líneas. Los objetivos se reconocen por su región (`ARG`, `AR-A`) y no por el nombre.
 * Un logro que no está acá se muestra con el pedestal tapado: para sumarle diorama, un constructor nuevo.
 * Las medidas son de un diorama de radio ~0,75 parado en y = 0.
 */
import * as THREE from 'three'
import type { Colores, Constructor, Pieza } from './piezas'
import { caja, cilindro, cono, esfera, objetivoDe, objetivoDelPais, pieza, suelo } from './piezas'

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

/** El contorno de Sudamérica, simplificado: lon/lat de norte a sur por la costa atlántica y de vuelta por la del Pacífico. */
const SUDAMERICA: [number, number][] = [
  [-77.3, 8.5], [-71.5, 12.4], [-63, 10.7], [-60, 8.5], [-52, 5], [-50, 0], [-44, -2.5], [-35, -5.5], [-39, -13],
  [-41, -22], [-48.5, -26], [-53, -33.7], [-57.5, -35], [-58.5, -38.5], [-62.5, -39], [-65, -42], [-67.5, -46],
  [-69, -51], [-68.5, -53], [-71.5, -53.5], [-74, -50], [-75.5, -46], [-73.5, -41], [-71.6, -33], [-70.3, -18.5],
  [-76, -14], [-81.3, -5], [-80.5, 0], [-77.5, 4],
]

/** El Virreinato del Río de la Plata en 1776, simplificado: del Alto Perú a la Patagonia, con la Banda Oriental. */
const VIRREINATO: [number, number][] = [
  [-70, -14], [-64, -12.5], [-58, -16], [-57.5, -22], [-54, -25], [-53.5, -27.5], [-53.2, -33.5], [-57.5, -35],
  [-58.5, -38.5], [-62.5, -39], [-65, -42], [-67.5, -46], [-69, -51], [-68.5, -53], [-71.5, -53.5], [-74, -50],
  [-75.5, -46], [-73.5, -41], [-70.5, -33], [-70.3, -26], [-70.3, -18.5],
]

/**
 * La costa del Pacífico de la Campaña Libertadora. No va por lon/lat: de Mendoza a Guayaquil el mapa es una tira larga
 * y angosta, así que está acortado de norte a sur y ensanchado al pie de los Andes. Son medidas del diorama, con el
 * norte al fondo, como en los otros mapas.
 */
const PACIFICO: [number, number][] = [
  [-0.1, -0.74], [-0.12, -0.5], [-0.24, -0.22], [-0.27, -0.1], [-0.2, 0.04], [-0.17, 0.14], [-0.32, 0.31], [-0.5, 0.42],
  [-0.55, 0.52], [-0.35, 0.68], [0, 0.76], [0.4, 0.65], [0.66, 0.38], [0.76, 0], [0.66, -0.38], [0.4, -0.65], [0.12, -0.75],
]

/** Europa del Rin al Volga, simplificada: el Báltico, el Mar Negro y el Adriático quedan de agua. */
const EUROPA_ORIENTAL: [number, number][] = [
  [13, 45.5], [9, 45.2], [6.5, 47.5], [6, 50], [7, 53.3], [10.8, 54], [14, 54], [18.5, 54.6], [21, 55.5], [21.5, 57.5],
  [24, 57.2], [23.7, 59.2], [30, 60], [29, 62.5], [37, 63.5], [45, 59.5], [50.5, 54], [51.5, 49], [50, 46], [47, 45],
  [47.5, 42.5], [46, 40.5], [41.5, 41.3], [39, 43.8], [37, 45.2], [35, 45], [33.5, 44.5], [32.5, 46], [30.5, 46],
  [28.7, 44], [28, 42], [28.5, 41], [26, 40.8], [23.5, 40.3], [23.5, 38], [21.5, 37.2], [20.5, 39.2], [19.4, 40.5],
  [19.4, 42], [15.5, 44],
]

type Lugar = [number, number]
/** Una pieza de un emblema, relativa a su lugar: geometría, color, posición y, si hace falta, giro y extras. */
type Parte = [THREE.BufferGeometry, string, Pieza['p'], Pieza['r']?, Partial<Pieza>?]

/**
 * Un mapa en relieve sobre el agua: la tierra recortada con su contorno y, encima, montañas, ríos, caminos y un
 * emblema por objetivo, todo ubicado por lon/lat. `centro` es lo que cae en el medio del diorama y `escala` cuánto
 * mide un grado; el norte queda al fondo. Los emblemas van `tam` veces más grandes que el mapa: si no, en el nicho
 * no se distinguen.
 */
function mapa(P: Pieza[], { diorama: D }: Colores, contorno: Lugar[], [lon0, lat0]: Lugar, escala: number, tam: number) {
  const proyectar = ([lon, lat]: Lugar) => [(lon - lon0) * escala, -(lat - lat0) * escala] as const
  P.push(pieza(cilindro(0.78, 0.8, 0.05, 32), D.agua, [0, 0.025, 0], 'escena'))
  const forma = new THREE.Shape(contorno.map((lugar) => {
    const [x, z] = proyectar(lugar)
    return new THREE.Vector2(x, -z)
  }))
  const tierra = new THREE.ExtrudeGeometry(forma, { depth: 0.05, bevelEnabled: false })
  tierra.rotateX(-PI / 2)
  P.push(pieza(tierra, D.tierra, [0, 0.05, 0], 'escena'))
  const y = 0.1
  return {
    /** Cerros nevados de escenografía, como la cordillera. */
    montanias(lugares: Lugar[]) {
      for (const lugar of lugares) {
        const [x, z] = proyectar(lugar)
        P.push(pieza(cono(0.035, 0.07, 5), D.roca, [x, y + 0.035, z], 'escena'))
        P.push(pieza(cono(0.014, 0.025, 5), D.nieve, [x, y + 0.058, z], 'escena'))
      }
    },
    /** Una línea apoyada sobre la tierra: un río, o un camino. Con `o`, el tramo de una etapa; con `alto`, un muro. */
    linea(lugares: Lugar[], color: string, ancho = 0.012, o: Pieza['o'] = 'escena', alto = 0.004) {
      const puntos = lugares.map(proyectar)
      puntos.slice(1).forEach(([x, z], i) => {
        const [px, pz] = puntos[i], dx = x - px, dz = z - pz
        P.push(pieza(caja(ancho, alto, Math.hypot(dx, dz)), color, [(x + px) / 2, y + alto / 2, (z + pz) / 2], o, [0, Math.atan2(dx, dz), 0]))
      })
    },
    emblema(o: Pieza['o'], lugar: Lugar, partes: Parte[]) {
      const [x, z] = proyectar(lugar)
      for (const [g, c, [dx, dy, dz], r, extra] of partes) {
        g.scale(tam, tam, tam)
        P.push(pieza(g, c, [x + dx * tam, y + dy * tam, z + dz * tam], o, r, extra))
      }
    },
  }
}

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

  /**
   * La llanura verde entre el Paraná y el Uruguay: el Monumento a la Bandera en la orilla santafesina, las palmeras
   * de El Palmar entre los dos ríos, los esteros del Iberá y, al norte, las Cataratas en la selva.
   */
  litoral(L, { diorama: D }) {
    const [santaFe, entreRios, corrientes, misiones] = ['AR-S', 'AR-E', 'AR-W', 'AR-N'].map((c) => objetivoDe(L, c))
    const P: Pieza[] = [suelo(D.salvia)]
    const y = 0.06
    const rio = (puntos: [number, number][], ancho: number) => puntos.slice(1).forEach(([x, z], i) => {
      const [px, pz] = puntos[i], dx = x - px, dz = z - pz
      P.push(pieza(caja(ancho, 0.012, Math.hypot(dx, dz) + ancho * 0.6), D.agua, [(x + px) / 2, y + 0.006, (z + pz) / 2], 'escena', [0, Math.atan2(dx, dz), 0]))
    })
    // El Paraná baja del fondo hacia la izquierda; el Uruguay, por la derecha.
    rio([[0.05, -0.68], [-0.04, -0.32], [-0.14, 0.02], [-0.2, 0.34], [-0.3, 0.64]], 0.11)
    rio([[0.56, -0.38], [0.5, 0], [0.42, 0.38], [0.3, 0.62]], 0.07)
    // Santa Fe: el Monumento a la Bandera, con su torre y la bandera arriba.
    P.push(pieza(caja(0.22, 0.04, 0.09), D.muro, [-0.46, y + 0.02, 0.26], santaFe))
    P.push(pieza(caja(0.06, 0.22, 0.06), D.muro, [-0.41, y + 0.11, 0.26], santaFe))
    P.push(pieza(cilindro(0.004, 0.004, 0.1, 4), D.muroSombra, [-0.41, y + 0.27, 0.26], santaFe))
    const tela = new THREE.PlaneGeometry(0.1, 0.066, 10, 3)
    tela.translate(0.05, 0, 0)
    P.push(pieza(tela, D.blanco, [-0.41, y + 0.29, 0.26], santaFe, undefined, { bandera: bandera('ARG') }))
    // Entre Ríos: las palmeras yatay de El Palmar.
    ;([[0.12, 0.3, 0.36], [0.24, 0.42, 0.3], [0.04, 0.5, 0.32]] as const).forEach(([x, z, alto]) => {
      P.push(pieza(cilindro(0.012, 0.017, alto, 5), D.ocre, [x, y + alto / 2, z], entreRios))
      for (let j = 0; j < 6; j++) {
        const a = j * 1.05
        P.push(pieza(cono(0.026, 0.16, 3), D.vegetacion, [x + Math.cos(a) * 0.06, y + alto, z + Math.sin(a) * 0.05], entreRios,
          [PI / 2 - 0.45, 0, a + PI / 2]))
      }
    })
    // Corrientes: los esteros del Iberá, con sus juncos y un carpincho.
    P.push(pieza(cilindro(0.15, 0.15, 0.01, 20), D.agua, [0.2, y + 0.005, -0.12], corrientes))
    ;([[0.08, -0.2], [0.1, -0.04], [0.32, -0.18], [0.3, -0.02], [0.18, 0.02]] as const).forEach(([x, z]) => {
      P.push(pieza(cono(0.012, 0.09, 4), D.vegetacion, [x, y + 0.045, z], corrientes))
    })
    P.push(pieza(caja(0.06, 0.03, 0.035), D.ocre, [0.22, y + 0.025, -0.12], corrientes))
    P.push(pieza(caja(0.025, 0.022, 0.028), D.ocre, [0.255, y + 0.03, -0.12], corrientes))
    // Misiones: las Cataratas, un barranco en curva con los saltos, y la selva detrás.
    ;([-0.5, 0, 0.5] as const).forEach((a, i) => {
      const x = 0.3 + Math.sin(a) * 0.17, z = -0.42 - Math.cos(a) * 0.1 + 0.1
      P.push(pieza(caja(0.13, 0.2, 0.09), D.roca, [x, y + 0.1, z], misiones, [0, -a, 0]))
      P.push(pieza(caja(0.08 - i * 0.012, 0.18, 0.012), D.hielo, [x + Math.sin(a) * 0.05, y + 0.095, z + Math.cos(a) * 0.05], misiones, [0, -a, 0]))
    })
    P.push(pieza(cilindro(0.1, 0.1, 0.008, 16), D.agua, [0.3, y + 0.004, -0.24], misiones))
    ;([[0.18, -0.6], [0.32, -0.64], [0.46, -0.56], [0.24, -0.52], [0.42, -0.48]] as const).forEach(([x, z], i) => {
      P.push(pieza(cono(0.07, 0.2 + (i % 2) * 0.06, 6), D.vegetacion, [x, y + 0.2 + (i % 2) * 0.03, z], misiones))
    })
    return { piezas: P }
  },

  /** El desierto al pie de los Andes: el Aconcagua y los viñedos, el Hongo de Ischigualasto y las sierras puntanas. */
  cuyo(L, { diorama: D, madera }) {
    const [mendoza, sanJuan, sanLuis] = ['AR-M', 'AR-J', 'AR-D'].map((c) => objetivoDe(L, c))
    const P: Pieza[] = [suelo(D.arena)]
    const y = 0.06
    // La cordillera al fondo, de escenografía.
    ;([[-0.05, -0.58, 0.3], [0.22, -0.56, 0.26], [0.45, -0.45, 0.22], [-0.55, -0.4, 0.24]] as const).forEach(([x, z, h]) => {
      P.push(pieza(cono(0.16, h, 5), D.roca, [x, y + h / 2, z], 'escena', [0, x * 4, 0]))
      P.push(pieza(cono(0.06, h * 0.3, 5), D.nieve, [x, y + h * 0.85, z], 'escena', [0, x * 4, 0]))
    })
    // Mendoza: el Aconcagua, el más alto, y los viñedos con su bodega.
    P.push(pieza(cono(0.22, 0.56, 6), D.roca, [-0.32, y + 0.28, -0.28], mendoza, [0, 0.4, 0]))
    P.push(pieza(cono(0.09, 0.2, 6), D.nieve, [-0.32, y + 0.46, -0.28], mendoza, [0, 0.4, 0]))
    for (let k = 0; k < 5; k++) P.push(pieza(caja(0.32, 0.035, 0.022), D.vegetacion, [-0.32, y + 0.0175, 0.08 + k * 0.06], mendoza))
    P.push(pieza(caja(0.12, 0.07, 0.08), D.muro, [-0.32, y + 0.035, 0.45], mendoza))
    P.push(pieza(cono(0.1, 0.05, 4), D.techo, [-0.32, y + 0.095, 0.45], mendoza, [0, PI / 4, 0]))
    P.push(pieza(cilindro(0.025, 0.025, 0.06, 10), madera, [-0.2, y + 0.03, 0.47], mendoza, [PI / 2, 0, 0]))
    // San Juan: el Hongo de Ischigualasto y las barrancas del Valle de la Luna.
    P.push(pieza(cilindro(0.028, 0.045, 0.14, 7), D.ocre, [0.26, y + 0.07, -0.06], sanJuan))
    P.push(pieza(cilindro(0.075, 0.06, 0.05, 7), D.techo, [0.26, y + 0.165, -0.06], sanJuan, [0, 0, 0.12]))
    ;([[0.44, -0.12, 0.1], [0.38, 0.06, 0.07]] as const).forEach(([x, z, h]) => {
      P.push(pieza(caja(0.14, h, 0.1), D.ocre, [x, y + h / 2, z], sanJuan, [0, 0.4, 0]))
      P.push(pieza(caja(0.14, 0.02, 0.1), D.techo, [x, y + h + 0.01, z], sanJuan, [0, 0.4, 0]))
    })
    // San Luis: las sierras redondeadas y el lago del Potrero de los Funes.
    ;([[0.18, 0.36, 0.11], [0.36, 0.3, 0.09], [0.32, 0.5, 0.08]] as const).forEach(([x, z, r]) => {
      P.push(pieza(esfera(r, 10, 6, 0, PI * 2, 0, PI / 2).scale(1.4, 0.8, 1), D.salvia, [x, y, z], sanLuis, [0, 0, 0], { suave: true }))
    })
    P.push(pieza(cilindro(0.08, 0.08, 0.01, 18), D.agua, [0.12, y + 0.005, 0.54], sanLuis))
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

  /** El continente sobre el agua, con la cordillera y el Amazonas, y un emblema chico por país en su lugar. */
  sudamerica(L, colores) {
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
  },

  /**
   * El virreinato de 1776 sobre el mapa: el Camino Real que sube de Buenos Aires a Potosí y un edificio de la época
   * por cada país de hoy que tiene tierra de entonces. Los objetivos se cumplen con regiones de cada país.
   */
  virreinato(L, colores) {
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
  },

  /**
   * De Mendoza a Guayaquil: las dos columnas que cruzan los Andes y se juntan en Chacabuco, la flota que zarpa de
   * Valparaíso y la costa del Perú. Cada etapa es una escena y el tramo que llega a ella, por tierra o por mar.
   */
  campania_libertadora(L, colores) {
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
  },

  /**
   * El bloque del Este sobre el mapa de Europa, detrás del Telón de Acero: un edificio por país, y para la Unión
   * Soviética, que se queda con medio mapa, el Kremlin, San Basilio y un cohete Vostok.
   */
  pacto_de_varsovia(L, colores) {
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
  },

  /**
   * El camino de las caravanas, serpenteando de Chang'an (al fondo, a la derecha) a Constantinopla (adelante, a la
   * izquierda), entre el Taklamakán, el Pamir y el Karakum. Cada etapa es un edificio y el tramo que llega a él.
   */
  ruta_de_la_seda(L, { diorama: D, madera }) {
    const P: Pieza[] = [suelo(D.arena)]
    const y = 0.06
    const de = (codigo: string) => objetivoDe(L, codigo)
    // Tres pasadas: el fondo hacia la izquierda, el medio hacia la derecha y el frente hacia la izquierda.
    const ETAPAS: [string, number, number][] = [
      ['CN-SN', 0.42, -0.44], ['CN-GS', 0.02, -0.46], ['CN-XJ', -0.4, -0.42],
      ['UZ-SA', -0.5, -0.02], ['UZ-BU', -0.17, 0.02], ['TM-M', 0.17, -0.02], ['IR-30', 0.5, 0.02],
      ['IRN-3216', 0.44, 0.42], ['IQ-BG', 0.14, 0.46], ['SY-HL', -0.16, 0.44], ['TR-34', -0.46, 0.4],
    ]
    const camino = (puntos: [number, number][], o: number) => puntos.slice(1).forEach(([x, z], i) => {
      const [px, pz] = puntos[i], dx = x - px, dz = z - pz
      P.push(pieza(caja(0.045, 0.01, Math.hypot(dx, dz) + 0.012), D.roca, [(x + px) / 2, y + 0.005, (z + pz) / 2], o, [0, Math.atan2(dx, dz), 0]))
    })
    ETAPAS.forEach(([codigo, x, z], i) => {
      if (i === 0) return
      const [, px, pz] = ETAPAS[i - 1]
      // En las vueltas el camino dobla en curva, por afuera de las dos etapas.
      if (Math.abs(z - pz) < 0.2) camino([[px, pz], [x, z]], de(codigo))
      else {
        const lado = Math.sign(px), cx = (px + x) / 2 + lado * 0.05, cz = (pz + z) / 2, r = Math.abs(z - pz) / 2
        camino(Array.from({ length: 7 }, (_, k) => {
          const a = -PI / 2 + (k / 6) * PI
          return [k === 0 ? px : k === 6 ? x : cx + lado * Math.cos(a) * 0.1, cz + Math.sin(a) * r * Math.sign(z - pz)]
        }), de(codigo))
      }
    })
    const en = (codigo: string, partes: Parte[]) => {
      const [, x, z] = ETAPAS.find(([c]) => c === codigo)!
      const o = de(codigo)
      for (const [g, c, [dx, dy, dz], r, extra] of partes) P.push(pieza(g, c, [x + dx, y + dy, z + dz], o, r, extra))
    }
    // Escenografía: las dunas del Taklamakán y del Karakum, el Pamir en la vuelta, el Tigris y el Bósforo.
    ;([[0.22, -0.24, 0.07], [-0.12, -0.23, 0.06], [-0.02, 0.21, 0.05], [-0.33, 0.2, 0.04]] as const).forEach(([x, z, r]) => {
      // Una duna: media esfera aplastada y estirada, con la cresta de costado.
      const duna = esfera(r, 12, 6, 0, PI * 2, 0, PI / 2).scale(2.2, 0.45, 0.9)
      P.push(pieza(duna, D.ocre, [x, y, z], 'escena', [0, 0.4 - x, 0], { suave: true }))
    })
    ;([[-0.36, -0.2, 0.2], [-0.27, -0.13, 0.13], [-0.47, -0.22, 0.12]] as const).forEach(([x, z, h]) => {
      P.push(pieza(cono(0.11, h, 5), D.roca, [x, y + h / 2, z], 'escena', [0, x * 4, 0]))
      P.push(pieza(cono(0.04, h * 0.3, 5), D.nieve, [x, y + h * 0.85, z], 'escena', [0, x * 4, 0]))
    })
    P.push(pieza(caja(0.025, 0.006, 0.36), D.agua, [0.28, y + 0.003, 0.48], 'escena', [0, 0.5, 0]))
    P.push(pieza(caja(0.06, 0.006, 0.24), D.agua, [-0.58, y + 0.003, 0.28], 'escena', [0, -0.35, 0]))
    // Una caravana de camellos en la estepa del medio.
    ;([[0.33, 0.2], [0.25, 0.22], [0.17, 0.24]] as const).forEach(([x, z]) => {
      P.push(pieza(caja(0.05, 0.022, 0.02), D.ocre, [x, y + 0.04, z], 'escena', [0, 0.25, 0]))
      P.push(pieza(esfera(0.013, 8, 5, 0, PI * 2, 0, PI / 2), D.ocre, [x, y + 0.05, z], 'escena'))
      P.push(pieza(caja(0.008, 0.03, 0.008), D.ocre, [x - 0.03, y + 0.06, z + 0.008], 'escena'))
      for (const [lx, lz] of [[-0.018, -0.006], [0.018, 0.006]]) P.push(pieza(caja(0.006, 0.03, 0.006), D.ocre, [x + lx, y + 0.015, z + lz], 'escena'))
    })
    // Xi'an: la Gran Pagoda de la Oca Salvaje, siete pisos de ladrillo.
    en('CN-SN', Array.from({ length: 7 }, (_, k): Parte[] => {
      const a = 0.11 - k * 0.011
      return [[caja(a, 0.03, a), D.muroSombra, [0, 0.015 + k * 0.034, 0]], [caja(a + 0.016, 0.006, a + 0.016), D.techo, [0, 0.032 + k * 0.034, 0]]]
    }).flat().concat([[cono(0.02, 0.04, 4), D.techo, [0, 0.26, 0], [0, PI / 4, 0]]]))
    // Dunhuang: el acantilado de Mogao con sus grutas y el pabellón de nueve pisos.
    en('CN-GS', [
      [caja(0.24, 0.13, 0.06), D.ocre, [0, 0.065, -0.04]],
      ...[-0.08, -0.04, 0.04, 0.08].flatMap((dx): Parte[] => [0.04, 0.09].map((dy): Parte => [caja(0.018, 0.022, 0.01), D.roca, [dx, dy, -0.006]])),
      [caja(0.05, 0.11, 0.04), D.techo, [0, 0.055, 0.01]],
      ...[0, 1, 2].map((k): Parte => [cono(0.045 - k * 0.008, 0.025, 4), D.roca, [0, 0.12 + k * 0.025, 0.01], [0, PI / 4, 0]]),
    ])
    // Kashgar: la mezquita Id Kah, la fachada amarilla con sus dos minaretes.
    en('CN-XJ', [
      [caja(0.14, 0.07, 0.07), D.arena, [0, 0.035, 0]],
      [caja(0.05, 0.09, 0.075), D.arena, [0, 0.045, 0]],
      [caja(0.03, 0.05, 0.005), D.muroSombra, [0, 0.025, 0.038]],
      ...[-0.06, 0.06].flatMap((dx): Parte[] => [
        [cilindro(0.011, 0.013, 0.13, 8), D.arena, [dx, 0.065, 0.03]],
        [esfera(0.014, 8, 5, 0, PI * 2, 0, PI / 2), D.salvia, [dx, 0.13, 0.03]],
      ]),
      [esfera(0.03, 12, 6, 0, PI * 2, 0, PI / 2), D.salvia, [0, 0.07, -0.02]],
    ])
    // Samarcanda: un portal del Registán, con la cúpula azul acanalada detrás.
    en('UZ-SA', [
      [caja(0.15, 0.06, 0.1), D.muro, [0, 0.03, -0.01]],
      [caja(0.09, 0.13, 0.03), D.muro, [0, 0.065, 0.04]],
      [caja(0.045, 0.09, 0.006), D.cielo, [0, 0.05, 0.056]],
      [cilindro(0.035, 0.04, 0.03, 12), D.muro, [0, 0.075, -0.03]],
      [esfera(0.042, 12, 8, 0, PI * 2, 0, PI / 2), D.cielo, [0, 0.09, -0.03], [0, 0, 0], { suave: true }],
      ...[-0.07, 0.07].flatMap((dx): Parte[] => [
        [cilindro(0.01, 0.012, 0.15, 8), D.muro, [dx, 0.075, 0.035]],
        [esfera(0.012, 8, 5, 0, PI * 2, 0, PI / 2), D.cielo, [dx, 0.15, 0.035]],
      ]),
    ])
    // Bujará: el minarete Kalyan, una torre de ladrillo que se angosta, con su linterna.
    en('UZ-BU', [
      [cilindro(0.022, 0.034, 0.24, 14), D.arena, [0, 0.12, 0]],
      [cilindro(0.03, 0.022, 0.025, 14), D.muro, [0, 0.25, 0]],
      [cilindro(0.016, 0.016, 0.02, 14), D.arena, [0, 0.272, 0]],
      [caja(0.1, 0.035, 0.07), D.arena, [0.06, 0.0175, 0.02]],
      [esfera(0.025, 10, 6, 0, PI * 2, 0, PI / 2), D.cielo, [0.07, 0.035, 0.02]],
    ])
    // Merv: el mausoleo del sultán Sanjar, un cubo con su gran cúpula.
    en('TM-M', [
      [caja(0.1, 0.08, 0.1), D.muroSombra, [0, 0.04, 0]],
      [cilindro(0.045, 0.05, 0.03, 12), D.muroSombra, [0, 0.095, 0]],
      [esfera(0.048, 12, 8, 0, PI * 2, 0, PI / 2), D.cielo, [0, 0.11, 0], [0, 0, 0], { suave: true }],
    ])
    // Nishapur: un caravasar del Jorasán, el patio cuadrado con su portal.
    en('IR-30', [
      [caja(0.15, 0.035, 0.022), D.muro, [0, 0.0175, -0.064]],
      [caja(0.022, 0.035, 0.15), D.muro, [-0.064, 0.0175, 0]],
      [caja(0.022, 0.035, 0.15), D.muro, [0.064, 0.0175, 0]],
      [caja(0.15, 0.035, 0.022), D.muro, [0, 0.0175, 0.064]],
      [caja(0.05, 0.065, 0.03), D.muroSombra, [0, 0.0325, 0.066]],
      [caja(0.022, 0.035, 0.006), D.roca, [0, 0.0175, 0.082]],
    ])
    // Rey: la torre de Toghrul, un cilindro de ladrillo con sus estrías.
    en('IRN-3216', [
      [cilindro(0.045, 0.048, 0.18, 20), D.techo, [0, 0.09, 0]],
      [cilindro(0.05, 0.05, 0.015, 20), D.muroSombra, [0, 0.185, 0]],
      [cilindro(0.06, 0.065, 0.02, 20), D.roca, [0, 0.01, 0]],
    ])
    // Bagdad: la ciudad redonda de al-Mansur, la muralla doble con sus cuatro puertas y la cúpula verde en el medio.
    en('IQ-BG', [
      [cilindro(0.1, 0.1, 0.025, 28), D.muro, [0, 0.0125, 0]],
      [cilindro(0.08, 0.08, 0.03, 28), D.arena, [0, 0.015, 0]],
      [cilindro(0.06, 0.06, 0.032, 28), D.muro, [0, 0.016, 0]],
      ...[0, 1, 2, 3].map((k): Parte => {
        const a = PI / 4 + k * (PI / 2)
        return [caja(0.03, 0.045, 0.03), D.muroSombra, [Math.cos(a) * 0.1, 0.0225, Math.sin(a) * 0.1], [0, -a, 0]]
      }),
      [esfera(0.03, 12, 8, 0, PI * 2, 0, PI / 2), D.salvia, [0, 0.032, 0], [0, 0, 0], { suave: true }],
    ])
    // Alepo: la ciudadela sobre su colina, con la rampa y el puente de entrada.
    en('SY-HL', [
      [cilindro(0.07, 0.11, 0.07, 10), D.arena, [0, 0.035, 0]],
      [caja(0.11, 0.035, 0.1), D.muro, [0, 0.087, 0]],
      ...[[-0.05, -0.045], [0.05, -0.045], [-0.05, 0.045], [0.05, 0.045]].map(([dx, dz]): Parte => [caja(0.022, 0.05, 0.022), D.muro, [dx, 0.095, dz]]),
      [caja(0.025, 0.012, 0.14), D.muroSombra, [0.0, 0.045, 0.1], [-0.55, 0, 0]],
      [caja(0.03, 0.04, 0.025), D.muroSombra, [0, 0.02, 0.16]],
    ])
    // Constantinopla: Santa Sofía, la gran cúpula sobre su masa y los cuatro minaretes.
    en('TR-34', [
      [caja(0.14, 0.06, 0.12), D.muro, [0, 0.03, 0]],
      [cilindro(0.045, 0.05, 0.025, 16), D.muro, [0, 0.072, 0]],
      [esfera(0.05, 14, 8, 0, PI * 2, 0, PI / 2), D.muroSombra, [0, 0.084, 0], [0, 0, 0], { suave: true }],
      ...[-1, 1].map((s): Parte => [esfera(0.03, 10, 6, 0, PI * 2, 0, PI / 2), D.muroSombra, [s * 0.05, 0.06, 0], [0, 0, 0], { suave: true }]),
      ...[[-0.085, -0.075], [0.085, -0.075], [-0.085, 0.075], [0.085, 0.075]].flatMap(([dx, dz]): Parte[] => [
        [cilindro(0.008, 0.01, 0.18, 8), D.muro, [dx, 0.09, dz]],
        [cono(0.011, 0.04, 8), madera, [dx, 0.2, dz]],
      ]),
    ])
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
