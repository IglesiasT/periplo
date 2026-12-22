import { QueryClientContext } from '@tanstack/react-query'
import { Component, type ContextType, type ReactNode } from 'react'
import { explicarFallo } from '../fallos'

interface Props {
  children: ReactNode
  /** Qué parte de la app cuida, con su artículo: "el mapa". Sin zona cuida la app entera y ocupa toda la pantalla. */
  zona?: string
  /** Otra salida además de reintentar, para no quedar encerrado en la zona rota. */
  salida?: { texto: string; alSalir: () => void }
}

/**
 * Una excepción al dibujar no deja la página en blanco. Hay una barrera por zona (el mapa, sus mandos, la vitrina, lo
 * que muestra el panel): si una se rompe, el resto sigue andando. La de main.tsx es la última red.
 */
export default class BarreraDeErrores extends Component<Props, { error: Error | null }> {
  static contextType = QueryClientContext
  declare context: ContextType<typeof QueryClientContext>
  state: { error: Error | null } = { error: null }

  // Si lo que la rompió son los datos, dibujar de nuevo lo mismo volvería a fallar: antes se piden otra vez.
  reintentar = async () => {
    await this.context?.refetchQueries()
    this.setState({ error: null })
  }

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }

  render() {
    const { error } = this.state
    const { children, zona, salida } = this.props
    if (!error) return children
    const explicacion = explicarFallo(error)

    const detalle = (
      <details>
        <summary>Detalle técnico</summary>
        <p>{error.message}</p>
      </details>
    )
    if (zona) {
      return (
        <section className="fallo fallo-zona" role="alert">
          <h2>No se pudo mostrar {zona}</h2>
          <p className="cursiva">{explicacion ?? 'El resto de Periplo sigue andando.'}</p>
          <div className="acciones">
            {/* Lo que tiene explicación (sin WebGL, un archivo que no bajó) no se arregla volviendo a dibujar. */}
            {!explicacion && <button type="button" onClick={this.reintentar}>Reintentar</button>}
            {salida && (
              <button
                type="button"
                onClick={() => {
                  this.setState({ error: null })
                  salida.alSalir()
                }}
              >
                {salida.texto}
              </button>
            )}
            <button type="button" onClick={() => window.location.reload()}>Recargar</button>
          </div>
          {detalle}
        </section>
      )
    }
    return (
      <main className="fallo fallo-pagina" role="alert">
        <Brujula />
        <h1>Perdimos el rumbo</h1>
        <p className="cursiva">
          {explicacion ?? 'Algo falló al dibujar la página.'} Tus viajes y tus fichas están a salvo, y lo que
          estabas escribiendo sigue guardado.
        </p>
        <div className="acciones">
          <button type="button" onClick={() => window.location.reload()}>Recargar</button>
          {/* Sin lo elegido en la URL: si es eso lo que falla, recargar volvería a romperse. */}
          <button type="button" onClick={() => window.location.assign(window.location.pathname)}>Volver al inicio</button>
        </div>
        {detalle}
      </main>
    )
  }
}

// Dibujada acá y sin depender de nada: lo que se rompió puede ser cualquier otra cosa.
function Brujula() {
  return (
    <svg className="fallo-brujula" viewBox="-40 -40 80 80" width="96" height="96" aria-hidden="true">
      <circle r="36" fill="none" stroke="currentColor" />
      <circle r="31" fill="none" stroke="currentColor" strokeWidth="0.5" />
      <path d="M0 -36V-30M0 36V30M-36 0H-30M36 0H30" stroke="currentColor" />
      <g transform="rotate(128)">
        <path className="fallo-aguja" d="M0 -27L6 0H-6Z" />
        <path d="M0 27L6 0H-6Z" fill="none" stroke="currentColor" />
      </g>
    </svg>
  )
}
