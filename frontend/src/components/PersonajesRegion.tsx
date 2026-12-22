import { aniosDeHecho, ETIQUETAS_HECHO, fuenteComun, type GrupoDeHechos, hechosDeRegion } from '../colecciones'
import { useColecciones } from '../hooks/consultas'
import { useColeccionesVisibles } from '../hooks/usePreferenciaPersonajes'
import ErrorDeCarga from './ErrorDeCarga'

/** Quién pasó por una región, según las colecciones (ver backend/data/colecciones/). Sin nadie, no aparece. */
export default function PersonajesRegion({ codigo }: { codigo: string }) {
  const { error } = useColecciones()
  const grupos = hechosDeRegion(codigo, useColeccionesVisibles())
  if (grupos.length === 0 && !error) return null

  return (
    <section>
      <h3>Quién pasó por acá</h3>
      {error && <ErrorDeCarga que="los personajes" error={error} />}
      {grupos.map((grupo) => <Personaje key={grupo.persona ?? ''} grupo={grupo} codigo={codigo} />)}
    </section>
  )
}

function Personaje({ grupo, codigo }: { grupo: GrupoDeHechos; codigo: string }) {
  const { persona, hechos } = grupo
  const fuente = fuenteComun(grupo)
  return (
    <div className="personaje">
      <p className="personaje-nombre">
        <strong>{persona ?? 'Curiosidades'}</strong>
        {fuente && <span className="tenue"> · <EnlaceWikipedia url={fuente} /></span>}
      </p>
      <ol className="linea-historica">
        {hechos.map((hecho) => (
          <li key={`${hecho.desde} ${hecho.lugar} ${hecho.texto}`}>
            <span className="tramo-anios">{aniosDeHecho(hecho)}</span>
            <span>
              {hecho.texto}
              <span className="tenue personaje-lugar">
                {hecho.lugar} · {ETIQUETAS_HECHO[hecho.tipo]}
                {!fuente && <> · <EnlaceWikipedia url={hecho.fuente} /></>}
              </span>
              {/* En la ficha de un país: en cuál de sus provincias estuve. El mapa no sabe si fue en la misma ciudad. */}
              {hecho.visitada && hecho.ancestros.at(-1) === codigo && (
                <span className="tenue personaje-lugar">Estuviste en {hecho.region_nombre}</span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function EnlaceWikipedia({ url }: { url: string }) {
  return <a href={url} target="_blank" rel="noreferrer">Wikipedia</a>
}
