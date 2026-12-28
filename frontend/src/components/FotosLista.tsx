import { useRef, useState } from 'react'
import { avisar } from '../avisos'
import { formatearFecha } from '../etiquetas'
import { useBorrarFoto, useCrearVisita, useSubirFoto } from '../hooks/consultas'
import { SOLO_LECTURA } from '../lectura'
import type { Foto, Viaje } from '../types'
import { useConfirmar } from '../hooks/useConfirmar'

interface Props {
  viaje: Viaje
  /** undefined si todavía no se sabe: no cargaron, o el pedido falló. */
  fotos: Foto[] | undefined
  onAviso: (aviso: string | null) => void
}

export default function FotosLista({ viaje, fotos, onAviso }: Props) {
  const subir = useSubirFoto()
  const borrar = useBorrarFoto()
  const crearVisita = useCrearVisita()
  const confirmar = useConfirmar()
  const selector = useRef<HTMLInputElement>(null)
  const [progreso, setProgreso] = useState<string | null>(null)

  const subirTodas = async (elegidos: FileList | null) => {
    // Una copia: la lista del campo se vacía al limpiarlo, y la cuenta del final daría mal.
    const archivos = [...(elegidos ?? [])]
    if (!archivos.length) return
    onAviso(null)
    const errores: string[] = []
    let sinGps = 0
    // De a una: cada foto se procesa en el backend (EXIF, miniatura, región).
    for (const [i, archivo] of archivos.entries()) {
      setProgreso(`Subiendo ${i + 1}/${archivos.length}…`)
      try {
        const foto = await subir.mutateAsync({ viaje: viaje.id, archivo })
        if (foto.lat === null) sinGps++
      } catch (error) {
        errores.push(`${archivo.name}: ${(error as Error).message}`)
      }
    }
    setProgreso(null)
    if (selector.current) selector.current.value = ''
    const subidas = archivos.length - errores.length
    // Con errores va al aviso flotante: puede tardar, y para entonces se puede estar mirando otra cosa.
    const decir = errores.length ? avisar : onAviso
    decir([
      `${subidas} ${subidas === 1 ? 'foto subida' : 'fotos subidas'}`
        + (sinGps ? ` (${sinGps} sin GPS: no aparecen en el mapa).` : '.'),
      ...errores,
    ].join(' '))
  }

  const agregarRegion = (foto: Foto) =>
    foto.region && crearVisita.mutate(
      { viaje: viaje.id, region: foto.region, realizada: true },
      { onError: (e) => onAviso(e.message) },
    )

  return (
    <>
      <div className="encabezado-seccion">
        <h3>Fotos</h3>
        {!SOLO_LECTURA && (
          <>
            <button onClick={() => selector.current?.click()} disabled={progreso !== null}>
              {progreso ?? 'Subir'}
            </button>
            <input ref={selector} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden
                   onChange={(e) => subirTodas(e.target.files)} />
          </>
        )}
      </div>

      {fotos === undefined ? <p className="vacio">Las fotos de este viaje no se cargaron.</p> : fotos.length ? (
        <ul className="fotos">
          {fotos.map((foto) => (
            <li key={foto.id}>
              <a href={foto.archivo} target="_blank" rel="noreferrer">
                <img src={foto.miniatura ?? foto.archivo} alt={foto.descripcion || foto.region_nombre || 'Foto'}
                     loading="lazy" />
              </a>
              <div className="foto-pie">
                <span className="tenue">
                  {[foto.region_nombre ?? 'Sin GPS', formatearFecha(foto.tomada_en?.slice(0, 10) ?? null)]
                    .filter(Boolean).join(' · ')}
                </span>
                {!SOLO_LECTURA && (
                  <button type="button" className="icono" title="Borrar foto"
                          onClick={async () => await confirmar({
                            titulo: '¿Borrar esta foto?', mensaje: 'Se borra del disco y no se puede recuperar.',
                            aceptar: 'Borrar',
                          }) && borrar.mutate(foto.id, { onError: (e) => onAviso(e.message) })}>×</button>
                )}
              </div>
              {foto.region_en_viaje === false && !SOLO_LECTURA && (
                <button type="button" className="sugerencia" onClick={() => agregarRegion(foto)}>
                  + Sumar {foto.region_nombre} al viaje
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="vacio">Sin fotos todavía.{!SOLO_LECTURA && ' Las que tengan GPS se ubican solas en el mapa.'}</p>
      )}
    </>
  )
}
