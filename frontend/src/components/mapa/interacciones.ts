import * as maplibregl from 'maplibre-gl'
import type { GeoJSONSource } from 'maplibre-gl'
import type { Point } from 'geojson'
import { paisConBandera, urlBandera } from '../../banderas'
import { ETIQUETAS_ESTADO } from '../../etiquetas'
import { creditoBandera, nombreEntidad } from '../../historia'
import { provinciaDe } from '../../colecciones'
import type { Epoca, EstadoRegion, Hecho } from '../../types'
import { CAPA_PERSONAJES, CAPAS_FOTOS, capasConsultables, type Lente, provinciasComoPaises } from './estilo'
import { lugarDe } from './personajes'
import { htmlPopupEntidad, htmlPopupFoto, htmlPopupPersonajes, htmlPopupRegion } from './popup'

/** Lo que los handlers del mapa necesitan saber de React en el momento de cada evento. */
export interface EstadoInteracciones {
  lente: Lente
  epoca?: Epoca
  /** Códigos de las regiones con ficha escrita. */
  fichas?: ReadonlySet<string>
  /** Los hechos que están en el mapa: los puntos traen solo de qué lugar son. */
  personajes?: Hecho[]
  /** Si está, el mapa está en modo de marcar: cada click en una región la manda acá, con el punto del click. */
  alClickearRegion?: (codigo: string, donde: maplibregl.LngLat) => void
  /** Click en una región fuera del modo de marcar (y que no cae en una foto). */
  alElegirRegion?: (codigo: string) => void
}

/**
 * Popup al pasar el mouse y clicks. Los handlers de MapLibre se registran una sola vez al crear el mapa: si
 * recibieran las props directamente verían siempre las de ese momento, así que las piden en cada evento.
 * No hace falta desconectarlos: mueren con el mapa. Devuelve cómo cerrar los popups.
 */
export function conectarInteracciones(map: maplibregl.Map, estado: () => EstadoInteracciones) {
  // queryRenderedFeatures devuelve primero la capa de más arriba: el departamento si lo hay.
  const regionEn = (punto: maplibregl.PointLike) =>
    map.queryRenderedFeatures(punto, { layers: capasConsultables(map.getZoom(), estado().lente, Boolean(estado().epoca)) })[0]
  // En un año, de lejos, el mapa pinta provincias pero se lee como países (las entidades): el click va al país.
  const comoPais = () => provinciasComoPaises(map.getZoom(), estado().lente, Boolean(estado().epoca))
  const codigoEn = (punto: maplibregl.PointLike) => {
    const feature = regionEn(punto)
    if (!feature) return undefined
    return String(comoPais() ? feature.properties.padre : feature.properties.codigo)
  }

  // Nombre de la región al pasar el mouse: país, provincia o departamento según el zoom.
  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 12 })
  map.on('mousemove', (e) => {
    const feature = regionEn(e.point)
    if (!feature) {
      map.getCanvas().style.cursor = ''
      popup.remove()
      return
    }
    const { epoca, fichas, alClickearRegion } = estado()
    const codigo = String(feature.properties.codigo)
    const visita = feature.state.estado as EstadoRegion | undefined
    const original = epoca?.regiones[codigo]
    map.getCanvas().style.cursor = alClickearRegion ? 'crosshair' : 'pointer'
    const banderaEpoca = original ? epoca?.banderas[original] : undefined
    // De lejos en un año se ve la entidad, no la provincia de hoy: solo su nombre y si la pisé.
    const html = epoca && comoPais()
      ? htmlPopupEntidad({
        nombre: original ? nombreEntidad(original, epoca) : 'Sin entidad en este mapa',
        bandera: banderaEpoca?.url,
        credito: banderaEpoca && creditoBandera(banderaEpoca),
        pisada: Boolean(original && epoca.pisadas.some((p) => p.entidad === original)),
        marcando: Boolean(alClickearRegion),
      })
      : htmlPopupRegion({
        nombre: String(feature.properties.nombre),
        // Un país, la suya; una provincia, la de su país (`padre`). Los departamentos no saben su país.
        // En un año, la de la entidad que ocupaba la región ese año, no la de hoy.
        bandera: epoca ? banderaEpoca?.url : urlBandera(paisConBandera([codigo, feature.properties.padre])),
        credito: epoca && (banderaEpoca ? creditoBandera(banderaEpoca) : ''),
        entidad: epoca && (original ? nombreEntidad(original, epoca) : 'Sin entidad en este mapa'),
        detalle: visita ? ETIQUETAS_ESTADO[visita] : 'Sin visitar',
        marcando: Boolean(alClickearRegion),
        tieneFicha: Boolean(fichas?.has(codigo)),
      })
    popup.setLngLat(e.lngLat).setHTML(html).addTo(map)
  })
  // El de un lugar con personajes, que se abre con un click.
  const popupPersonajes = new maplibregl.Popup({ offset: 12, maxWidth: '300px' })
  const abrirPersonajes = (hechos: Hecho[], punto: [number, number]) => {
    popup.remove()
    popupPersonajes.setLngLat(punto).setHTML(htmlPopupPersonajes(hechos)).addTo(map)
    popupPersonajes.getElement().querySelector('.enlace')?.addEventListener('click', () => {
      popupPersonajes.remove()
      estado().alElegirRegion?.(provinciaDe(hechos[0]))
    })
  }
  // Un grupo: acercar hasta el zoom en el que se separa.
  const abrirGrupo = async (source: string, id: number, punto: [number, number]) => {
    const zoom = await map.getSource<GeoJSONSource>(source)!.getClusterExpansionZoom(id)
    map.easeTo({ center: punto, zoom })
  }

  map.getCanvas().addEventListener('mouseleave', () => popup.remove())

  map.on('click', async (e) => {
    const { alClickearRegion, alElegirRegion } = estado()
    if (alClickearRegion) {
      const codigo = codigoEn(e.point)
      if (codigo) alClickearRegion(codigo, e.lngLat)
      return
    }

    const [foto] = map.queryRenderedFeatures(e.point, { layers: CAPAS_FOTOS })
    const [personaje] = foto ? [] : map.queryRenderedFeatures(e.point, { layers: [CAPA_PERSONAJES] })
    if (personaje) {
      const punto = (personaje.geometry as Point).coordinates as [number, number]
      if (personaje.properties.cluster_id !== undefined) {
        await abrirGrupo('personajes', personaje.properties.cluster_id, punto)
        return
      }
      const hechos = estado().personajes?.filter((h) => lugarDe(h) === personaje.properties.lugar) ?? []
      if (hechos.length) abrirPersonajes(hechos, punto)
      return
    }
    if (!foto) {
      const codigo = codigoEn(e.point)
      if (codigo) alElegirRegion?.(codigo)
      return
    }
    const punto = (foto.geometry as Point).coordinates as [number, number]
    if (foto.properties.cluster_id !== undefined) {
      await abrirGrupo('fotos', foto.properties.cluster_id, punto)
      return
    }
    const { archivo, miniatura, detalle } = foto.properties as Record<string, string>
    new maplibregl.Popup({ offset: 8, maxWidth: '240px' })
      .setLngLat(punto)
      .setHTML(htmlPopupFoto(archivo, miniatura, detalle))
      .addTo(map)
  })
  // Cursor de "mano" sobre las fotos.
  for (const capa of CAPAS_FOTOS) {
    map.on('mouseenter', capa, () => { map.getCanvas().style.cursor = 'pointer' })
  }

  return () => {
    popup.remove()
    popupPersonajes.remove()
  }
}
