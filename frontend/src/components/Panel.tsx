import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import type { Posicion } from '../hoja'
import { useArrastrarHoja } from '../hooks/useArrastrarHoja'
import { SOLO_LECTURA } from '../lectura'
import { useEstadisticas } from '../hooks/consultas'
import { useContador } from '../hooks/useContador'
import {
  abrirFicha, cerrarFicha, elegirLogro, elegirViaje, irAPestania, type Pestania, pestaniaPorTecla, PESTANIAS, type Seleccion,
  viajeElegido,
} from '../seleccion'
import { useTema } from '../tema/contexto'
import type { Foto, Logro, Viaje } from '../types'
import BarreraDeErrores from './BarreraDeErrores'
import ErrorDeCarga from './ErrorDeCarga'
import { AvisoDeCopia, CopiaLista } from './EstadoDeLaCopia'
import Estadisticas from './Estadisticas'
import FichasLista from './FichasLista'
import { LogrosLista } from './Logros'
import RegionFicha from './RegionFicha'
import SelectorTema from './SelectorTema'
import ViajeDetalle from './ViajeDetalle'
import ViajeForm from './ViajeForm'
import ViajesLista from './ViajesLista'

const NOMBRES: Record<Pestania, string> = { viajes: 'Viajes', logros: 'Logros', fichas: 'Fichas', numeros: 'Números' }

interface Props {
  viajes: Viaje[] | undefined
  fotos: Foto[] | undefined
  logros: Logro[] | undefined
  errorLogros: Error | null
  cargando: boolean
  error: Error | null
  seleccion: Seleccion
  /** `acercar: false` si no hay que mover el mapa: cambiar de pestaña o volver no llevan a ningún lado. */
  onSeleccionar: (seleccion: Seleccion, opciones?: { acercar: boolean }) => void
  /** Qué hacen los clicks en el mapa: marcar la región (en el viaje elegido, o suelta), o abrir su ficha. */
  marcando: boolean
  onCambiarMarcando: (marcando: boolean) => void
  /** Resultado o error de la última acción sobre el mapa. */
  aviso: string | null
  onAviso: (aviso: string | null) => void
  /** Plegado a una franja angosta, para que el mapa ocupe casi toda la pantalla. Se recuerda en el navegador. */
  plegado: boolean
  onPlegar: (plegado: boolean) => void
  /** En el celular es una hoja que sube desde abajo (ver hoja.ts): `plegado` es la hoja cerrada. */
  celular: boolean
}

export default function Panel({
  viajes, fotos, logros, errorLogros, cargando, error, seleccion, onSeleccionar, marcando, onCambiarMarcando, aviso, onAviso, plegado, onPlegar, celular,
}: Props) {
  const { tema } = useTema()
  const { pestania, viaje: idViaje, logro, region } = seleccion
  const viaje = viajeElegido(seleccion, viajes)
  const estadisticas = useEstadisticas().data
  // Al marcar un país nuevo, la cifra del encabezado sube contando.
  const paises = useContador(estadisticas?.paises_visitados ?? 0)

  // Otra pestaña, otro viaje u otra ficha arrancan de arriba. Desplegar un logro no: se lo está mirando.
  const contenido = useRef<HTMLDivElement>(null)
  useEffect(() => {
    contenido.current?.scrollTo(0, 0)
  }, [pestania, idViaje, region])

  // La hoja abre siempre a media altura, con el mapa a la vista.
  const [entera, setEntera] = useState(false)
  if (plegado && entera) setEntera(false)
  const hoja = useRef<HTMLElement>(null)
  const ponerHoja = (posicion: Posicion) => {
    onPlegar(posicion === 'cerrada')
    setEntera(posicion === 'entera')
  }
  const arrastre = useArrastrarHoja(hoja, ponerHoja)
  const inicioDelToque = useRef<number | null>(null)

  const cambiarPestania = (nueva: Pestania) => {
    if (nueva !== pestania || region) onSeleccionar(irAPestania(seleccion, nueva), { acercar: false })
  }
  const alApretarTecla = (evento: KeyboardEvent<HTMLElement>) => {
    const nueva = pestaniaPorTecla(pestania, evento.key)
    if (!nueva) return
    evento.preventDefault()
    cambiarPestania(nueva)
    evento.currentTarget.querySelector<HTMLElement>(`#pestania-${nueva}`)?.focus()
  }
  const salirDelViaje = () => onSeleccionar(elegirViaje(seleccion, null), { acercar: false })
  // De vuelta a lo que había debajo de la ficha: el viaje elegido, si se la abrió desde ahí.
  const debajoDeLaFicha = pestania === 'viajes' && viaje ? viaje.nombre : NOMBRES[pestania]

  // Plegado queda una cartela chica, "Periplo · 4 países": así arranca la app. Un click la vuelve a abrir.
  if (plegado) {
    return (
      <aside className="panel plegado">
        <button
          type="button" className="desplegar-panel" onClick={() => onPlegar(false)} title="Mostrar el panel"
          // En el celular también se la puede subir con el dedo.
          onPointerDown={(e) => { inicioDelToque.current = e.clientY }}
          onPointerUp={(e) => { if (celular && inicioDelToque.current! - e.clientY > 20) onPlegar(false) }}
        >
          <span className="desplegar-nombre">Periplo</span>
          {estadisticas && (
            <>
              <span className="desplegar-separador" aria-hidden="true">·</span>
              <span className="cifra-valor" aria-hidden="true">{paises}</span>
              <span className="desplegar-paises">
                <span className="solo-lectores">{estadisticas.paises_visitados} </span>
                {estadisticas.paises_visitados === 1 ? 'país' : 'países'}
              </span>
            </>
          )}
          <span className="desplegar-flecha" aria-hidden="true">›</span>
        </button>
      </aside>
    )
  }

  const pie = (
    <>
      {SOLO_LECTURA && <CopiaLista />}
      <SelectorTema />
    </>
  )

  return (
    <aside className={entera ? 'panel entera' : 'panel'} ref={hoja}>
      {celular ? (
        <div className="hoja-asa" {...arrastre}>
          <button
            type="button" className="hoja-manija" aria-expanded={entera} aria-label={entera ? 'Achicar el panel' : 'Agrandar el panel'}
            onClick={() => setEntera(!entera)}
          />
          <button type="button" className="hoja-cerrar" aria-label="Cerrar el panel" onClick={() => onPlegar(true)}>×</button>
        </div>
      ) : (
        <button
          type="button" className="plegar-panel" onClick={() => onPlegar(true)}
          aria-label="Plegar el panel" title="Plegar el panel: más lugar para el mapa"
        >
          <span aria-hidden="true">‹</span>
        </button>
      )}
      <div className="panel-contenido" ref={contenido}>
        <header className="encabezado">
          <div>
            <h1>Periplo</h1>
            <p className="lema">{tema.voz.lema}</p>
          </div>
          {/* Los países, en una línea tranquila. En Números no va: ahí está la cifra grande, la única de la pantalla. */}
          {estadisticas && pestania !== 'numeros' && (
            <p className="cifra-encabezado">
              <span className="cifra-encabezado-valor">{paises}</span> de {estadisticas.paises_total} países
            </p>
          )}
        </header>

        {/* Con Tab se entra a la pestaña activa y con las flechas se pasa a las otras: un solo paso de Tab para las cuatro. */}
        <nav className="pestanias" role="tablist" aria-label="Secciones del panel" onKeyDown={alApretarTecla}>
          {PESTANIAS.map((p) => (
            <button
              key={p} id={`pestania-${p}`} role="tab" aria-selected={p === pestania} aria-controls="pestania-contenido"
              tabIndex={p === pestania ? 0 : -1} className={p === pestania ? 'activa' : ''}
              onClick={() => cambiarPestania(p)}
            >
              {NOMBRES[p]}
            </button>
          ))}
        </nav>

        {SOLO_LECTURA && <AvisoDeCopia />}

        {/* La key hace que otra pestaña, otro viaje u otra ficha entren con un fundido (ver .aparecer). Desplegar un
            logro no: se lo está mirando. */}
        <div
          key={`${pestania}|${idViaje ?? ''}|${region ?? ''}`} className="aparecer"
          id="pestania-contenido" role="tabpanel" aria-labelledby={`pestania-${pestania}`}
        >
          {/* Adentro del div con key: cambiar de pestaña o de viaje también sale de lo que se rompió. */}
          <BarreraDeErrores zona="esta sección">
          {region ? (
            <>
              <button className="volver" onClick={() => onSeleccionar(cerrarFicha(seleccion), { acercar: false })}>
                ← Volver a {debajoDeLaFicha}
              </button>
              <RegionFicha codigo={region} onElegirViaje={(id) => onSeleccionar(elegirViaje(seleccion, id))} />
            </>
          ) : pestania === 'viajes' ? (
            idViaje === 'nuevo' ? (
              <>
                <button className="volver" onClick={salirDelViaje}>← Viajes</button>
                <h2>Nuevo viaje</h2>
                <ViajeForm onGuardado={(nuevo) => onSeleccionar(elegirViaje(seleccion, nuevo.id))} />
              </>
            ) : viaje ? (
              <ViajeDetalle
                viaje={viaje} fotos={fotos} onVolver={salirDelViaje}
                marcando={marcando} onCambiarMarcando={onCambiarMarcando} aviso={aviso} onAviso={onAviso}
              />
            ) : (
              <ViajesLista
                viajes={viajes} cargando={cargando} error={error}
                onElegir={(id) => onSeleccionar(elegirViaje(seleccion, id))}
                onNuevo={() => onSeleccionar(elegirViaje(seleccion, 'nuevo'))}
                onElegirRegion={(codigo) => onSeleccionar(abrirFicha(seleccion, codigo))}
                marcando={marcando} onCambiarMarcando={onCambiarMarcando} aviso={aviso}
              />
            )
          ) : pestania === 'logros' ? (
            <>
              {logros && (
                <p className="cursiva">
                  {logros.filter((l) => l.completo).length} de {logros.length} {tema.voz.completos}.
                  {' '}Elegí uno para verlo {celular ? 'en el mapa' : 'de cerca'}.
                </p>
              )}
              {logros ? (
                <LogrosLista
                  logros={logros} elegido={logro}
                  onElegir={(id) => onSeleccionar(elegirLogro(seleccion, id), { acercar: id !== null })}
                />
              ) : errorLogros ? <ErrorDeCarga que="los logros" error={errorLogros} /> : <p className="vacio">Cargando…</p>}
            </>
          ) : pestania === 'fichas' ? (
            <FichasLista onElegir={(codigo) => onSeleccionar(abrirFicha(seleccion, codigo))} />
          ) : (
            <Estadisticas />
          )}
          </BarreraDeErrores>
        </div>
        {/* En la hoja el alto no sobra: el tema va al final de lo que se lee y no siempre a la vista. */}
        {celular && pie}
      </div>
      {!celular && pie}
    </aside>
  )
}
