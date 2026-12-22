import { type FormEvent, useEffect, useRef, useState } from 'react'
import { cambioEnOtroLado, ErrorApi } from '../api'
import { avisar } from '../avisos'
import { ETIQUETAS_ESTADO_VIAJE, mensajeBorrarViaje } from '../etiquetas'
import { useBorrarViaje, useGuardarViaje } from '../hooks/consultas'
import { type BorradorDeViaje, esBorradorDeViaje, soltarBorrador, useBorrador } from '../hooks/useBorrador'
import type { DatosViaje, EstadoViaje, Viaje } from '../types'
import CampoFecha from './CampoFecha'
import { useConfirmar } from '../hooks/useConfirmar'

const VACIO: DatosViaje = { nombre: '', estado: 'hecho', fecha_inicio: null, fecha_fin: null, notas: '' }

// Los que muestran su error al lado; cualquier otro (el viaje ya no existe, la validación en general) va abajo.
const CAMPOS_CON_ERROR = ['nombre', 'estado', 'fecha_inicio', 'fecha_fin']

type Campo = keyof DatosViaje

/** Esos campos de `datos`, los que estén. */
function tomar(campos: Campo[], datos: Partial<DatosViaje>): Partial<DatosViaje> {
  return Object.fromEntries(campos.filter((campo) => campo in datos).map((campo) => [campo, datos[campo]]))
}

interface Props {
  /** Sin viaje, el formulario crea uno nuevo. */
  viaje?: Viaje
  /** Cuántas fotos se van con el viaje si se lo borra; null si no se pudo saber. */
  cantidadFotos?: number | null
  onGuardado?: (viaje: Viaje) => void
  onBorrado?: () => void
}

export default function ViajeForm({ viaje, cantidadFotos = 0, onGuardado, onBorrado }: Props) {
  // Formulario controlado: lo que se ve es lo guardado con los cambios sin guardar encima.
  const clave = `viaje.${viaje?.id ?? 'nuevo'}`
  const [borrador, setBorrador] = useBorrador(clave, esBorradorDeViaje)
  const guardado: DatosViaje = viaje
    ? { nombre: viaje.nombre, estado: viaje.estado, fecha_inicio: viaje.fecha_inicio,
        fecha_fin: viaje.fecha_fin, notas: viaje.notas }
    : VACIO
  const { guardar, guardando } = useGuardarViaje(viaje?.id)
  const borrar = useBorrarViaje()
  const confirmar = useConfirmar()
  const deNotion = Boolean(viaje?.notion_id)
  // De un viaje de Notion, el nombre y el estado son siempre los que trajo el último sync, y no se mandan.
  const editables: Campo[] = deNotion ? ['fecha_inicio', 'fecha_fin', 'notas'] : ['nombre', 'estado', 'fecha_inicio', 'fecha_fin', 'notas']
  const cambiados = editables.filter((campo) => borrador?.[campo] !== undefined && borrador[campo] !== guardado[campo])
  const datos: DatosViaje = { ...guardado, ...tomar(cambiados, borrador ?? {}) }
  const errores = guardar.error instanceof ErrorApi ? guardar.error.campos : {}
  // Descartar vuelve a montar las fechas: una a medio escribir vive en su campo, no en el borrador.
  const [vez, setVez] = useState(0)

  const montado = useRef(false)
  useEffect(() => {
    montado.current = true
    return () => { montado.current = false }
  }, [])

  const cambiar = <K extends Campo>(campo: K, valor: DatosViaje[K]) => {
    guardar.reset()
    setBorrador({ ...borrador, [campo]: valor, antes: { [campo]: guardado[campo], ...borrador?.antes } })
  }

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    // Al editar va solo lo que cambió, con lo que decía al empezar: así una página que quedó vieja no pisa el resto.
    const cuerpo = viaje ? tomar(cambiados, datos) : datos
    const antes = viaje && { ...tomar(cambiados, guardado), ...tomar(cambiados, borrador?.antes ?? {}) }
    // Con la promesa y no con onSuccess, que no se llama si ya se salió: el borrador de un viaje creado volvería a
    // aparecer en "Nuevo viaje". El error se muestra abajo.
    const mandar = (pedido: { datos: Partial<DatosViaje>; antes?: Partial<DatosViaje> }) =>
      guardar.mutateAsync(pedido).then((respuesta) => {
        soltarBorrador<BorradorDeViaje>(clave, borrador, (b) => b)
        if (montado.current) onGuardado?.(respuesta)
      })
    try {
      await mandar({ datos: cuerpo, antes })
    } catch (error) {
      if (cambioEnOtroLado(error)) {
        if (await confirmar({
          titulo: `"${guardado.nombre}" cambió en otro lado`,
          mensaje: `${error.message} Si seguís, queda lo que escribiste acá y eso se pierde.`, aceptar: 'Pisar con lo mío',
        })) await mandar({ datos: cuerpo }).catch(() => {})
      } else if (!montado.current && error instanceof ErrorApi && error.status === 400) {
        // Los demás errores ya se avisan solos (main.tsx); este se mostraba en el formulario, que ya no está.
        avisar(`No se guardó el viaje: ${error.message} Lo que escribiste sigue en su formulario.`)
      }
    }
  }

  const descartar = async () => {
    if (cambiados.length && !(await confirmar({
      titulo: '¿Descartar los cambios?', mensaje: 'Todavía no se guardaron y no se pueden recuperar.', aceptar: 'Descartar',
    }))) return
    setBorrador(null)
    guardar.reset()
    setVez(vez + 1)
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
      {/* Bloqueado mientras guarda: tocar algo en el medio dejaría crear el mismo viaje dos veces. */}
      <fieldset disabled={guardando}>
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

      <div className="fila" key={vez}>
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
        <button type="submit">
          {guardando ? 'Guardando…' : viaje ? 'Guardar' : 'Crear viaje'}
        </button>
        {borrador && (
          <button type="button" onClick={descartar}>Descartar cambios</button>
        )}
        {guardar.isSuccess && <span className="ok">Guardado</span>}
        {viaje && !deNotion && (
          <button type="button" className="peligro" onClick={eliminar} disabled={borrar.isPending}>Borrar</button>
        )}
      </div>
      </fieldset>
    </form>
  )
}

function Error({ mensajes }: { mensajes?: string[] }) {
  return mensajes?.length ? <span className="error">{mensajes.join(' ')}</span> : null
}
