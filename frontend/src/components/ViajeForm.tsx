import type { FormEvent } from 'react'
import { ErrorApi } from '../api'
import { ETIQUETAS_ESTADO_VIAJE, mensajeBorrarViaje } from '../etiquetas'
import { useBorrarViaje, useGuardarViaje } from '../hooks/consultas'
import { esBorradorDeViaje, useBorrador } from '../hooks/useBorrador'
import type { DatosViaje, EstadoViaje, Viaje } from '../types'
import CampoFecha from './CampoFecha'
import { useConfirmar } from '../hooks/useConfirmar'

const VACIO: DatosViaje = { nombre: '', estado: 'hecho', fecha_inicio: null, fecha_fin: null, notas: '' }

// Los que muestran su error al lado; cualquier otro (el viaje ya no existe, la validación en general) va abajo.
const CAMPOS_CON_ERROR = ['nombre', 'estado', 'fecha_inicio', 'fecha_fin']

interface Props {
  /** Sin viaje, el formulario crea uno nuevo. */
  viaje?: Viaje
  /** Cuántas fotos se van con el viaje si se lo borra. */
  cantidadFotos?: number
  onGuardado?: (viaje: Viaje) => void
  onBorrado?: () => void
}

export default function ViajeForm({ viaje, cantidadFotos = 0, onGuardado, onBorrado }: Props) {
  // Formulario controlado: lo que se ve es lo guardado con los cambios sin guardar encima.
  const [borrador, setBorrador] = useBorrador(`viaje.${viaje?.id ?? 'nuevo'}`, esBorradorDeViaje)
  const guardado: DatosViaje = viaje
    ? { nombre: viaje.nombre, estado: viaje.estado, fecha_inicio: viaje.fecha_inicio,
        fecha_fin: viaje.fecha_fin, notas: viaje.notas }
    : VACIO
  const guardar = useGuardarViaje()
  const borrar = useBorrarViaje()
  const confirmar = useConfirmar()
  const deNotion = Boolean(viaje?.notion_id)
  // De un viaje de Notion, el nombre y el estado son siempre los que trajo el último sync.
  const datos: DatosViaje = {
    ...guardado, ...borrador, ...(deNotion && { nombre: guardado.nombre, estado: guardado.estado }),
  }
  const errores = guardar.error instanceof ErrorApi ? guardar.error.campos : {}

  const cambiar = <K extends keyof DatosViaje>(campo: K, valor: DatosViaje[K]) => {
    guardar.reset()
    setBorrador({ ...datos, [campo]: valor })
  }

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    // De un viaje de Notion no se mandan nombre ni estado: si el sync los cambió con esta página abierta,
    // los que tiene la página son viejos y el backend rechazaría todo el guardado.
    const { fecha_inicio, fecha_fin, notas } = datos
    guardar.mutate({ id: viaje?.id, datos: deNotion ? { fecha_inicio, fecha_fin, notas } : datos }, {
      onSuccess: (respuesta) => {
        setBorrador(null)
        onGuardado?.(respuesta)
      },
    })
  }

  const eliminar = async () => {
    if (!viaje) return
    const mensaje = mensajeBorrarViaje(viaje.nombre, viaje.visitas.length, cantidadFotos)
    if (await confirmar({ titulo: `¿Borrar "${viaje.nombre}"?`, mensaje, aceptar: 'Borrar' })) {
      // Con la promesa y no con onSuccess: al refrescarse la lista este formulario se desmonta antes de que la
      // mutación termine, y sus callbacks ya no se llamarían. Si falla, el error se muestra abajo.
      borrar.mutateAsync(viaje.id).then(() => {
        setBorrador(null)
        onBorrado?.()
      }, () => {})
    }
  }

  return (
    <form className="formulario" onSubmit={enviar}>
      {deNotion && <p className="aviso">Viene de Notion: el nombre y el estado se editan allá.</p>}

      <label>
        Nombre
        <input value={datos.nombre} required disabled={deNotion} onChange={(e) => cambiar('nombre', e.target.value)} />
        <Error mensajes={errores.nombre} />
      </label>

      <label>
        Estado
        <select value={datos.estado} disabled={deNotion}
                onChange={(e) => cambiar('estado', e.target.value as EstadoViaje)}>
          {Object.entries(ETIQUETAS_ESTADO_VIAJE).map(([valor, etiqueta]) => (
            <option key={valor} value={valor}>{etiqueta}</option>
          ))}
        </select>
        <Error mensajes={errores.estado} />
      </label>

      <div className="fila">
        <label>
          Desde
          <CampoFecha valor={datos.fecha_inicio} onCambio={(iso) => cambiar('fecha_inicio', iso)} />
        </label>
        <label>
          Hasta
          <CampoFecha valor={datos.fecha_fin} onCambio={(iso) => cambiar('fecha_fin', iso)} />
        </label>
      </div>
      <Error mensajes={errores.fecha_inicio} />
      <Error mensajes={errores.fecha_fin} />

      <label>
        Notas
        <textarea rows={4} value={datos.notas} onChange={(e) => cambiar('notas', e.target.value)} />
      </label>

      {guardar.error && !CAMPOS_CON_ERROR.some((campo) => errores[campo]) && (
        <Error mensajes={[guardar.error.message]} />
      )}

      {borrar.error && <Error mensajes={[borrar.error.message]} />}

      <div className="acciones">
        <button type="submit" disabled={guardar.isPending}>
          {guardar.isPending ? 'Guardando…' : viaje ? 'Guardar' : 'Crear viaje'}
        </button>
        {borrador && (
          <button type="button" onClick={() => { setBorrador(null); guardar.reset() }}>Descartar cambios</button>
        )}
        {guardar.isSuccess && <span className="ok">Guardado</span>}
        {viaje && !deNotion && (
          <button type="button" className="peligro" onClick={eliminar} disabled={borrar.isPending}>Borrar</button>
        )}
      </div>
    </form>
  )
}

function Error({ mensajes }: { mensajes?: string[] }) {
  return mensajes?.length ? <span className="error">{mensajes.join(' ')}</span> : null
}
