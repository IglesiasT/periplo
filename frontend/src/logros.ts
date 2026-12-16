import type { Logro } from './types'

/** Arriba lo que está en curso, del más avanzado al menos; los completos, al final. */
export function ordenarLogros(logros: Logro[]): Logro[] {
  const avance = (l: Logro) => (l.total ? l.cumplidos / l.total : 0)
  return [...logros].sort((a, b) => Number(a.completo) - Number(b.completo) || avance(b) - avance(a)
    || a.nombre.localeCompare(b.nombre, 'es'))
}

/** En la vitrina, los sellados van arriba, como trofeos; después, lo mismo que la lista. */
export function ordenarVitrina(logros: Logro[]): Logro[] {
  const ordenados = ordenarLogros(logros)
  return [...ordenados.filter((l) => l.completo), ...ordenados.filter((l) => !l.completo)]
}

/** Los logros que se completaron entre una respuesta y la siguiente: los que el cartel celebra. Sin respuesta anterior
 *  (la app recién abre) no hay nada que celebrar, aunque haya logros completos. */
export function recienCompletos(antes: Logro[] | undefined, ahora: Logro[] | undefined): Logro[] {
  if (!antes || !ahora) return []
  const yaEstaban = new Set(antes.filter((l) => l.completo).map((l) => l.id))
  return ahora.filter((l) => l.completo && !yaEstaban.has(l.id))
}
