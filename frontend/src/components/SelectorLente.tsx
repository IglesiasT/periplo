import { useEffect, useRef } from 'react'
import { IconoCapas } from './Iconos'
import type { Lente } from './mapa/Mapa'

const LENTES: { lente: Lente; nombre: string; ayuda: string }[] = [
  { lente: 'automatica', nombre: 'Automática', ayuda: 'Países de lejos, provincias al acercarse y, en Argentina, departamentos' },
  { lente: 'paises', nombre: 'Países', ayuda: 'Siempre países, con cualquier zoom' },
  { lente: 'provincias', nombre: 'Provincias', ayuda: 'Siempre provincias, con cualquier zoom' },
  { lente: 'departamentos', nombre: 'Departamentos', ayuda: 'Departamentos en Argentina; en el resto del mundo, provincias' },
]

interface Props {
  lente: Lente
  onCambiar: (lente: Lente) => void
}

/** Qué nivel muestra el mapa, como los modos de mapa de Victoria 3. Es un chip con la lente puesta que despliega
 *  las cuatro. Son radios de verdad: se recorren con las flechas del teclado como cualquier grupo de opciones. */
export default function SelectorLente({ lente, onCambiar }: Props) {
  const desplegable = useRef<HTMLDetailsElement>(null)
  const actual = LENTES.find((opcion) => opcion.lente === lente) ?? LENTES[0]

  // Se cierra con un click afuera o con Escape, como cualquier menú.
  useEffect(() => {
    const cerrarSiAfuera = (evento: PointerEvent) => {
      const elemento = desplegable.current
      if (elemento?.open && !elemento.contains(evento.target as Node)) elemento.open = false
    }
    const cerrarConEscape = (evento: KeyboardEvent) => {
      const elemento = desplegable.current
      if (evento.key !== 'Escape' || !elemento?.open) return
      elemento.open = false
      elemento.querySelector('summary')?.focus()
    }
    document.addEventListener('pointerdown', cerrarSiAfuera)
    document.addEventListener('keydown', cerrarConEscape)
    return () => {
      document.removeEventListener('pointerdown', cerrarSiAfuera)
      document.removeEventListener('keydown', cerrarConEscape)
    }
  }, [])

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
      </fieldset>
    </details>
  )
}
