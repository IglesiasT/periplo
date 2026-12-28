/* Las piezas con que se arman los dioramas: geometrías chicas, de pocas caras, y a qué objetivo pertenecen. */
import * as THREE from 'three'
import type { VitrinaGabinete } from '../tema/tipos'
import type { Logro } from '../types'

/**
 * De quién depende una pieza:
 * - un número: el índice del objetivo; se construye cuando está cumplido y si no queda grabada.
 * - `escena`: la escenografía (el suelo, el agua), siempre construida.
 * - `todos`: se construye cuando el logro está completo (el puente que une las dos orillas).
 */
export type Duenio = number | 'escena' | 'todos'

export interface Pieza {
  g: THREE.BufferGeometry
  /** Color del material; con `metal` es latón y con `bandera` va debajo de la textura. */
  c: string
  p: [number, number, number]
  r: [number, number, number]
  o: Duenio
  /** Gira con el globo (los continentes). */
  gira?: boolean
  /** Sombreado suave, para lo redondo (el globo). */
  suave?: boolean
  metal?: boolean
  /** La URL de la bandera que va de textura: flamea. */
  bandera?: string
}

export interface Diorama {
  piezas: Pieza[]
  /** Si se para como un atril, el ángulo en radianes (el mapa de las 24 jurisdicciones). */
  inclinar?: number
}

/** Los colores que pide un diorama. Los hologramas no los usan: pintan todo con un color según el objetivo. */
export type Colores = Pick<VitrinaGabinete, 'diorama' | 'madera'>

export type Constructor = (logro: Logro, colores: Colores) => Diorama

export const pieza = (g: THREE.BufferGeometry, c: string, p: Pieza['p'], o: Duenio, r: Pieza['r'] = [0, 0, 0],
  extra: Partial<Pieza> = {}): Pieza => ({ g, c, p, r, o, ...extra })

export const PI = Math.PI

export const caja = (ancho: number, alto: number, prof: number) => new THREE.BoxGeometry(ancho, alto, prof)
export const cilindro = (arriba: number, abajo: number, alto: number, lados = 8) =>
  new THREE.CylinderGeometry(arriba, abajo, alto, lados)
export const cono = (radio: number, alto: number, lados = 6) => new THREE.ConeGeometry(radio, alto, lados)
export const esfera = (radio: number, ancho = 10, alto = 6, ...arco: number[]) =>
  new THREE.SphereGeometry(radio, ancho, alto, ...arco)

/** La URL de la bandera de un país de hoy, por su código en el mapa (`ARG`). */
export const bandera = (codigo: string) => `/banderas/${codigo}.svg`

/** El suelo redondo de casi todos los dioramas. */
export const suelo = (color: string) => pieza(cilindro(0.72, 0.76, 0.06, 24), color, [0, 0.03, 0], 'escena')

/** El objetivo que se cumple con esta región (un país, una provincia), o -1 si el logro no la tiene. */
export function objetivoDe(logro: Logro, codigo: string): number {
  return logro.objetivos.findIndex((objetivo) => objetivo.regiones[0] === codigo)
}

/**
 * El objetivo que corresponde a un país, aunque se cumpla con regiones suyas: el del país entero (`ARG`) o uno de
 * provincias, por el país que las contiene o por su código (`iso2`, `AR` para `AR-A`). -1 si el logro no lo tiene.
 */
export function objetivoDelPais(logro: Logro, adm0: string, iso2?: string): number {
  return logro.objetivos.findIndex(({ regiones, contenedoras }) => contenedoras.includes(adm0)
    || regiones.some((r) => r === adm0 || (iso2 !== undefined && r.startsWith(`${iso2}-`))))
}

/** Si la pieza se ve construida: su objetivo está cumplido, o es escenografía. */
export function construida(pieza: Pieza, logro: Logro): boolean {
  if (pieza.o === 'escena') return true
  if (pieza.o === 'todos') return logro.completo
  return logro.objetivos[pieza.o]?.cumplido ?? false
}
