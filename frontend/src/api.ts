import type {
  Coleccion, DatosViaje, DatosVisita, Epoca, EstadoMarca, Estadisticas, EstadosRegiones, Ficha, FichaResumen, Foto,
  Logro, Marca, MarcaResumen, RegionDetalle, Repeticion, Viaje, Visita,
} from './types'
import { anotarRespuesta, SIN_COPIA } from './copia'
import {
  QUIZAS_SE_GUARDO, RESPUESTA_ILEGIBLE, SERVIDOR_FALLO, SIN_SERVIDOR, TARDA_DEMASIADO, YA_NO_EXISTE,
} from './fallos'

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

/** Reintentar sirve con la red y el servidor; lo que el servidor rechazó (un 404, un 400) va a volver a fallar, y lo que
 *  no está en la copia del celular tampoco va a aparecer. */
export function reintentar(fallos: number, error: Error): boolean {
  return fallos < 3 && !(error instanceof ErrorApi && (error.status < 500 || error.status === SIN_COPIA))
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

// Sin límite, un servidor que acepta el pedido y no contesta deja la pantalla en "Cargando…" para siempre. Al escribir se
// espera más: puede ser una foto grande, y cortar no deshace lo que el servidor ya guardó.
const ESPERA_LEER = 30_000
const ESPERA_ESCRIBIR = 120_000

export async function pedir<T>(metodo: string, url: string, cuerpo?: unknown): Promise<T> {
  // FormData (subida de archivos) va tal cual: el navegador arma el multipart y su Content-Type.
  const esFormulario = cuerpo instanceof FormData
  const leer = metodo === 'GET'
  const contarCorte = (causa: unknown, otro: string): never => {
    const tardo = causa instanceof DOMException && causa.name === 'TimeoutError'
    throw new Error(tardo ? (leer ? TARDA_DEMASIADO : QUIZAS_SE_GUARDO) : otro, { cause: causa })
  }
  const respuesta = await fetch(url, {
    method: metodo,
    signal: AbortSignal.timeout(leer ? ESPERA_LEER : ESPERA_ESCRIBIR),
    headers: cuerpo === undefined || esFormulario ? {} : { 'Content-Type': 'application/json' },
    body: cuerpo === undefined ? undefined : esFormulario ? cuerpo : JSON.stringify(cuerpo),
  }).catch((causa: unknown) => contarCorte(causa, SIN_SERVIDOR))
  if (leer) anotarRespuesta(respuesta)
  if (!respuesta.ok) {
    throw new ErrorApi(respuesta.status, await cuerpoDeError(respuesta))
  }
  if (respuesta.status === 204) return undefined as T
  return respuesta.json().catch((causa: unknown) => contarCorte(causa, RESPUESTA_ILEGIBLE))
}

// Una respuesta con otra forma (una versión vieja del servidor, otro programa en ese puerto) es un error de ese pedido,
// que se avisa en su lugar: si llega hasta los componentes, tira la pantalla entera. Se mira lo de afuera nada más; la
// forma exacta la comprueba contrato.py contra types.ts.
const esObjeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor)

async function pedirLista<T>(url: string): Promise<T[]> {
  const respuesta = await pedir<T[]>('GET', url)
  if (!Array.isArray(respuesta)) throw new Error(RESPUESTA_ILEGIBLE)
  return respuesta
}

/** `partes`: los campos sin los que la pantalla no se puede dibujar. */
async function pedirObjeto<T>(url: string, partes: (keyof T & string)[] = []): Promise<T> {
  const respuesta: unknown = await pedir('GET', url)
  if (!esObjeto(respuesta) || partes.some((parte) => typeof respuesta[parte] !== 'object' || respuesta[parte] === null)) {
    throw new Error(RESPUESTA_ILEGIBLE)
  }
  return respuesta as T
}

export const obtenerEstados = () => pedirObjeto<EstadosRegiones>('/api/estados/')
export const obtenerEstadisticas = () => pedirObjeto<Estadisticas>('/api/estadisticas/', ['continentes', 'paises'])
export const obtenerLogros = () => pedirLista<Logro>('/api/logros/')
export const obtenerColecciones = () => pedirLista<Coleccion>('/api/colecciones/')
export const obtenerRepeticion = () => pedirObjeto<Repeticion>('/api/repeticion/', ['inicio', 'pasos'])
export const obtenerAniosHistoricos = () => pedirLista<number>('/api/historia/')
export const obtenerEpoca = (anio: number) =>
  pedirObjeto<Epoca>(`/api/historia/${anio}/`, ['regiones', 'nombres', 'pisadas', 'rotulos', 'tonos', 'banderas'])

// Algunos códigos de Natural Earth traen caracteres que no van sueltos en una URL ("ATA+00?").
const urlRegion = (codigo: string) => `/api/regiones/${encodeURIComponent(codigo)}/`
export const obtenerRegion = (codigo: string) =>
  pedirObjeto<RegionDetalle>(urlRegion(codigo), ['ancestros', 'visitas', 'historia'])
/** Un texto vacío borra la ficha (204, sin respuesta). */
// `antes` es lo que decía al empezar a escribir: si ya no dice eso, la API contesta 409 en vez de pisarlo. Sin `antes`, pisa.
export const guardarFicha = (codigo: string, texto: string, antes?: string) =>
  pedir<Ficha | undefined>('PUT', `${urlRegion(codigo)}ficha/`, { texto, antes })
/** Sacar la marca (DELETE) vuelve a mostrar lo que dicen las visitas. */
export const guardarMarca = (codigo: string, estado: EstadoMarca) =>
  pedir<Marca>('PUT', `${urlRegion(codigo)}marca/`, { estado })
export const borrarMarca = (codigo: string) => pedir<void>('DELETE', `${urlRegion(codigo)}marca/`)
export const listarMarcas = () => pedirLista<MarcaResumen>('/api/marcas/')
export const listarFichas = () => pedirLista<FichaResumen>('/api/fichas/')

/** Recuadro [oeste, sur, este, norte] que contiene a esas regiones; null si ninguna existe. */
// POST y no GET: un logro grande pide más de mil regiones y en la URL no entran.
export const obtenerEncuadre = (codigos: string[]) =>
  pedir<{ limites: [number, number, number, number] | null }>('POST', '/api/encuadre/', { codigos })

export const listarViajes = () => pedirLista<Viaje>('/api/viajes/')
export const crearViaje = (datos: DatosViaje) => pedir<Viaje>('POST', '/api/viajes/', datos)
/** Solo los campos que cambiaron. `antes`, igual que en guardarFicha. */
export const actualizarViaje = (id: number, datos: Partial<DatosViaje>, antes?: Partial<DatosViaje>) =>
  pedir<Viaje>('PATCH', `/api/viajes/${id}/`, { ...datos, antes })
export const borrarViaje = (id: number) => pedir<void>('DELETE', `/api/viajes/${id}/`)

export const listarVisitasSueltas = () => pedirLista<Visita>('/api/visitas/?viaje=ninguno')
export const crearVisita = (datos: DatosVisita) => pedir<Visita>('POST', '/api/visitas/', datos)
export const actualizarVisita = (id: number, datos: Partial<DatosVisita>) =>
  pedir<Visita>('PATCH', `/api/visitas/${id}/`, datos)
export const borrarVisita = (id: number) => pedir<void>('DELETE', `/api/visitas/${id}/`)

export const listarFotos = () => pedirLista<Foto>('/api/fotos/')
export function subirFoto(viaje: number, archivo: File) {
  const formulario = new FormData()
  formulario.append('viaje', String(viaje))
  formulario.append('archivo', archivo)
  return pedir<Foto>('POST', '/api/fotos/', formulario)
}
export const borrarFoto = (id: number) => pedir<void>('DELETE', `/api/fotos/${id}/`)
