import { ErrorApi } from '../api'
import { SIN_COPIA } from '../copia'
import { SIN_SERVIDOR, TARDA_DEMASIADO } from '../fallos'
import Globo, { type Escena } from '../globo/Globo'

/** Qué le pasó al servidor, según el error. */
function contar(error: Error): { escena: Escena; titulo: string } {
  const noEsta = [SIN_SERVIDOR, TARDA_DEMASIADO].includes(error.message)
  // En el celular, sin la compu y sin copia de lo que se pidió, contesta el service worker.
  if (noEsta || (error instanceof ErrorApi && error.status === SIN_COPIA)) return { escena: 'dormido', titulo: 'Periplo está durmiendo' }
  if (error instanceof ErrorApi && error.status >= 500) return { escena: 'enfermo', titulo: 'El servidor se descompuso' }
  return { escena: 'curita', titulo: 'Faltan datos del mapa' }
}

/** Encima de los mandos del mapa: sin estos datos el mapa queda mudo, sin explicar por qué. */
export default function AvisoDeDatos({ error, onReintentar }: { error: Error; onReintentar: () => void }) {
  const { escena, titulo } = contar(error)
  return (
    <div className="aviso-datos" role="alert">
      <Globo chico escena={escena} className="fallo-globo" />
      <div>
        <strong>{titulo}</strong>
        <p>No se pudieron cargar los datos del mapa: {error.message}</p>
      </div>
      <button type="button" onClick={onReintentar}>Reintentar</button>
    </div>
  )
}
