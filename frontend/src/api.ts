import type {
  Coleccion, DatosViaje, DatosVisita, Epoca, EstadoMarca, Estadisticas, EstadosRegiones, Ficha, FichaResumen, Foto,
  Logro, Marca, MarcaResumen, RegionDetalle, Repeticion, Viaje, Visita,
} from './types'
import { RESPUESTA_ILEGIBLE, SERVIDOR_FALLO, SIN_SERVIDOR, YA_NO_EXISTE } from './fallos'

/** Error de la API. DRF devuelve los errores de validación como { campo: ["mensaje"] }. */
export class ErrorApi extends Error {
  readonly status: number
  readonly campos: Record<string, string[]>

  constructor(status: number, cuerpo: unknown) {
    const campos = typeof cuerpo === 'object' && cuerpo !== null ? (cuerpo as Record<string, unknown>) : {}
    const normalizados = Object.fromEntries(
      Object.entries(campos).map(([campo, msj]) => [campo, Array.isArray(msj) ? msj.map(String) : [String(msj)]]),
    )
    // Lo más legible que haya: el detalle, el error general de la validación o el del primer campo.
    const legible = normalizados.detail ?? normalizados.non_field_errors ?? Object.values(normalizados)[0]
    super(legible?.[0] ?? `La API respondió ${status}`)
    this.status = status
    this.campos = normalizados
  }
}

/** Lo que se iba a pisar cambió en otro lado (otra pestaña, el sync) desde que se empezó a escribir. */
export const cambioEnOtroLado = (error: unknown): error is ErrorApi => error instanceof ErrorApi && error.status === 409

/** Reintentar sirve con la red y el servidor; lo que el servidor rechazó (un 404, un 400) va a volver a fallar. */
export function reintentar(fallos: number, error: Error): boolean {
  return fallos < 3 && !(error instanceof ErrorApi && error.status < 500)
}

/** El cuerpo de una respuesta con error. Un 5xx sin JSON se cuenta en palabras: con Django apagado, el proxy de Vite
 *  contesta un 500 vacío; con Django roto, el 500 trae su página de error en HTML. */
async function cuerpoDeError(respuesta: Response): Promise<unknown> {
  const cuerpo: unknown = await respuesta.json().catch(() => null)
  // Django lo dice en inglés: "No Viaje matches the given query."
  if (respuesta.status === 404 && /matches the given query/.test(JSON.stringify(cuerpo))) return { detail: YA_NO_EXISTE }
  if (cuerpo !== null || respuesta.status < 500) return cuerpo
  return { detail: respuesta.headers.get('Content-Type')?.includes('text/html') ? SERVIDOR_FALLO : SIN_SERVIDOR }
}

export async function pedir<T>(metodo: string, url: string, cuerpo?: unknown): Promise<T> {
  // FormData (subida de archivos) va tal cual: el navegador arma el multipart y su Content-Type.
  const esFormulario = cuerpo instanceof FormData
  const respuesta = await fetch(url, {
    method: metodo,
    headers: cuerpo === undefined || esFormulario ? {} : { 'Content-Type': 'application/json' },
    body: cuerpo === undefined ? undefined : esFormulario ? cuerpo : JSON.stringify(cuerpo),
  }).catch((causa: unknown) => {
    throw new Error(SIN_SERVIDOR, { cause: causa })
  })
  if (!respuesta.ok) {
    throw new ErrorApi(respuesta.status, await cuerpoDeError(respuesta))
  }
  if (respuesta.status === 204) return undefined as T
  return respuesta.json().catch((causa: unknown) => {
    throw new Error(RESPUESTA_ILEGIBLE, { cause: causa })
  })
}

export const obtenerEstados = () => pedir<EstadosRegiones>('GET', '/api/estados/')
export const obtenerEstadisticas = () => pedir<Estadisticas>('GET', '/api/estadisticas/')
export const obtenerLogros = () => pedir<Logro[]>('GET', '/api/logros/')
export const obtenerColecciones = () => pedir<Coleccion[]>('GET', '/api/colecciones/')
export const obtenerRepeticion = () => pedir<Repeticion>('GET', '/api/repeticion/')
export const obtenerAniosHistoricos = () => pedir<number[]>('GET', '/api/historia/')
export const obtenerEpoca = (anio: number) => pedir<Epoca>('GET', `/api/historia/${anio}/`)

// Algunos códigos de Natural Earth traen caracteres que no van sueltos en una URL ("ATA+00?").
const urlRegion = (codigo: string) => `/api/regiones/${encodeURIComponent(codigo)}/`
export const obtenerRegion = (codigo: string) => pedir<RegionDetalle>('GET', urlRegion(codigo))
/** Un texto vacío borra la ficha (204, sin respuesta). */
// `antes` es lo que decía al empezar a escribir: si ya no dice eso, la API contesta 409 en vez de pisarlo. Sin `antes`, pisa.
export const guardarFicha = (codigo: string, texto: string, antes?: string) =>
  pedir<Ficha | undefined>('PUT', `${urlRegion(codigo)}ficha/`, { texto, antes })
/** Sacar la marca (DELETE) vuelve a mostrar lo que dicen las visitas. */
export const guardarMarca = (codigo: string, estado: EstadoMarca) =>
  pedir<Marca>('PUT', `${urlRegion(codigo)}marca/`, { estado })
export const borrarMarca = (codigo: string) => pedir<void>('DELETE', `${urlRegion(codigo)}marca/`)
export const listarMarcas = () => pedir<MarcaResumen[]>('GET', '/api/marcas/')
export const listarFichas = () => pedir<FichaResumen[]>('GET', '/api/fichas/')

/** Recuadro [oeste, sur, este, norte] que contiene a esas regiones; null si ninguna existe. */
// POST y no GET: un logro grande pide más de mil regiones y en la URL no entran.
export const obtenerEncuadre = (codigos: string[]) =>
  pedir<{ limites: [number, number, number, number] | null }>('POST', '/api/encuadre/', { codigos })

export const listarViajes = () => pedir<Viaje[]>('GET', '/api/viajes/')
export const crearViaje = (datos: DatosViaje) => pedir<Viaje>('POST', '/api/viajes/', datos)
/** Solo los campos que cambiaron. `antes`, igual que en guardarFicha. */
export const actualizarViaje = (id: number, datos: Partial<DatosViaje>, antes?: Partial<DatosViaje>) =>
  pedir<Viaje>('PATCH', `/api/viajes/${id}/`, { ...datos, antes })
export const borrarViaje = (id: number) => pedir<void>('DELETE', `/api/viajes/${id}/`)

export const listarVisitasSueltas = () => pedir<Visita[]>('GET', '/api/visitas/?viaje=ninguno')
export const crearVisita = (datos: DatosVisita) => pedir<Visita>('POST', '/api/visitas/', datos)
export const actualizarVisita = (id: number, datos: Partial<DatosVisita>) =>
  pedir<Visita>('PATCH', `/api/visitas/${id}/`, datos)
export const borrarVisita = (id: number) => pedir<void>('DELETE', `/api/visitas/${id}/`)

export const listarFotos = () => pedir<Foto[]>('GET', '/api/fotos/')
export function subirFoto(viaje: number, archivo: File) {
  const formulario = new FormData()
  formulario.append('viaje', String(viaje))
  formulario.append('archivo', archivo)
  return pedir<Foto>('POST', '/api/fotos/', formulario)
}
export const borrarFoto = (id: number) => pedir<void>('DELETE', `/api/fotos/${id}/`)
