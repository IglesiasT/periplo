import { useMemo, useRef } from 'react'
import { contarCruces, crucesDe } from '../colecciones'
import { useCerrarDesplegable } from '../hooks/useCerrarDesplegable'
import { useColeccionesVisibles, usePreferenciaPersonajes } from '../hooks/usePreferenciaPersonajes'
import type { Coleccion } from '../types'
import { IconoPersona } from './Iconos'

interface Props {
  colecciones: Coleccion[]
  /** Abre la ficha de una región. */
  onElegirRegion: (codigo: string) => void
}

/** El chip de los personajes: prende sus puntos en el mapa, elige qué colecciones se ven en toda la app y cuenta con
 *  quiénes me crucé. */
export default function Personajes({ colecciones, onElegirRegion }: Props) {
  const desplegable = useRef<HTMLDetailsElement>(null)
  useCerrarDesplegable(desplegable)
  const { enMapa, ocultas, cambiar } = usePreferenciaPersonajes()
  const visibles = useColeccionesVisibles()
  const cruces = useMemo(() => crucesDe(visibles), [visibles])

  const alternar = (id: string) =>
    cambiar({ ocultas: ocultas.includes(id) ? ocultas.filter((o) => o !== id) : [...ocultas, id] })

  return (
    <details className="lentes-chip personajes-chip" ref={desplegable}>
      <summary
        className={enMapa ? 'chip chip-icono prendido' : 'chip chip-icono'} aria-label="Personajes"
        title={`Personajes: quién pasó por cada lugar${enMapa ? '. Están en el mapa' : ''}`}
      >
        <IconoPersona />
      </summary>
      <div className="personajes-tarjeta">
        <p className="epoca-titulo">Personajes</p>
        <label>
          <input type="checkbox" checked={enMapa} onChange={(e) => cambiar({ enMapa: e.target.checked })} />
          Mostrar en el mapa
        </label>
        {enMapa && <p className="tenue personajes-ayuda">Rombo lleno: estuviste en esa provincia.</p>}
        <fieldset>
          <legend className="tenue">Colecciones</legend>
          {colecciones.map(({ id, nombre }) => (
            <label key={id}>
              <input type="checkbox" checked={!ocultas.includes(id)} onChange={() => alternar(id)} />
              {nombre}
            </label>
          ))}
        </fieldset>
        {cruces.length > 0 && (
          <>
            <p className="cursiva">Te cruzaste con {contarCruces(cruces)} de {cruces.length}:</p>
            <ul className="cruces">
              {cruces.map(({ persona, lugares }) => (
                <li key={persona} className={lugares.length ? '' : 'tenue'}>
                  {persona}
                  {lugares.length === 0 && ' · todavía no'}
                  {lugares.map(({ codigo, nombre, donde }) => (
                    <span key={codigo} className="tenue personaje-lugar">
                      Estuviste en{' '}
                      <button
                        type="button" className="enlace"
                        onClick={() => {
                          desplegable.current!.open = false
                          onElegirRegion(codigo)
                        }}
                      >
                        {nombre}
                      </button>
                      , donde {donde}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </details>
  )
}
