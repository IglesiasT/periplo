import { ETIQUETAS_ESTADO_VIAJE } from '../etiquetas'
import { rangoMeses } from '../fechas'
import { SOLO_LECTURA } from '../lectura'
import type { Foto, Viaje } from '../types'
import FotosLista from './FotosLista'
import ViajeForm from './ViajeForm'
import VisitasLista from './VisitasLista'

/** Lo del formulario, para leer: cuándo fue y las notas. */
function Datos({ viaje }: { viaje: Viaje }) {
  const cuando = rangoMeses(viaje.fecha_inicio, viaje.fecha_fin)
  return (
    <>
      <p className="cursiva">{[ETIQUETAS_ESTADO_VIAJE[viaje.estado], cuando].filter(Boolean).join(' · ')}</p>
      {viaje.notas && <p className="notas">{viaje.notas}</p>}
    </>
  )
}

interface Props {
  viaje: Viaje
  fotos: Foto[] | undefined
  onVolver: () => void
  marcando: boolean
  onCambiarMarcando: (marcando: boolean) => void
  aviso: string | null
  onAviso: (aviso: string | null) => void
}

export default function ViajeDetalle({ viaje, fotos, onVolver, marcando, onCambiarMarcando, aviso, onAviso }: Props) {
  const fotosDelViaje = fotos?.filter((f) => f.viaje === viaje.id)
  return (
    <>
      <button className="volver" onClick={onVolver}>← Viajes</button>
      <h2>{viaje.nombre}</h2>
      {SOLO_LECTURA ? <Datos viaje={viaje} /> : (
        // key: si cambia el viaje elegido, el formulario se vuelve a montar con sus datos.
        <ViajeForm key={viaje.id} viaje={viaje} cantidadFotos={fotosDelViaje?.length ?? null} onBorrado={onVolver} />
      )}
      {aviso && <p className="aviso-accion">{aviso}</p>}

      <div className="encabezado-seccion">
        <h3>Regiones</h3>
        {!SOLO_LECTURA && (
          <button className={marcando ? 'activa' : ''} onClick={() => onCambiarMarcando(!marcando)}>
            {marcando ? 'Listo' : 'Marcar en el mapa'}
          </button>
        )}
      </div>
      {marcando && (
        <p className="aviso">
          Hacé click en una región. Cada click avanza: visitada → deseo → sin marcar.
          Si ya figuraba como visitada, te pregunta antes.
          Marca el nivel que estás viendo: país, provincia o departamento.
        </p>
      )}
      <VisitasLista visitas={viaje.visitas} onAviso={onAviso} />

      <FotosLista viaje={viaje} fotos={fotosDelViaje} onAviso={onAviso} />
    </>
  )
}
