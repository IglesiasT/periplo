import { ETIQUETAS_ESTADO } from '../../etiquetas'
import type { Tema } from '../../tema'
import type { EstadoRegion } from '../../types'

/** Una tira chica abajo a la izquierda: los cuatro colores y sus nombres, sin marco grande que compita con el mapa. */
export default function Leyenda({ tema, personajes = false }: { tema: Tema; personajes?: boolean }) {
  const items = [
    ...(Object.keys(tema.estados) as EstadoRegion[]).map((estado) => ({
      etiqueta: ETIQUETAS_ESTADO[estado], color: tema.estados[estado], clase: estado === 'deseo' ? 'deseo' : '',
    })),
    { etiqueta: 'Sin visitar', color: tema.mapa.noVisitado, clase: '' },
  ]
  const rombo = { color: tema.mapa.personaje }
  return (
    <ul className="leyenda" aria-label="Leyenda">
      {items.map(({ etiqueta, color, clase }) => (
        <li key={etiqueta}>
          <span className={`leyenda-color ${clase}`} style={{ background: color }} />
          {etiqueta}
        </li>
      ))}
      {/* Qué es un rombo, solo mientras los hay. */}
      {personajes && (
        <>
          <li><span className="leyenda-rombo lleno" style={rombo} />Personaje, estuviste</li>
          <li><span className="leyenda-rombo" style={rombo} />Personaje, todavía no</li>
        </>
      )}
    </ul>
  )
}
