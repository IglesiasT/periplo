import { useEffect } from 'react'
import { useTema } from '../tema/contexto'
import type { Logro } from '../types'
import { Sello } from './Logros'

// Cuánto se queda a la vista (ms): lo justo para leerlo, sin tapar el mapa.
const DURACION = 5000

interface Props {
  logro: Logro
  onVer: () => void
  onCerrar: () => void
}

/** Un cartel breve, arriba al centro del mapa, cuando un logro se acaba de completar (ver logros.recienCompletos).
 *  No lo marca como visto: la vitrina igual lo construye con su animación la próxima vez que se abre. */
export default function CartelLogro({ logro, onVer, onCerrar }: Props) {
  const { voz } = useTema().tema
  useEffect(() => {
    const plazo = setTimeout(onCerrar, DURACION)
    return () => clearTimeout(plazo)
  }, [logro.id, onCerrar])

  return (
    <div className="cartel-logro" role="status">
      <Sello cumplidos={logro.total} total={logro.total} />
      <div className="cartel-logro-texto">
        <span className="cartel-logro-titulo">{voz.completo}</span>
        <strong>{logro.nombre}</strong>
      </div>
      <button type="button" className="chip" onClick={onVer}>Ver en la vitrina</button>
      <button type="button" className="cartel-logro-cerrar" aria-label="Cerrar" title="Cerrar" onClick={onCerrar}>×</button>
    </div>
  )
}
