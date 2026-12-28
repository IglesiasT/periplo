import { formatearFecha } from '../etiquetas'
import { useFichas } from '../hooks/consultas'
import { SOLO_LECTURA } from '../lectura'
import ErrorDeCarga from './ErrorDeCarga'

/** Las fichas escritas, de la última editada a la primera, para volver a ellas sin buscar la región en el mapa. */
export default function FichasLista({ onElegir }: { onElegir: (codigo: string) => void }) {
  const fichas = useFichas()

  if (fichas.isPending) return <p className="vacio">Cargando…</p>
  if (fichas.error) return <ErrorDeCarga que="las fichas" error={fichas.error} />
  if (fichas.data.length === 0) {
    if (SOLO_LECTURA) return <p className="cursiva">Todavía no hay ninguna escrita. Se escriben en la compu.</p>
    return <p className="cursiva">Hacé click en una región del mapa para abrir su ficha y escribir sobre ella.</p>
  }

  return (
    <ul className="viajes">
      {fichas.data.map((ficha) => (
        <li key={ficha.codigo}>
          <button onClick={() => onElegir(ficha.codigo)}>
            <span className="viaje-texto">
              <strong>{ficha.nombre}</strong>
              <span className="tenue">{formatearFecha(ficha.actualizada.slice(0, 10))}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
