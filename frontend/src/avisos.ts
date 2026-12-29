import { contarSuelto } from './fallos'

/** Un aviso que se ve desde cualquier pantalla: lo que se estaba guardando puede fallar cuando ya se está mirando otra
 *  cosa. Uno por vez, el último; queda hasta que se lo cierra (ver components/AvisoFlotante.tsx). */
let actual: string | null = null
const oyentes = new Set<() => void>()

export function avisar(texto: string | null) {
  actual = texto
  for (const oyente of oyentes) oyente()
}

export const avisoActual = () => actual

export function escucharAvisos(oyente: () => void) {
  oyentes.add(oyente)
  return () => void oyentes.delete(oyente)
}

/** Los errores que no atrapa ninguna BarreraDeErrores: React solo se entera de los que pasan al dibujar. */
export function avisarSueltos(ventana: Window = window) {
  // Lo que falla en cada cuadro de una animación se repite sin parar: se cuenta una vez, y cerrarlo lo cierra.
  const contados = new Set<string>()
  const contar = (error: unknown, archivo?: string) => {
    const clave = String(error)
    const texto = contados.has(clave) ? null : contarSuelto(error, archivo)
    // Un guardado que falló importa más que esto: no se lo pisa.
    if (!texto || actual) return
    contados.add(clave)
    avisar(texto)
  }
  ventana.addEventListener('error', (evento) => contar(evento.error, evento.filename))
  ventana.addEventListener('unhandledrejection', (evento) => contar(evento.reason))
}
