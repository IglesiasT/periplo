import { SOLO_LECTURA } from './lectura'

/** Lo que se le dice a quien usa la app cuando algo falla: qué pasó y qué puede hacer, no el error del navegador. */

export const SIN_SERVIDOR = SOLO_LECTURA
  ? 'Tu compu no responde. Fijate que esté prendida, y que Tailscale esté conectado en los dos lados.'
  : 'El servidor de Periplo no responde. Fijate que Django esté prendido.'
export const SERVIDOR_FALLO = 'El servidor falló al responder. El detalle está en la consola de Django.'
export const YA_NO_EXISTE = 'Ya no existe: puede ser que se haya borrado en otro lado.'
export const TARDA_DEMASIADO = 'El servidor tarda demasiado en contestar.'
export const QUIZAS_SE_GUARDO = `${TARDA_DEMASIADO} Puede que se haya guardado igual: fijate antes de repetirlo.`
export const RESPUESTA_ILEGIBLE = 'El servidor contestó algo que la app no entiende.'

/** Un error que ya está contado en palabras, para mostrarlo tal cual. */
export class ErrorContado extends Error {}

/** Un error al dibujar, en palabras, si es uno de los que tienen arreglo conocido; null si es un bug cualquiera. */
export function explicarFallo(error: Error): string | null {
  if (/webgl/i.test(error.message)) {
    return 'Este navegador no puede dibujar mapas: le falta WebGL 2. '
      + 'Probá prendiendo la aceleración por hardware en su configuración, o con otro navegador.'
  }
  // Cada navegador lo dice distinto: Chrome, Firefox y Safari, en ese orden.
  if (/dynamically imported module|importing a module script failed/i.test(error.message)) {
    return 'No se pudo bajar esta parte de la app. Recargá la página; si sigue, fijate que Vite esté prendido.'
  }
  return null
}

/** Qué contar de un error suelto, de los que no pasan al dibujar (un click, algo que corre de fondo): la app sigue
 *  andando y nadie más lo avisa. null si no hay nada que contar. `archivo`, de dónde salió, si se sabe. */
export function contarSuelto(error: unknown, archivo = ''): string | null {
  // Un pedido que se cortó a propósito, porque ya no hacía falta.
  if (error instanceof Error && error.name === 'AbortError') return null
  // De una extensión del navegador, o de otro sitio, que no dice qué fue: no es de Periplo.
  if (!error || /^[a-z-]+-extension:/.test(archivo)) return null
  const explicacion = error instanceof Error ? explicarFallo(error) : null
  return explicacion ?? 'Algo falló y no sabemos qué. Lo guardado está a salvo; si ves algo raro, recargá la página.'
}
