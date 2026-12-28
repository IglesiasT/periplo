import { type ReactNode, useEffect, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import type { GeoJSONSource } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import type { Resaltadas } from '../../resaltado'
import type { Tema } from '../../tema'
import type { Epoca, EstadosRegiones, Foto, Hecho } from '../../types'
import { aplicarCapas, aplicarEpoca, aplicarFeatureState } from './aplicar'
import { crearEstilo, type Lente, SOURCES } from './estilo'
import { fotosComoGeoJSON } from './fotos'
import { conectarInteracciones, type EstadoInteracciones } from './interacciones'
import { agregarRombos, personajesComoGeoJSON } from './personajes'
import { entintar, regionesNuevas, sinMovimiento } from './tinta'
import { respirar } from './respiracion'
import RosaDeLosVientos from './RosaDeLosVientos'
import {
  type Encuadre, guardarArranque, guardarVistaEnHash, margenDelPanel, margenEncuadre, vistaInicial,
  ZOOM_MAXIMO_ARRANQUE, ZOOM_MAXIMO_ENCUADRE,
} from './vista'

export type { Lente } from './estilo'
export type { Encuadre } from './vista'

declare global {
  interface Window {
    __mapaPeriplo?: maplibregl.Map
  }
}

// MapLibre procesa los datos en un Web Worker que carga desde un archivo aparte.
// Con `?url` Vite copia ese archivo tal cual y nos da su URL.
maplibregl.setWorkerUrl(workerUrl)

// Cuánto puede tardar en volver lo guardado para que la onda siga saliendo del click (ms).
const ESPERA_ONDA = 4000

// El mapa sobre el que pueden trabajar los efectos: el actual, y solo después de que terminó de cargar.
function mapaListo(listo: boolean, actual: maplibregl.Map | null, cargado: maplibregl.Map | null) {
  return listo && actual && actual === cargado ? actual : null
}

interface Props {
  /** El estilo se arma con este tema al crear el mapa; otro tema crea otro mapa, en la misma posición. */
  tema: Tema
  /** Qué nivel se ve: el que corresponde al zoom (automática) o uno fijo. Cambiarla no recrea el mapa. */
  lente: Lente
  /** Estado de cada región visitada o deseada (de /api/estados/). */
  estados: EstadosRegiones | undefined
  /** Regiones a destacar con un contorno (las del viaje, el logro o la ficha elegidos) y cómo (ver resaltado.ts). */
  resaltadas: Resaltadas
  /** Adónde acercar el mapa. Cada valor nuevo lo mueve una vez, aunque los límites sean los mismos. */
  encuadre?: Encuadre
  /** Si está, el mapa está en modo de marcar: cada click en una región la manda acá. */
  alClickearRegion?: (codigo: string) => void
  fotos: Foto[] | undefined
  /** Los hechos de los personajes que van como puntos. Tiene que ser estable: cada lista nueva cierra su popup. */
  personajes?: Hecho[]
  /** Click en una región fuera del modo de marcar (y que no cae en una foto): abre su ficha. */
  alElegirRegion?: (codigo: string) => void
  /** Códigos de las regiones con ficha escrita: el popup lo avisa. */
  fichas?: ReadonlySet<string>
  /** Si está, el mapa se pinta como era ese año: cada región con el color de su entidad. */
  epoca?: Epoca
  /** Lo que va encima del mapa: la barra del pie, el panel de la época, exportar. */
  children?: ReactNode
  /** El panel plegado a una cartela chica: no tapa el mapa. */
  panelPlegado?: boolean
  /** Pantalla de celular: el panel tapa desde abajo, el mapa no gira y no hay rosa. */
  celular?: boolean
  /** Con un viaje elegido, su resaltado respira (ver respiracion.ts). */
  respira?: boolean
  /** Avisa qué mapa está cargado (null mientras carga): el de exportar lee de ahí lo que se está viendo. */
  alCargar?: (map: maplibregl.Map | null) => void
}

export default function Mapa({
  tema, panelPlegado = false, celular = false, lente, estados, resaltadas, encuadre, alClickearRegion, alElegirRegion, fichas, fotos, personajes, epoca, children, alCargar, respira = false,
}: Props) {
  const contenedor = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  // Lo último que llegó por props, para los handlers de MapLibre (ver interacciones.ts).
  // El último click en modo de marcar: si esa región se pinta enseguida, la tinta sale de ahí (ver la onda, abajo).
  const ultimoClick = useRef<{ codigo: string; donde: maplibregl.LngLat; cuando: number } | null>(null)
  const marcarDesde = alClickearRegion && ((codigo: string, donde: maplibregl.LngLat) => {
    ultimoClick.current = { codigo, donde, cuando: performance.now() }
    alClickearRegion(codigo)
  })
  const interacciones = useRef<EstadoInteracciones>({ lente, epoca, fichas, personajes, alClickearRegion: marcarDesde, alElegirRegion })
  useEffect(() => {
    interacciones.current = { lente, epoca, fichas, personajes, alClickearRegion: marcarDesde, alElegirRegion }
  })
  // Las ondas que se están abriendo, en píxeles del mapa. Cada una se borra sola al terminar su animación.
  const [ondas, setOndas] = useState<{ id: number; x: number; y: number }[]>([])
  const cerrarPopup = useRef<() => void>(null)
  // Para el efecto que crea el mapa: que cambie el ancho no tiene que crear otro.
  const celularAlCrear = useRef(celular)
  useEffect(() => { celularAlCrear.current = celular }, [celular])
  // `listo` es estado (no ref) para que los efectos de abajo se vuelvan a correr cuando el mapa termina de cargar.
  const [listo, setListo] = useState(false)
  // Faltó un GeoJSON: MapLibre termina de cargar igual, con esa capa vacía, y no se entendería por qué.
  const [sinFronteras, setSinFronteras] = useState(false)
  // La placa de video se cortó (la máquina se durmió, el driver se reinició): MapLibre se rearma solo si vuelve.
  const [sinPlaca, setSinPlaca] = useState(false)
  // El mismo mapa que `cargado`, como estado: la rosa de los vientos lo necesita para escuchar el giro.
  const [mapaCargado, setMapaCargado] = useState<maplibregl.Map | null>(null)
  // El mapa que terminó de cargar. Si el tema cambia, el efecto que crea el mapa arma otro en el mismo
  // ciclo en que corren los demás efectos: hasta su "load", ninguno tiene que tocarlo.
  const cargado = useRef<maplibregl.Map | null>(null)
  // Lo que ya está aplicado en el mapa actual, para calcular la diferencia en cada cambio.
  const estadosAplicados = useRef<EstadosRegiones>({})
  const resaltadasAplicadas = useRef<Resaltadas>(new Map())
  useEffect(() => alCargar?.(mapaCargado), [alCargar, mapaCargado])
  // Sobrevive al cambio de tema: el mapa nuevo no tiene que volver a acercarse a lo último que se eligió.
  const encuadreAplicado = useRef<Encuadre | undefined>(undefined)

  useEffect(() => {
    // Mapa nuevo (StrictMode monta dos veces en desarrollo): todavía no tiene nada pintado.
    estadosAplicados.current = {}
    resaltadasAplicadas.current = new Map()
    const map = new maplibregl.Map({
      container: contenedor.current!,
      style: crearEstilo(tema, window.location.href, interacciones.current.lente, Boolean(interacciones.current.epoca)),
      ...vistaInicial(celularAlCrear.current),
      renderWorldCopies: false,
    })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }))
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 120 }), 'bottom-right')
    map.on('moveend', () => guardarVistaEnHash(map))
    // Atrás y Adelante también vuelven a la posición que tenía esa entrada del historial.
    const alNavegar = () => map.jumpTo(vistaInicial(celularAlCrear.current))
    window.addEventListener('popstate', alNavegar)
    map.on('error', (evento) => {
      console.error('MapLibre:', evento.error)
      if ((SOURCES as readonly string[]).includes((evento as { sourceId?: string }).sourceId ?? '')) setSinFronteras(true)
    })
    // Borrar un mapa también corta su placa: ese no se avisa.
    map.on('webglcontextlost', () => { if (mapRef.current === map) setSinPlaca(true) })
    map.on('webglcontextrestored', () => setSinPlaca(false))
    // Para el recorrido automático (e2e/recorrido.mjs): en el build de producción no existe.
    if (import.meta.env.DEV) window.__mapaPeriplo = map
    map.on('load', () => {
      agregarRombos(map, tema)
      cargado.current = map
      setMapaCargado(map)
      setListo(true)
    })
    cerrarPopup.current = conectarInteracciones(map, () => interacciones.current)

    return () => {
      window.removeEventListener('popstate', alNavegar)
      mapRef.current = null
      map.remove()
      cargado.current = null
      setMapaCargado(null)
      setListo(false)
      setSinFronteras(false)
      setSinPlaca(false)
    }
    // El estilo se arma con el tema: si cambia, se crea otro mapa.
  }, [tema])

  // Lo que tapa el panel: el centro y los encuadres quedan en la parte que se ve. Corre después de
  // crear el mapa (también al cambiar de tema) y cada vez que el panel se pliega o se despliega.
  useEffect(() => {
    const map = mapRef.current
    map?.setPadding(margenDelPanel({ celular, plegado: panelPlegado, alto: map.getContainer().clientHeight }))
  }, [tema, panelPlegado, celular])

  // Con los dedos es fácil girarlo sin querer, y en el celular no hay rosa para volver al norte.
  useEffect(() => {
    const map = mapaListo(listo, mapRef.current, cargado.current)
    if (!map || !celular) return
    map.touchZoomRotate.disableRotation()
    map.touchPitch.disable()
    map.resetNorthPitch({ duration: 0 })
    // Los créditos arrancan plegados en su ⓘ: desplegados ocupan dos renglones.
    const creditos = map.getContainer().querySelector('.maplibregl-ctrl-attrib')
    creditos?.classList.remove('maplibregl-compact-show')
    creditos?.removeAttribute('open')
    return () => {
      map.touchZoomRotate.enableRotation()
      map.touchPitch.enable()
    }
  }, [celular, listo])

  // React es declarativo ("el mapa tiene estos estados") y MapLibre imperativo ("pintá esta región"):
  // cada vez que cambian las props se aplica solo la diferencia con lo que ya está pintado.
  useEffect(() => {
    const map = mapaListo(listo, mapRef.current, cargado.current)
    if (!map || !estados) return
    for (const codigo of Object.keys(estadosAplicados.current)) {
      if (!(codigo in estados)) aplicarFeatureState(map, codigo, { estado: null })
    }
    // Lo que se pinta después de la primera carga (marcar, cerrar un viaje, la repetición) entra como tinta.
    const antes = estadosAplicados.current
    const nuevas = Object.keys(antes).length > 0 && !sinMovimiento() ? regionesNuevas(antes, estados) : []
    for (const [codigo, estado] of Object.entries(estados)) {
      if (antes[codigo] !== estado) aplicarFeatureState(map, codigo, { estado })
    }
    estadosAplicados.current = estados
    // Si lo que se acaba de pintar es lo que se clickeó hace un momento, la tinta se esparce desde el click.
    const click = ultimoClick.current
    if (click && nuevas.includes(click.codigo) && performance.now() - click.cuando < ESPERA_ONDA) {
      const { x, y } = map.project(click.donde)
      setOndas((actuales) => [...actuales, { id: click.cuando, x, y }])
      ultimoClick.current = null
    }
    return entintar(map, nuevas)
  }, [estados, listo])

  useEffect(() => {
    const map = mapaListo(listo, mapRef.current, cargado.current)
    if (!map) return
    for (const codigo of resaltadasAplicadas.current.keys()) {
      if (!resaltadas.has(codigo)) aplicarFeatureState(map, codigo, { resaltada: null })
    }
    for (const [codigo, resaltado] of resaltadas) {
      if (resaltadasAplicadas.current.get(codigo) !== resaltado) aplicarFeatureState(map, codigo, { resaltada: resaltado })
    }
    resaltadasAplicadas.current = resaltadas
  }, [resaltadas, listo])

  useEffect(() => {
    const map = mapaListo(listo, mapRef.current, cargado.current)
    if (!map || !respira) return
    return respirar(map)
  }, [respira, listo])

  useEffect(() => {
    const map = mapaListo(listo, mapRef.current, cargado.current)
    if (!map || !encuadre || encuadre === encuadreAplicado.current) return
    encuadreAplicado.current = encuadre
    const [oeste, sur, este, norte] = encuadre.limites
    map.fitBounds([[oeste, sur], [este, norte]], {
      padding: margenEncuadre(map, celular),
      maxZoom: encuadre.arranque ? ZOOM_MAXIMO_ARRANQUE : ZOOM_MAXIMO_ENCUADRE,
      duration: encuadre.arranque ? 0 : 1200,
    })
    if (encuadre.arranque) guardarArranque(map)
  }, [encuadre, listo, celular])

  // Cambiar de lente, o entrar a un año o salir de él, reescribe las capas del mapa que ya está cargado, sin
  // volver a bajar los GeoJSON.
  const enEpoca = Boolean(epoca)
  useEffect(() => {
    const map = mapaListo(listo, mapRef.current, cargado.current)
    if (!map) return
    aplicarCapas(map, crearEstilo(tema, window.location.href, lente, enEpoca).layers)
  }, [enEpoca, lente, listo, tema])

  // Después de las capas, que devuelven los rellenos y los rótulos a los del presente.
  useEffect(() => {
    const map = mapaListo(listo, mapRef.current, cargado.current)
    if (!map) return
    // El popup solo se actualiza al mover el mouse: con otro año (el botón de reproducir) mentiría.
    cerrarPopup.current?.()
    aplicarEpoca(map, epoca, tema)
  }, [epoca, lente, listo, tema])

  // Marcando, dos clicks seguidos son dos pasos del ciclo: no un pedido de acercarse.
  const marcando = Boolean(alClickearRegion)
  useEffect(() => {
    const map = mapaListo(listo, mapRef.current, cargado.current)
    if (!map) return
    if (marcando) map.doubleClickZoom.disable()
    else map.doubleClickZoom.enable()
  }, [marcando, listo])

  useEffect(() => {
    const map = mapaListo(listo, mapRef.current, cargado.current)
    if (!map) return
    map.getSource<GeoJSONSource>('fotos')?.setData(fotosComoGeoJSON(fotos ?? []))
  }, [fotos, listo])

  useEffect(() => {
    const map = mapaListo(listo, mapRef.current, cargado.current)
    if (!map) return
    cerrarPopup.current?.()
    map.getSource<GeoJSONSource>('personajes')?.setData(personajesComoGeoJSON(personajes ?? []))
  }, [personajes, listo])

  return (
    <div className="mapa">
      <div ref={contenedor} style={{ width: '100%', height: '100%' }} />
      {/* Los GeoJSON pesan varios MB: mientras bajan, el mapa no queda vacío y mudo. Al cambiar de tema tapa el mapa
          viejo de golpe y, cuando el nuevo está listo, se desvanece en lugar de cortarse. */}
      <div className={listo ? 'cargando listo' : 'cargando'} aria-hidden={listo}>{tema.voz.cargando}</div>
      {(sinFronteras || sinPlaca) && (
        <div className="fallo fallo-aviso" role="alert">
          <span>
            {sinPlaca ? 'El mapa se quedó sin la placa de video. Si no vuelve solo, recargá la página.'
              : 'No se pudieron cargar las fronteras: el mapa está incompleto.'}
          </span>
          <button type="button" onClick={() => window.location.reload()}>Recargar</button>
        </div>
      )}
      {ondas.map(({ id, x, y }) => (
        <span
          key={id} className="onda" style={{ left: x, top: y }} aria-hidden="true"
          onAnimationEnd={() => setOndas((actuales) => actuales.filter((onda) => onda.id !== id))}
        />
      ))}
      {tema.rasgos.rosa && !celular && <RosaDeLosVientos tema={tema} mapa={mapaCargado} />}
      {children}
    </div>
  )
}
