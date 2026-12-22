import { aniosDeHecho, ETIQUETAS_HECHO, queHicieron } from '../../colecciones'
import type { Hecho } from '../../types'
import { escapar } from './fotos'

interface PopupRegion {
  nombre: string
  /** URL de la bandera de su país (ver banderas.ts), o la de la entidad en un año; null si no tiene. */
  bandera?: string | null
  /** Autor y licencia de la bandera histórica, como texto al pasar el mouse. */
  credito?: string
  /** La entidad de la época que se está mirando; undefined en el presente. */
  entidad?: string
  /** Cómo se la visitó: "Visitada", "Sin visitar"… */
  detalle: string
  /** En modo de marcar, el click marca en lugar de abrir la ficha. */
  marcando: boolean
  tieneFicha: boolean
}

/** Lo que muestra el popup al pasar por una región. Se escapa todo: los nombres vienen de datos de terceros. */
export function htmlPopupRegion({ nombre, bandera, credito, entidad, detalle, marcando, tieneFicha }: PopupRegion): string {
  const accion = marcando ? 'Click para marcar' : tieneFicha ? '✎ Tiene ficha: click para leerla' : 'Click para abrir su ficha'
  // En un año, la bandera va con la entidad y no con la región de hoy.
  const conBandera = (texto: string) => `<span class="con-bandera">${imgBandera(bandera, credito)}${texto}</span>`
  return [
    entidad === undefined ? `<strong>${conBandera(escapar(nombre))}</strong>` : `<strong>${escapar(nombre)}</strong>`,
    ...(entidad === undefined ? [] : [`<em>${conBandera(escapar(entidad))}</em>`]),
    escapar(detalle),
    `<em>${accion}</em>`,
  ].join('<br>')
}

/** Sin crédito, una bandera de hoy (4:3); con crédito, una histórica, que tiene su propia proporción. */
function imgBandera(url: string | null | undefined, credito?: string): string {
  if (!url) return ''
  const clase = credito === undefined ? 'bandera' : 'bandera historica'
  const titulo = credito ? ` title="${escapar(credito)}"` : ''
  return `<img class="${clase}" src="${escapar(url)}" alt=""${titulo}>`
}

interface PopupEntidad {
  /** La entidad de la época que ocupaba lo que está bajo el mouse. */
  nombre: string
  /** La bandera que usaba ese año, si se conoce, y su crédito. */
  bandera?: string
  credito?: string
  /** Si pisé su territorio en alguna visita realizada. */
  pisada: boolean
  marcando: boolean
}

/** El popup en un año, de lejos: el mapa se lee como países, así que se nombra la entidad, con su bandera de
 *  ese año y no la de hoy. El click va al país de hoy, que es el que tiene ficha. */
export function htmlPopupEntidad({ nombre, bandera, credito, pisada, marcando }: PopupEntidad): string {
  const accion = marcando ? 'Click para marcar el país de hoy' : 'Click para abrir la ficha del país de hoy'
  return [
    `<strong class="con-bandera">${imgBandera(bandera, credito ?? '')}${escapar(nombre)}</strong>`,
    pisada ? 'Pisaste su territorio' : 'Sin pisar',
    `<em>${accion}</em>`,
  ].join('<br>')
}

export function htmlPopupFoto(archivo: string, miniatura: string, detalle: string): string {
  return `<div class="popup-foto"><a href="${escapar(archivo)}" target="_blank" rel="noreferrer">`
    + `<img src="${escapar(miniatura)}" alt=""></a>${escapar(detalle)}</div>`
}

/** Lo que pasó en un lugar. El botón abre la ficha de su provincia (lo conecta interacciones.ts) y va arriba
 *  porque recibe el foco al abrirse: abajo de una lista larga, el popup aparecía desplazado hasta el final. */
export function htmlPopupPersonajes(hechos: Hecho[]): string {
  const [{ lugar, region_nombre, visitada }] = hechos
  const filas = hechos.map((h) => `<li><strong>${escapar(h.persona ?? 'Curiosidad')}</strong> · ${aniosDeHecho(h)}`
    + ` · ${ETIQUETAS_HECHO[h.tipo]}${h.lugar === lugar ? '' : ` · ${escapar(h.lugar)}`}<br>${escapar(h.texto)}</li>`)
  return `<div class="popup-personajes"><strong>${escapar(lugar)}</strong>`
    + (visitada ? `<br><em>Estuviste en ${escapar(region_nombre)}</em>` : '')
    + `<br><button type="button" class="enlace">Abrir la ficha de ${escapar(region_nombre)}</button>`
    + `<ul>${filas.join('')}</ul></div>`
}

const PERSONAS_EN_EL_RESUMEN = 5

/** Al pasar el mouse por un rombo: quiénes estuvieron ahí y qué hicieron. Lo demás se lee con un click.
 *  `grupo`: junta lugares de varias ciudades, y el click acerca. */
export function htmlPopupResumen(hechos: Hecho[], grupo: boolean): string {
  const lugares = [...new Set(hechos.map((h) => h.lugar))]
  const otros = grupo ? lugares.length - 1 : 0
  const personas = queHicieron(hechos)
  const resto = personas.length - PERSONAS_EN_EL_RESUMEN
  return [
    `<strong>${escapar(lugares[0])}</strong>`
    + (otros > 0 ? ` y ${otros} ${otros === 1 ? 'lugar' : 'lugares'} más` : ''),
    ...personas.slice(0, PERSONAS_EN_EL_RESUMEN)
      .map(({ nombre, que }) => (nombre === null ? que : `${escapar(nombre)} · ${que}`)),
    ...(resto > 0 ? [`y ${resto} más`] : []),
    `<em>${grupo ? 'Click para acercarte' : 'Click para leer más'}</em>`,
  ].join('<br>')
}
