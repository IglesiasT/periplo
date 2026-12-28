/** En el celular el panel es una hoja que sube desde abajo, con tres alturas. */
export type Posicion = 'cerrada' | 'media' | 'entera'

/** Cuánto de la pantalla ocupa la hoja a media altura. El mismo que en index.css (.panel en el celular). */
export const MEDIA_HOJA = 0.5

// Más rápido que esto (px por ms) es un empujón: va para ese lado aunque se haya movido poco.
const EMPUJON = 0.4

/** Dónde queda la hoja al soltarla con ese alto. `velocidad` en px por ms, positiva hacia arriba. */
export function posicionAlSoltar(alto: number, pantalla: number, velocidad: number): Posicion {
  const parte = alto / pantalla
  if (velocidad > EMPUJON) return parte > MEDIA_HOJA ? 'entera' : 'media'
  if (velocidad < -EMPUJON) return parte < MEDIA_HOJA ? 'cerrada' : 'media'
  if (parte < MEDIA_HOJA / 2) return 'cerrada'
  return parte < (1 + MEDIA_HOJA) / 2 ? 'media' : 'entera'
}
