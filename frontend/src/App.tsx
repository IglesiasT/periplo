import { lazy, Suspense, useCallback, useMemo, useState } from 'react'
import type * as maplibregl from 'maplibre-gl'
import AvisoFlotante from './components/AvisoFlotante'
import BarreraDeErrores from './components/BarreraDeErrores'
import CartelLogro from './components/CartelLogro'
import { EntidadesPisadas, SelectorEpoca } from './components/Epoca'
import Exportar from './components/Exportar'
import Leyenda from './components/mapa/Leyenda'
import Mapa from './components/mapa/Mapa'
import { paisDeArranque } from './components/mapa/vista'
import Panel from './components/Panel'
import Personajes from './components/Personajes'
import SelectorRepeticion from './components/Repeticion'
import SelectorLente from './components/SelectorLente'
import { hechosEnTramo, tramoDe } from './colecciones'
import {
  useAniosHistoricos, useColecciones, useEpoca, useEstadisticas, useEstados, useFichas, useFotos, useLogros,
  useReintentarFallidas, useRepeticion, useViajes,
} from './hooks/consultas'
import { useCelular } from './hooks/useCelular'
import { useAcercar } from './hooks/useAcercar'
import { useEstadoUrl } from './hooks/useEstadoUrl'
import { useMarcarRegion } from './hooks/useMarcarRegion'
import { useColeccionesVisibles, usePreferenciaPersonajes } from './hooks/usePreferenciaPersonajes'
import { recienCompletos } from './logros'
import { estadosHasta, nuevasEn, paradaVigente, type ParadaRepeticion } from './repeticion'
import { abrirFicha, elegirLogro, hayAlgoElegido, regionesDe, resaltadasDe, type Seleccion, viajeElegido } from './seleccion'
import { useTema } from './tema/contexto'

// La vitrina trae Three.js: se baja recién la primera vez que se abre la pestaña Logros.
const Vitrina = lazy(() => import('./components/Vitrina'))

export default function App() {
  const { tema } = useTema()
  const estados = useEstados()
  const viajes = useViajes()
  const fotos = useFotos()
  const logros = useLogros()
  const anios = useAniosHistoricos()
  const repeticion = useRepeticion()
  const { anio: anioUrl, lente, seleccion, cambiar } = useEstadoUrl()
  // Un año que no tiene snapshot (un enlace viejo, una URL escrita a mano) es el presente.
  const anio = anioUrl !== null && anios.data?.includes(anioUrl) ? anioUrl : null
  const epocaConsulta = useEpoca(anio)
  // Al volver al presente la consulta queda deshabilitada pero conserva el último año como placeholder.
  const epoca = anio === null ? undefined : epocaConsulta.data
  const [marcando, setMarcando] = useState(false)
  // La repetición de mi mapa no va a la URL: es algo que se mira de paso, como una animación.
  const [paradaElegida, setParadaRepeticion] = useState<ParadaRepeticion>(null)
  // Un año y la repetición no se mezclan. Desde los botones ya se apagan entre sí; esto es por Atrás y Adelante.
  if (anio !== null && paradaElegida !== null) setParadaRepeticion(null)
  const paradaRepeticion = repeticion.data && anio === null ? paradaVigente(repeticion.data, paradaElegida) : null
  const enRepeticion = paradaRepeticion !== null
  const [aviso, setAviso] = useState<string | null>(null)
  const [mapa, setMapa] = useState<maplibregl.Map | null>(null)
  // Al abrir la app, solo el mapa: el panel arranca plegado salvo que la URL traiga algo para leer en él.
  const [panelPlegado, setPanelPlegado] = useState(() => !hayAlgoElegido(seleccion))
  // En la pestaña Logros, la vitrina ocupa el lugar del mapa; "Ver en el mapa" lo vuelve a mostrar.
  const [vistaLogros, setVistaLogros] = useState<'vitrina' | 'mapa'>('vitrina')
  // El logro que se acaba de completar (al marcar, al cerrar un viaje): un cartel breve lo celebra. Al abrir la app
  // no hay respuesta anterior, así que no se celebra lo que ya estaba completo.
  const [logrosPrevios, setLogrosPrevios] = useState(logros.data)
  const [celebrado, setCelebrado] = useState<string | null>(null)
  if (logros.data !== logrosPrevios) {
    const [nuevo] = recienCompletos(logrosPrevios, logros.data)
    setLogrosPrevios(logros.data)
    if (nuevo) setCelebrado(nuevo.id)
  }
  const logroCelebrado = logros.data?.find((l) => l.id === celebrado)
  const cerrarCartel = useCallback(() => setCelebrado(null), [])

  const viaje = viajeElegido(seleccion, viajes.data)
  const alClickearRegion = useMarcarRegion(viaje, marcando, setAviso)
  const respuestaFichas = useFichas().data
  const fichas = useMemo(() => new Set(respuestaFichas?.map((f) => f.codigo)), [respuestaFichas])
  const resaltadasSeleccion = useMemo(
    () => resaltadasDe(seleccion, viajes.data, logros.data),
    [seleccion, viajes.data, logros.data],
  )
  // Durante la repetición el mapa muestra lo pintado hasta ese viaje, con lo nuevo resaltado.
  const estadosRepeticion = useMemo(
    () => (enRepeticion ? estadosHasta(repeticion.data!, paradaRepeticion!) : undefined),
    [enRepeticion, repeticion.data, paradaRepeticion],
  )
  const resaltadas = useMemo(
    () => (enRepeticion ? nuevasEn(repeticion.data!, paradaRepeticion!) : resaltadasSeleccion),
    [enRepeticion, repeticion.data, paradaRepeticion, resaltadasSeleccion],
  )

  const colecciones = useColecciones()
  const visibles = useColeccionesVisibles()
  const { enMapa } = usePreferenciaPersonajes()
  const tramo = useMemo(() => (epoca && anios.data ? tramoDe(epoca.anio, anios.data) : null), [epoca, anios.data])
  // Mirando un año, los de su tramo.
  const hechos = useMemo(() => {
    const todos = visibles.flatMap((c) => c.hechos)
    return tramo ? hechosEnTramo(todos, tramo) : todos
  }, [visibles, tramo])

  const celular = useCelular()
  const estadisticas = useEstadisticas().data
  // En la compu el mundo entra entero. En el celular no, y arrancar en el centro es arrancar en medio del Atlántico.
  const arranque = celular ? estadisticas && paisDeArranque(estadisticas.paises) : null
  const { encuadre, irA } = useAcercar(seleccion, viajes.data, logros.data, arranque)

  /** `acercar: false` para lo que se elige haciendo click en el mapa (ya se está mirando ahí) o no lleva a ningún lado. */
  const seleccionar = (nueva: Seleccion, { acercar = true } = {}) => {
    cambiar({ seleccion: nueva }, 'agregar')
    if (acercar) irA(regionesDe(nueva, viajes.data, logros.data))
  }

  // Cambiar de selección, también con Atrás, termina el modo de marcar: no se marca en otro viaje sin querer.
  // Sin viaje elegido, el modo marca las regiones sueltas (ver useMarcarRegion).
  const [seleccionPrevia, setSeleccionPrevia] = useState(seleccion)
  if (seleccion !== seleccionPrevia) {
    // Volver a la pestaña Logros desde otra abre la vitrina, aunque la última vez se haya ido al mapa.
    if (seleccion.pestania === 'logros' && seleccionPrevia.pestania !== 'logros') setVistaLogros('vitrina')
    // Lo elegido se lee en el panel (una región en el mapa abre su ficha): si estaba plegado, se abre.
    if (hayAlgoElegido(seleccion)) setPanelPlegado(false)
    setSeleccionPrevia(seleccion)
    setMarcando(false)
    setAviso(null)
  }

  const cambiarMarcando = (nuevo: boolean) => {
    setMarcando(nuevo)
    setAviso(null)
  }

  // Sin estos datos el mapa queda mudo, sin explicar por qué: se avisa encima de él.
  const consultaFallida = [estados, fotos, logros, anios, epocaConsulta, repeticion, colecciones].find((consulta) => consulta.error)
  const reintentarFallidas = useReintentarFallidas()
  const enLogros = seleccion.pestania === 'logros'
  // En el celular no hay vitrina: es pesada y no entra. Los logros se ven en la lista y en el mapa.
  const conVitrina = !celular && enLogros && vistaLogros === 'vitrina' && logros.data !== undefined

  // En un año histórico, el panel de la época ocupa el lugar de la leyenda.
  const leyenda = !epoca && <Leyenda tema={tema} personajes={enMapa && !enRepeticion && hechos.length > 0} />

  return (
    <div className={panelPlegado ? 'app panel-plegado' : 'app'}>
      <AvisoFlotante />
      <Panel
        viajes={viajes.data}
        fotos={fotos.data}
        logros={logros.data}
        errorLogros={logros.error}
        cargando={viajes.isPending}
        error={viajes.error}
        seleccion={seleccion}
        onSeleccionar={seleccionar}
        marcando={marcando}
        onCambiarMarcando={cambiarMarcando}
        aviso={aviso}
        onAviso={setAviso}
        celular={celular}
        plegado={panelPlegado}
        onPlegar={setPanelPlegado}
      />
      {/* Con un año en la URL, recargar volvería al mismo: la salida lo saca. */}
      <BarreraDeErrores
        zona="el mapa"
        salida={anio === null ? undefined : { texto: 'Volver a hoy', alSalir: () => cambiar({ anio: null }, 'reemplazar') }}
      >
      <Mapa
        tema={tema}
        panelPlegado={panelPlegado}
        celular={celular}
        lente={lente}
        estados={estadosRepeticion ?? estados.data}
        resaltadas={resaltadas}
        respira={Boolean(viaje) && !enRepeticion}
        encuadre={encuadre}
        alClickearRegion={marcando ? alClickearRegion : undefined}
        // En la compu, la región clickeada ya se está mirando; en el celular la hoja le sube encima.
        alElegirRegion={(codigo) => seleccionar(abrirFicha(seleccion, codigo), { acercar: celular })}
        fichas={fichas}
        fotos={fotos.data}
        // En la repetición no van: el mapa es el de antes, y los rombos dicen dónde estuve hasta hoy.
        personajes={enMapa && !enRepeticion ? hechos : undefined}
        epoca={epoca}
        alCargar={setMapa}
      >
        {conVitrina ? (
          <BarreraDeErrores zona="la vitrina" salida={{ texto: 'Ver en el mapa', alSalir: () => setVistaLogros('mapa') }}>
          <Suspense fallback={<section className="vitrina" style={{ background: tema.vitrina.fondo }} aria-busy="true" />}>
            <Vitrina
              logros={logros.data!}
              elegido={seleccion.logro}
              onElegir={(id) => seleccionar(elegirLogro(seleccion, id), { acercar: false })}
              onVerMapa={() => {
                setVistaLogros('mapa')
                irA(regionesDe(seleccion, viajes.data, logros.data))
              }}
            />
          </Suspense>
          </BarreraDeErrores>
        ) : (
        <BarreraDeErrores zona="los mandos del mapa">
        {/* La barra del pie: la leyenda y los mandos del mapa. Lo que se despliega sube desde ahí como tarjeta. */}
        <div className="controles-mapa">
          {enLogros && !celular && (
            <button type="button" className="chip" onClick={() => setVistaLogros('vitrina')}>Volver a la vitrina</button>
          )}
          {consultaFallida?.error && (
            <div className="aviso-datos" role="alert">
              <span>No se pudieron cargar los datos del mapa: {consultaFallida.error.message}</span>
              <button onClick={reintentarFallidas}>Reintentar</button>
            </div>
          )}
          {/* Sin años cruzados (no se corrió cruzar_historia) no hay nada que elegir. */}
          {anios.data && anios.data.length > 0 && (
            <SelectorEpoca
              anios={anios.data} anio={anio} cargando={epocaConsulta.isPlaceholderData}
              onCambiar={(nuevo) => {
                // Un año y la repetición no se mezclan: el mapa muestra uno o la otra.
                setParadaRepeticion(null)
                cambiar({ anio: nuevo }, 'reemplazar')
              }}
            />
          )}
          {repeticion.data && repeticion.data.pasos.length + Object.keys(repeticion.data.inicio.regiones).length > 0 && (
            <SelectorRepeticion
              repeticion={repeticion.data} parada={paradaRepeticion}
              onCambiar={(nueva) => {
                if (nueva !== null && anio !== null) cambiar({ anio: null }, 'reemplazar')
                setParadaRepeticion(nueva)
              }}
            />
          )}
          {colecciones.data && colecciones.data.length > 0 && (
            <Personajes
              colecciones={colecciones.data}
              onElegirRegion={(codigo) => seleccionar(abrirFicha(seleccion, codigo))}
            />
          )}
          <SelectorLente
            lente={lente} onCambiar={(nueva) => cambiar({ lente: nueva }, 'reemplazar')} leyenda={celular && leyenda}
          />
          {!celular && (
            <Exportar
              tema={tema} lente={lente} estados={estados.data} resaltadas={resaltadas} epoca={epoca} fotos={fotos.data}
              viaje={viaje} mapa={mapa}
            />
          )}
          {!celular && leyenda}
        </div>
        {epoca && <EntidadesPisadas epoca={epoca} tramo={tramo} hechos={hechos} plegado={celular} />}
        </BarreraDeErrores>
        )}
        {logroCelebrado && (
          <CartelLogro
            logro={logroCelebrado} onCerrar={cerrarCartel}
            onVer={() => {
              cerrarCartel()
              setVistaLogros('vitrina')
              seleccionar(elegirLogro(seleccion, logroCelebrado.id), { acercar: false })
            }}
          />
        )}
      </Mapa>
      </BarreraDeErrores>
    </div>
  )
}
