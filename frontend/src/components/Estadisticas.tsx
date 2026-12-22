import { useState } from 'react'
import { contarCruces, crucesDe } from '../colecciones'
import { useEstadisticas } from '../hooks/consultas'
import { useContador } from '../hooks/useContador'
import { useColeccionesVisibles } from '../hooks/usePreferenciaPersonajes'
import ErrorDeCarga from './ErrorDeCarga'

const proporcion = (visitados: number, total: number) => (total ? (100 * visitados) / total : 0)

// Los países con más recorrido; el resto se despliega a pedido, para que la pestaña no sea una planilla.
const PAISES_A_LA_VISTA = 5

export default function Estadisticas() {
  const { data, error } = useEstadisticas()
  const cruces = crucesDe(useColeccionesVisibles())
  const [todosLosPaises, setTodosLosPaises] = useState(false)

  if (error) return <ErrorDeCarga que="los números" error={error} />
  if (!data) return <p className="vacio">Cargando…</p>

  const paises = todosLosPaises ? data.paises : data.paises.slice(0, PAISES_A_LA_VISTA)
  const ocultos = data.paises.length - PAISES_A_LA_VISTA

  return (
    <section className="estadisticas">
      {/* Los países son la cifra del proyecto: va grande, el resto acompaña en frases. */}
      <div className="cifra-principal">
        <CifraGrande valor={data.paises_visitados} />
        <span className="cursiva">
          {data.paises_visitados === 1 ? 'país' : 'países'} de {data.paises_total},<br />
          en {data.continentes_visitados} de {data.continentes_total} continentes
        </span>
      </div>
      <ul className="frases-cifras">
        <li>
          <span className="cifra-valor">{data.provincias_argentinas_visitadas}</span>
          {' '}de {data.provincias_argentinas_total} provincias argentinas
        </li>
        <li>
          <span className="cifra-valor">{data.entidades_historicas_pisadas}</span>
          {' '}{data.entidades_historicas_pisadas === 1 ? 'entidad histórica pisada' : 'entidades históricas pisadas'}
        </li>
        {cruces.length > 0 && (
          <li>
            <span className="cifra-valor">{contarCruces(cruces)}</span>
            {' '}de {cruces.length} personajes que pasaron por donde estuviste
          </li>
        )}
      </ul>

      <h3>Continentes</h3>
      <ul className="continentes">
        {data.continentes.map((c) => (
          <li key={c.continente} className={c.visitados > 0 ? 'pisado' : ''}>
            <span className="continente-nombre">{c.continente}</span>
            <span className="tenue">{c.visitados} de {c.total}</span>
          </li>
        ))}
      </ul>

      <h3>Países</h3>
      <ul className="barras">
        {paises.map((p) => (
          <li key={p.codigo}>
            <div className="barra-titulo">
              <span>{p.nombre}</span>
              <span className="tenue">{p.provincias_visitadas}/{p.provincias_total} provincias</span>
            </div>
            <Barra porcentaje={proporcion(p.provincias_visitadas, p.provincias_total)} />
          </li>
        ))}
      </ul>
      {ocultos > 0 && (
        <button className="enlace" onClick={() => setTodosLosPaises(!todosLosPaises)}>
          {todosLosPaises ? 'Ver menos' : `Ver los otros ${ocultos}`}
        </button>
      )}
    </section>
  )
}

// Al abrir Números, la cifra cuenta desde cero hasta los países visitados.
function CifraGrande({ valor }: { valor: number }) {
  return <span className="cifra-grande" aria-label={String(valor)}>{useContador(valor, { desdeCero: true })}</span>
}

function Barra({ porcentaje }: { porcentaje: number }) {
  // Mínimo visible para que un 0,5 % no desaparezca.
  const ancho = porcentaje > 0 ? Math.max(porcentaje, 1.5) : 0
  return (
    <div className="barra">
      <div style={{ width: `${Math.min(ancho, 100)}%` }} />
    </div>
  )
}
