/* Lo que comparten los estilos de la vitrina: las medidas de los estantes, las curvas de las animaciones,
   las banderas que flamean y lo que cada estilo le entrega a la escena. */
import * as THREE from 'three'
import type { Vitrina } from '../tema/tipos'
import type { Logro } from '../types'
import type { Duenio } from './piezas'
import type { Novedades } from './vistos'

/** Cuántos estantes tiene la vitrina: con más logros crece a lo ancho, como una pared larga, y no hacia abajo. */
export const FILAS = 3
/** Lo que mide cada nicho. */
export const ANCHO = 2.45
export const ALTO = 2.2
export const ESCALA_DIORAMA = 1.3

/** Las letras que la escena pinta en canvas (placas, rótulos): hay que esperarlas, o saldrían en otra fuente. */
export function fuentesDe(vitrina: Vitrina): string[] {
  if (vitrina.estilo === 'gabinete') return [`40px ${vitrina.fuentes.placa}`, `italic 30px ${vitrina.fuentes.placaCursiva}`]
  if (vitrina.estilo === 'maqueta') return [`700 40px ${vitrina.fuentes.tarjeta}`, `600 30px ${vitrina.fuentes.tarjeta}`]
  if (vitrina.estilo === 'plano') return [`500 40px ${vitrina.fuentes.etiqueta}`, `900 40px ${vitrina.fuentes.cifra}`]
  return [`500 40px ${vitrina.fuentes.rotulo}`, `400 30px ${vitrina.fuentes.rotulo}`]
}

export const suavizar = (t: number) => 1 - (1 - Math.min(Math.max(t, 0), 1)) ** 3
export const rebotar = (t: number) => {
  const x = Math.min(Math.max(t, 0), 1), c = 1.7
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2
}

export interface Medidas {
  /** Cuántos logros hay: uno por nicho. */
  nichos: number
  filas: number
  columnas: number
  anchoTotal: number
  altoTotal: number
}

export const medidasDe = (logros: number): Medidas => {
  const filas = Math.min(FILAS, Math.max(1, logros))
  const columnas = Math.max(1, Math.ceil(logros / filas))
  return { nichos: logros, filas, columnas, anchoTotal: columnas * ANCHO + 0.3, altoTotal: filas * ALTO + 0.3 }
}

/** Dónde va el nicho de cada logro: por columnas, de arriba abajo y de izquierda a derecha. Así los primeros
 *  logros (los completos, los más avanzados) quedan a la izquierda, donde arranca la vista. */
export function posicionDe(indice: number, { filas, anchoTotal }: Medidas): [number, number, number] {
  const columna = Math.floor(indice / filas), fila = filas - 1 - (indice % filas)
  return [-anchoTotal / 2 + 0.15 + ANCHO / 2 + columna * ANCHO, fila * ALTO, 0.05]
}

/** Lo que la escena le da a cada estilo para armar lo suyo. */
export interface Contexto {
  renderer: THREE.WebGLRenderer
  escena: THREE.Scene
  medidas: Medidas
  /** El `filter` del tema para las banderas: traen sus propios colores. */
  filtroBandera: string
  reducirMovimiento: boolean
  /** Cuándo se armó la escena, en segundos de `performance.now()`: las animaciones de lo nuevo cuentan desde acá. */
  inicio: number
  /** Las texturas que se crean, para liberarlas al final. */
  texturas: THREE.Texture[]
}

export interface EstadoNicho {
  /** Con el mouse encima o enfocado. */
  activo: boolean
  enfocado: boolean
  /** Hay otro enfocado: este se apaga un poco. */
  otroEnfocado: boolean
}

/** Lo que un estilo arma en cada nicho. La escena lo sube y lo gira; el resto lo anima el estilo. */
export interface NichoEstilo {
  diorama: THREE.Group
  /** Lo que gira solo, como el globo. */
  globo: THREE.Group
  /** A qué altura va el diorama en reposo. El estilo la puede cambiar: el pedestal de latón sube con el diorama. */
  altura: number
  /** Si hay algo nuevo que construir: la cámara arranca en su estante. */
  novedad: boolean
  actualizar: (t: number, estado: EstadoNicho) => void
}

export interface Estilo {
  /** Si en reposo los dioramas van y vienen (vaivén) o giran despacio sin parar. */
  giro: 'vaiven' | 'continuo'
  nicho: (logro: Logro, grupo: THREE.Group, novedad: Novedades | undefined) => NichoEstilo
  cuadro: (t: number) => void
  destruir?: () => void
}

/** Cuándo se construye cada pieza nueva: un objetivo detrás del otro, y al final lo que pide el logro completo. */
export function demoras(novedad: Novedades | undefined, inicio: number, primera = 0.9, entre = 0.45) {
  const orden = [...(novedad?.objetivos ?? [])].sort((a, b) => a - b)
  return {
    de: (o: Duenio) => inicio + primera + (typeof o === 'number' ? orden.indexOf(o) : orden.length) * entre,
    fin: inicio + primera + orden.length * entre,
  }
}

export function esNueva(o: Duenio, novedad: Novedades | undefined) {
  if (!novedad) return false
  return typeof o === 'number' ? novedad.objetivos.has(o) : o === 'todos' && novedad.sellado
}

export function texturaBandera(url: string, { filtroBandera, texturas }: Contexto) {
  const lienzo = document.createElement('canvas')
  lienzo.width = 256
  lienzo.height = 192
  const textura = new THREE.CanvasTexture(lienzo)
  textura.colorSpace = THREE.SRGBColorSpace
  textura.anisotropy = 8
  const imagen = new Image()
  imagen.onload = () => {
    const g = lienzo.getContext('2d')!
    g.filter = filtroBandera
    g.drawImage(imagen, 0, 0, 256, 192)
    textura.needsUpdate = true
  }
  imagen.src = url
  texturas.push(textura)
  return textura
}

/** Una bandera que flamea: la tela se ondula más lejos del mástil. */
export class Banderas {
  private ondas: { malla: THREE.Mesh; x: Float32Array; fase: number }[] = []

  sumar(malla: THREE.Mesh) {
    const posiciones = malla.geometry.attributes.position
    const x = new Float32Array(posiciones.count).map((_, k) => posiciones.getX(k))
    this.ondas.push({ malla, x, fase: this.ondas.length * 1.3 })
  }

  mover(t: number) {
    for (const { malla, x, fase } of this.ondas) {
      const p = malla.geometry.attributes.position
      for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(x[k] * 26 - t * 3.2 + fase) * 0.11 * x[k])
      p.needsUpdate = true
      malla.geometry.computeVertexNormals()
    }
  }
}
