import { type ReactNode, useRef } from 'react'
import { useCerrarDesplegable } from '../hooks/useCerrarDesplegable'
import { IconoCapas } from './Iconos'
import type { Lente } from './mapa/Mapa'

const LENTES: { lente: Lente; nombre: string; ayuda: string }[] = [
  { lente: 'automatica', nombre: 'Automática', ayuda: 'Países de lejos, provincias al acercarse y, en Argentina, departamentos' },
  { lente: 'paises', nombre: 'Países', ayuda: 'Siempre países, con cualquier zoom' },
  { lente: 'provincias', nombre: 'Provincias', ayuda: 'Siempre provincias, con cualquier zoom' },
  { lente: 'departamentos', nombre: 'Departamentos', ayuda: 'Departamentos en Argentina; en el resto del mundo, provincias' },
]

interface Props {
  /** En el celular, los colores del mapa se explican acá adentro: la barra no tiene lugar para la leyenda. */
  leyenda?: ReactNode
  lente: Lente
  onCambiar: (lente: Lente) => void
}

/** Qué nivel muestra el mapa, como los modos de mapa de Victoria 3. Es un chip con la lente puesta que despliega
 *  las cuatro. Son radios de verdad: se recorren con las flechas del teclado como cualquier grupo de opciones. */
export default function SelectorLente({ lente, onCambiar, leyenda }: Props) {
  const desplegable = useRef<HTMLDetailsElement>(null)
  const actual = LENTES.find((opcion) => opcion.lente === lente) ?? LENTES[0]

  useCerrarDesplegable(desplegable)

  return (
    <details className="lentes-chip" ref={desplegable}>
      <summary className="chip chip-icono" aria-label={`Vista: ${actual.nombre}`} title={`Vista: ${actual.nombre}. ${actual.ayuda}`}>
        <IconoCapas />
      </summary>
      <fieldset className="lentes">
        <legend className="epoca-titulo">Vista del mapa</legend>
        {LENTES.map((opcion) => (
          <label key={opcion.lente} className={opcion.lente === lente ? 'activa' : ''}>
            <input
              type="radio" name="lente" value={opcion.lente} checked={opcion.lente === lente}
              onChange={() => onCambiar(opcion.lente)}
            />
            <span className="lente-nombre">{opcion.nombre}</span>
            <span className="lente-ayuda">{opcion.ayuda}</span>
          </label>
        ))}
        {leyenda}
      </fieldset>
    </details>
  )
}
