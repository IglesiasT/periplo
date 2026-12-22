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
