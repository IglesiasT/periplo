import { useReintentarFallidas } from '../hooks/consultas'

/** Algo que no se pudo cargar: qué, por qué y cómo volver a probar. `que`, con su artículo: "los viajes". */
export default function ErrorDeCarga({ que, error }: { que: string; error: Error }) {
  const reintentar = useReintentarFallidas()
  return (
    <p className="error" role="alert">
      {/^l[oa]s /.test(que) ? 'No se pudieron cargar' : 'No se pudo cargar'} {que}: {error.message}{' '}
      <button type="button" className="enlace" onClick={reintentar}>Reintentar</button>
    </p>
  )
}
