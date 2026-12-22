import { useState, useSyncExternalStore } from 'react'
import { ETIQUETAS_ESTADO_VIAJE } from '../etiquetas'
import type { DatosViaje } from '../types'

const PREFIJO = 'periplo.borrador.'

// Sin almacenamiento (ventana privada, disco lleno) se pierde la red de seguridad, no la app.
// Lo guardado puede ser de una versión anterior de la app: lo que no pasa `esValido` cuenta como que no hay borrador, en
// vez de romper el formulario cada vez que se abre.
export function leerBorrador<T>(clave: string, esValido: (valor: unknown) => valor is T): T | null {
  try {
    const texto = localStorage.getItem(PREFIJO + clave)
    if (texto === null) return null
    const valor: unknown = JSON.parse(texto)
    return esValido(valor) ? valor : null
  } catch {
    return null
  }
}

export const esTexto = (valor: unknown): valor is string => typeof valor === 'string'

/** Una ficha a medio escribir, con el texto que había al empezar: si al guardar ya no es ese, cambió en otro lado.
 *  Un texto solo es un borrador de una versión anterior de la app. */
export type BorradorDeFicha = string | { texto: string; antes: string }

export const esBorradorDeFicha = (valor: unknown): valor is BorradorDeFicha =>
  esTexto(valor) || (esObjeto(valor) && esTexto(valor.texto) && esTexto(valor.antes))

/** Solo los campos que se tocaron, y en `antes` lo que decía cada uno al empezar. */
export type BorradorDeViaje = Partial<DatosViaje> & { antes?: Partial<DatosViaje> }

const esObjeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor)

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/

/** Puede faltar algún campo (el formulario pone lo guardado), no estar mal. */
export function esBorradorDeViaje(valor: unknown): valor is BorradorDeViaje {
  if (!esObjeto(valor)) return false
  const { nombre = '', estado = 'hecho', fecha_inicio = null, fecha_fin = null, notas = '', antes = {} } = valor
  return esTexto(nombre) && esTexto(notas) && esTexto(estado) && Object.hasOwn(ETIQUETAS_ESTADO_VIAJE, estado)
    && [fecha_inicio, fecha_fin].every((fecha) => fecha === null || (esTexto(fecha) && FECHA_ISO.test(fecha))) && esObjeto(antes)
}

// Lo mismo que hay en localStorage, pero vivo: sirve aunque el navegador no deje guardar, y lo que termina después de
// salir de la pantalla (un guardado) alcanza a quien haya vuelto a abrirla.
const enMemoria = new Map<string, unknown>()
const sinGuardar = new Set<string>()
const oyentes = new Set<() => void>()

/** null lo borra. */
export function escribirBorrador<T>(clave: string, valor: T | null) {
  enMemoria.set(clave, valor)
  try {
    if (valor === null) localStorage.removeItem(PREFIJO + clave)
    else localStorage.setItem(PREFIJO + clave, JSON.stringify(valor))
    sinGuardar.delete(clave)
  } catch {
    sinGuardar.add(clave)
  }
  for (const oyente of oyentes) oyente()
}

/** Falso si el navegador no lo pudo guardar (lleno, bloqueado): vive hasta que se cierre la página. */
export const borradorASalvo = (clave: string) => !sinGuardar.has(clave)

const iguales = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Lo enviado ya quedó guardado: su borrador sobra. Pero si mientras tanto se siguió escribiendo, eso no se toca: queda
 * `alSeguir(borrador)`, que lo apoya en lo recién guardado. Devuelve si el borrador se fue.
 */
export function soltarBorrador<T>(clave: string, enviado: T | null, alSeguir: (borrador: T) => T): boolean {
  const actual = (enMemoria.get(clave) ?? null) as T | null
  if (actual === null) return true
  const soltar = iguales(actual, enviado)
  escribirBorrador(clave, soltar ? null : alSeguir(actual))
  return soltar
}

/**
 * Lo que se está escribiendo y todavía no se guardó, a salvo en el navegador: sobrevive a hacer click
 * en otra región, a volver atrás y a cerrar la pestaña. Se borra al guardar o descartar.
 * La clave se lee al montar: quien la cambie tiene que volver a montarse (key).
 */
export function useBorrador<T>(clave: string, esValido: (valor: unknown) => valor is T) {
  // Al abrir manda lo del navegador (puede ser de otra pestaña), salvo que no se haya podido escribir ahí.
  useState(() => {
    if (!sinGuardar.has(clave)) enMemoria.set(clave, leerBorrador(clave, esValido))
  })
  const valor = useSyncExternalStore(escuchar, () => (enMemoria.get(clave) ?? null) as T | null)
  return [valor, (nuevo: T | null) => escribirBorrador(clave, nuevo)] as const
}

function escuchar(oyente: () => void) {
  oyentes.add(oyente)
  return () => void oyentes.delete(oyente)
}
