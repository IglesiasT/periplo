import { type CSSProperties, useState } from 'react'
import { ETIQUETAS_ESTADO_VIAJE, ETIQUETAS_MARCA, ETIQUETAS_NIVEL, etiquetaVisita } from '../etiquetas'
import { urlBandera } from '../banderas'
import { agruparViajes, paisesDeViaje } from '../diario'
import { mesCorto } from '../fechas'
import { useMarcas, useVisitasSueltas } from '../hooks/consultas'
import { SOLO_LECTURA } from '../lectura'
import type { Viaje } from '../types'
import ErrorDeCarga from './ErrorDeCarga'

// Más banderas que estas no entran en el renglón: el resto se cuenta.
const BANDERAS_A_LA_VISTA = 4

type Filtro = 'todos' | 'hechos' | 'planes'

const FILTROS: Record<Filtro, { nombre: string; incluye: (viaje: Viaje) => boolean }> = {
  todos: { nombre: 'Todos', incluye: () => true },
  hechos: { nombre: 'Hechos', incluye: (v) => v.estado === 'hecho' },
  planes: { nombre: 'Planes', incluye: (v) => v.estado !== 'hecho' },
}

interface Props {
  viajes: Viaje[] | undefined
  cargando: boolean
  error: Error | null
  onElegir: (id: number) => void
  onNuevo: () => void
  /** Abre la ficha de una región. */
  onElegirRegion: (codigo: string) => void
  /** El modo de marcar sin viaje: cada click en el mapa avanza la marca de esa región. */
  marcando: boolean
  onCambiarMarcando: (marcando: boolean) => void
  aviso: string | null
}

export default function ViajesLista({
  viajes, cargando, error, onElegir, onNuevo, onElegirRegion, marcando, onCambiarMarcando, aviso,
}: Props) {
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const { anios, proximos } = agruparViajes(viajes?.filter(FILTROS[filtro].incluye) ?? [])
  return (
    <>
      <div className="encabezado-seccion">
        <div className="filtros">
          {(Object.keys(FILTROS) as Filtro[]).map((f) => (
            <button key={f} className={f === filtro ? 'activa' : ''} onClick={() => setFiltro(f)}>
              {FILTROS[f].nombre}
            </button>
          ))}
        </div>
        {!SOLO_LECTURA && (
          <span className="acciones-lista">
            <button
              className={marcando ? 'activa' : ''} onClick={() => onCambiarMarcando(!marcando)}
              title="Sin viaje: corregir lo que dice el mapa o marcar donde viviste"
            >
              {marcando ? 'Listo' : 'Marcar'}
            </button>
            <button onClick={onNuevo}>+ Viaje</button>
          </span>
        )}
      </div>
      {marcando && (
        <p className="aviso">
          Hacé click en una región. Cada click avanza: visitada → hogar → deseo → sin marca.
          Le gana a lo que digan los viajes y Notion, sin borrarlos; si pisa algo, te pregunta antes.
        </p>
      )}
      {aviso && <p className="aviso-accion">{aviso}</p>}

      {cargando && <p className="vacio">Cargando…</p>}
      {error && <ErrorDeCarga que="los viajes" error={error} />}

      {anios.map(({ anio, viajes: delAnio }) => (
        <section key={anio ?? 'sin-fecha'} className="anio-viajes">
          <h3 className="anio">
            {anio ?? 'Sin fecha'}
            <span className="tenue"> · {delAnio.length === 1 ? '1 viaje' : `${delAnio.length} viajes`}</span>
          </h3>
          <LineaDeViajes viajes={delAnio} onElegir={onElegir} />
        </section>
      ))}
      {proximos.length > 0 && (
        <section className="anio-viajes">
          <h3>Próximos</h3>
          <LineaDeViajes viajes={proximos} onElegir={onElegir} />
        </section>
      )}

      <MarcadoAMano onElegir={onElegirRegion} />
      <LugaresSueltos onElegir={onElegirRegion} />
    </>
  )
}

/** Los viajes como una línea de tiempo: el mes, un punto sobre la línea y el viaje con las banderas de sus países. */
function LineaDeViajes({ viajes, onElegir }: { viajes: Viaje[]; onElegir: (id: number) => void }) {
  return (
    <ul className="linea-viajes">
      {viajes.map((v, i) => {
        const paises = paisesDeViaje(v)
        const resto = paises.length - BANDERAS_A_LA_VISTA
        const regiones = v.visitas.length
          ? `${v.visitas.length} ${v.visitas.length === 1 ? 'región' : 'regiones'}` : 'sin regiones aún'
        return (
          // --orden escalona la entrada de cada viaje (ver .linea-viajes li en index.css).
          <li key={v.id} style={{ '--orden': Math.min(i, 10) } as CSSProperties}>
            <button onClick={() => onElegir(v.id)}>
              <span className="viaje-mes">{mesCorto(v.fecha_inicio ?? v.fecha_fin)}</span>
              <span className={v.estado === 'hecho' ? 'marca marca-hecho' : 'marca marca-plan'} aria-hidden="true" />
              <span className="viaje-texto">
                <strong>{v.nombre}</strong>
                <span className="viaje-detalle">
                  {/* De adorno: los países ya están en el nombre del viaje y en su detalle. */}
                  {paises.slice(0, BANDERAS_A_LA_VISTA).map((codigo) => (
                    <img key={codigo} className="bandera" src={urlBandera(codigo)!} alt="" />
                  ))}
                  {resto > 0 && <span className="tenue">+{resto}</span>}
                  <span className="tenue">
                    {v.estado === 'hecho' ? regiones : `${ETIQUETAS_ESTADO_VIAJE[v.estado]} · ${regiones}`}
                  </span>
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Lo que marqué a mano en el mapa, sin viaje: correcciones y donde viví. */
function MarcadoAMano({ onElegir }: { onElegir: (codigo: string) => void }) {
  const { data, error } = useMarcas()
  if (error) return <ErrorDeCarga que="lo marcado a mano" error={error} />
  if (!data?.length) return null
  return (
    <section>
      <h3>Marcado a mano</h3>
      <ul className="viajes">
        {data.map((marca) => (
          <li key={marca.codigo}>
            <button onClick={() => onElegir(marca.codigo)}>
              <span className={marca.estado === 'deseo' || marca.estado === 'ninguno' ? 'marca marca-plan' : 'marca marca-hecho'}
                    aria-hidden="true" />
              <span className="viaje-texto">
                <strong>{marca.nombre}</strong>
                <span className="tenue">{ETIQUETAS_NIVEL[marca.nivel]} · {ETIQUETAS_MARCA[marca.estado]}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Lo visitado que no cuelga de ningún viaje (los Lugares de Notion sin destino): pinta el mapa igual. */
function LugaresSueltos({ onElegir }: { onElegir: (codigo: string) => void }) {
  const { data, error } = useVisitasSueltas()
  if (error) return <ErrorDeCarga que="los lugares sueltos" error={error} />
  if (!data?.length) return null
  const ordenadas = [...data].sort((a, b) => a.region_nombre.localeCompare(b.region_nombre, 'es'))
  return (
    <section>
      <h3>Lugares sueltos</h3>
      <ul className="viajes">
        {ordenadas.map((visita) => (
          <li key={visita.id}>
            <button onClick={() => onElegir(visita.region)}>
              <span className={visita.realizada ? 'marca marca-hecho' : 'marca marca-plan'} aria-hidden="true" />
              <span className="viaje-texto">
                <strong>{visita.region_nombre}</strong>
                <span className="tenue">
                  {ETIQUETAS_NIVEL[visita.region_nivel]} · {etiquetaVisita(visita)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
