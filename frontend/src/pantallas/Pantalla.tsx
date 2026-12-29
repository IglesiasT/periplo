import type { ReactNode } from 'react'
import Globo, { type Escena } from '../globo/Globo'

interface Props {
  escena: Escena
  titulo: string
  children: ReactNode
  acciones: ReactNode
  detalle?: ReactNode
}

/** Una pantalla entera de error: el globo, qué pasó y cómo seguir. La usan la app (BarreraDeErrores) y las páginas sueltas
 *  (generar.tsx), así que no puede depender de nada más. La viste pantalla.css. */
export default function Pantalla({ escena, titulo, children, acciones, detalle }: Props) {
  return (
    <main className="fallo-pagina" role="alert">
      <Globo escena={escena} className="fallo-globo" />
      <h1>{titulo}</h1>
      <p>{children}</p>
      <div className="fallo-acciones">{acciones}</div>
      {detalle}
    </main>
  )
}
