import { useState } from 'react'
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

/** Los campos de un viaje a medio escribir. Puede faltar alguno (el formulario pone lo guardado), no estar mal. */
export function esBorradorDeViaje(valor: unknown): valor is Partial<DatosViaje> {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return false
  const { nombre = '', estado = 'hecho', fecha_inicio = null, fecha_fin = null, notas = '' } = valor as Record<string, unknown>
  return esTexto(nombre) && esTexto(notas) && esTexto(estado) && Object.hasOwn(ETIQUETAS_ESTADO_VIAJE, estado)
    && [fecha_inicio, fecha_fin].every((fecha) => fecha === null || esTexto(fecha))
}

/** null lo borra. */
export function escribirBorrador<T>(clave: string, valor: T | null) {
  try {
    if (valor === null) localStorage.removeItem(PREFIJO + clave)
    else localStorage.setItem(PREFIJO + clave, JSON.stringify(valor))
  } catch {
    // Ver arriba: el borrador sigue vivo en memoria mientras el componente esté montado.
  }
}

/**
 * Lo que se está escribiendo y todavía no se guardó, a salvo en el navegador: sobrevive a hacer click
 * en otra región, a volver atrás y a cerrar la pestaña. Se borra al guardar o descartar.
 * La clave se lee al montar: quien la cambie tiene que volver a montarse (key).
 */
export function useBorrador<T>(clave: string, esValido: (valor: unknown) => valor is T) {
  const [valor, setValor] = useState<T | null>(() => leerBorrador(clave, esValido))
  const cambiar = (nuevo: T | null) => {
    setValor(nuevo)
    escribirBorrador(clave, nuevo)
  }
  return [valor, cambiar] as const
}
