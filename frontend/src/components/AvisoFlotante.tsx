import { useSyncExternalStore } from 'react'
import { avisar, avisoActual, escucharAvisos } from '../avisos'

/** Lo que no se pudo guardar, arriba de todo y sin importar qué se esté mirando (ver avisos.ts). */
export default function AvisoFlotante() {
  const texto = useSyncExternalStore(escucharAvisos, avisoActual)
  if (!texto) return null
  return (
    <div className="fallo fallo-aviso aviso-flotante" role="alert">
      <span>{texto}</span>
      <button type="button" onClick={() => avisar(null)}>Entendido</button>
    </div>
  )
}
