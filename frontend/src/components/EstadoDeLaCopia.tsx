import { useSyncExternalStore } from 'react'
import { type EstadoCopia, escucharCopia, estadoCopia } from '../copia'

const useCopia = () => useSyncExternalStore(escucharCopia, estadoCopia)

/** En el celular, si la compu no contestó: lo que se ve es la copia de la última vez. */
export function AvisoDeCopia() {
  const { de } = useCopia()
  if (!de) return null
  const cuando = new Date(de).toLocaleString('es-AR', {
    day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false,
  })
  return <p className="estado-copia" role="status">Sin conexión con tu compu. Esto es de la última vez, el {cuando}.</p>
}

const ESTADOS: Record<Exclude<EstadoCopia['lista'], 'no'>, string> = {
  guardando: 'Guardando para verlo sin conexión…',
  si: 'Guardado para verlo sin conexión.',
  incompleta: 'No se pudo guardar todo para verlo sin conexión. Se vuelve a intentar al abrir la app.',
  'sin-lugar': 'No hay lugar en el teléfono para guardarlo y verlo sin conexión.',
}

/** Al pie del panel: si ya se lo puede llevar para ver sin conexión. */
export function CopiaLista() {
  const { de, lista } = useCopia()
  if (de || lista === 'no') return null
  return <p className="estado-copia" role="status">{ESTADOS[lista]}</p>
}
