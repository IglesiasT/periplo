import { urlBandera } from './banderas'
import type { FichaResumen, Foto, Logro, MarcaResumen, Viaje, Visita } from './types'
import { regionesAEncuadrar, resaltarLogro, resaltarViaje } from './resaltado'

/** La copia para ver sin conexión, en el celular: qué se guarda y qué se está viendo. La guarda y la contesta el
 *  service worker (src/sw.js); esto le pide de antemano lo que se puede llegar a mirar. */
export interface EstadoCopia {
  /** Cuándo se guardó lo que se está viendo, si la compu no contestó; null si lo que se ve es de ahora. */
  de: string | null
  /** Si está todo lo que hace falta para verlo sin conexión; si no, por qué no. */
  lista: 'no' | 'guardando' | 'si' | 'incompleta' | 'sin-lugar'
}

let estado: EstadoCopia = { de: null, lista: 'no' }
const oyentes = new Set<() => void>()

function cambiar(cambios: Partial<EstadoCopia>) {
  const nuevo = { ...estado, ...cambios }
  if (nuevo.de === estado.de && nuevo.lista === estado.lista) return
  estado = nuevo
  for (const oyente of oyentes) oyente()
}

export const estadoCopia = () => estado

export function escucharCopia(oyente: () => void) {
  oyentes.add(oyente)
  return () => void oyentes.delete(oyente)
}

/** El service worker contesta esto cuando la compu no está y lo pedido no quedó guardado (ver sw.js). */
export const SIN_COPIA = 504

/** Lo llama cada pedido de lectura: el service worker le pone esta cabecera a lo que contesta de la copia. */
export function anotarRespuesta(respuesta: Response) {
  if (respuesta.status !== SIN_COPIA) cambiar({ de: respuesta.headers.get('X-Periplo-Copia') })
}

interface Diario {
  viajes: Viaje[]
  logros: Logro[]
  fotos: Foto[]
  fichas: FichaResumen[]
  marcas: MarcaResumen[]
  sueltas: Visita[]
}

/** Las regiones cuya ficha se puede llegar a abrir: lo visitado o deseado con lo que lo contiene, lo marcado a mano y lo
 *  que tiene ficha escrita. Las demás casi no tienen nada que leer, y son miles. */
export function regionesParaLlevar({ viajes, fichas, marcas, sueltas }: Omit<Diario, 'logros' | 'fotos'>): string[] {
  const visitas = [...viajes.flatMap((v) => v.visitas), ...sueltas]
  return [...new Set([
    ...visitas.flatMap((v) => [v.region, ...v.region_ancestros]),
    ...marcas.map((m) => m.codigo),
    ...fichas.map((f) => f.codigo),
  ])]
}

/** Adónde se puede llegar a acercar el mapa: cada pedido, igual a como lo hace la app (ver seleccion.regionesDe). */
export function encuadresParaLlevar({ viajes, logros }: Pick<Diario, 'viajes' | 'logros'>, regiones: string[]): string[][] {
  return [
    ...regiones.map((codigo) => [codigo]),
    ...viajes.map((v) => regionesAEncuadrar(resaltarViaje(v.visitas))),
    ...logros.map((l) => regionesAEncuadrar(resaltarLogro(l.objetivos))),
  ].filter((codigos) => codigos.length > 0)
}

// Como la pide la app (ver api.ts).
const urlRegion = (codigo: string) => `/api/regiones/${encodeURIComponent(codigo)}/`

// Django atiende con SQLite: de a pocos, para que la app siga respondiendo mientras tanto.
const A_LA_VEZ = 4

async function deAPocos(pedidos: (() => Promise<unknown>)[]) {
  const cola = [...pedidos]
  await Promise.all(Array.from({ length: A_LA_VEZ }, async () => {
    for (let pedido = cola.shift(); pedido; pedido = cola.shift()) await pedido()
  }))
}

const LIMITE = 60_000

class SinConexion extends Error {}
class SinLugar extends Error {}

/** Falla si no quedó guardado. Lo que ya no existe (404) no se puede guardar, y tampoco hace falta. */
function exigirGuardado(respuesta: Response) {
  if (respuesta.status === SIN_COPIA || respuesta.headers.has('X-Periplo-Copia')) throw new SinConexion(respuesta.url)
  if (respuesta.headers.has('X-Periplo-Sin-Lugar')) throw new SinLugar(respuesta.url)
  if (!respuesta.ok && respuesta.status !== 404) throw new Error(`${respuesta.url} respondió ${respuesta.status}`)
}

/** Con un límite: un pedido que no termina dejaría la copia a medio renovar para siempre. */
async function pedirGuardado(url: string, opciones?: RequestInit): Promise<Response> {
  const respuesta = await fetch(url, { signal: AbortSignal.timeout(LIMITE), ...opciones })
  exigirGuardado(respuesta)
  return respuesta
}

const leer = async <T>(url: string) => (await pedirGuardado(url)).json() as Promise<T>

/** Lo que quedó guardado de fotos que ya no existen y de regiones que ya no están en el diario. */
export function sobrantes(guardadas: string[], fotos: Pick<Foto, 'miniatura'>[], regiones: string[]): string[] {
  const vigentes = new Set([...fotos.map((f) => f.miniatura), ...regiones.map(urlRegion)])
  return guardadas.filter((url) => {
    const { pathname } = new URL(url)
    return /^\/(media|api\/regiones)\//.test(pathname) && !vigentes.has(pathname)
  })
}

async function sacarSobrantes(fotos: Foto[], regiones: string[]) {
  for (const nombre of ['periplo-datos', 'periplo-imagenes']) {
    const cache = await caches.open(nombre)
    const guardadas = (await cache.keys()).map((pedido) => pedido.url)
    for (const url of sobrantes(guardadas, fotos, regiones)) await cache.delete(url)
  }
}

/** Instala el service worker y espera a que atienda los pedidos de esta página. */
async function instalar() {
  const registrando = navigator.serviceWorker.register('/sw.js')
  if (navigator.serviceWorker.controller) {
    // Ya atiende: registrarlo es solo buscar una versión nueva, y eso no se espera. Con la compu apagada no termina
    // nunca, y quedaría trabado todo lo que sigue, también cuando la compu vuelva.
    registrando.catch(() => undefined)
    return
  }
  const registro = await registrando
  // Instalado pero sin atender esta página (se la recargó salteando la caché): nada de lo que se pida se guardaría.
  if (registro.active) throw new Error('El service worker no atiende esta página')
  await new Promise<void>((listo, fallar) => {
    navigator.serviceWorker.addEventListener('controllerchange', () => listo(), { once: true })
    // Si no puede bajar o guardar la app entera, no se instala.
    registro.installing?.addEventListener('statechange', (e) => {
      if ((e.target as ServiceWorker).state === 'redundant') fallar(new Error('No se pudo instalar'))
    })
  })
}

/** Le hace guardar el diario entero, menos las fotos en grande y los mapas de cada año (los que se miran quedan
 *  guardados igual). */
async function guardarTodo() {
  try {
    // Mientras se renueva una copia completa, sigue sirviendo la que hay.
    if (estado.lista !== 'si') cambiar({ lista: 'guardando' })
    await instalar()
    const [viajes, logros, fotos, fichas, marcas, sueltas] = await Promise.all([
      leer<Viaje[]>('/api/viajes/'), leer<Logro[]>('/api/logros/'), leer<Foto[]>('/api/fotos/'),
      leer<FichaResumen[]>('/api/fichas/'), leer<MarcaResumen[]>('/api/marcas/'),
      leer<Visita[]>('/api/visitas/?viaje=ninguno'),
      ...['estados', 'estadisticas', 'colecciones', 'repeticion', 'historia'].map((que) => leer(`/api/${que}/`)),
    ])
    const regiones = regionesParaLlevar({ viajes, fichas, marcas, sueltas })
    // Los encuadres y las imágenes que ya están guardados los contesta el service worker, sin pedirlos de nuevo.
    await deAPocos([
      ...regiones.map((codigo) => () => pedirGuardado(urlRegion(codigo))),
      ...encuadresParaLlevar({ viajes, logros }, regiones).map((codigos) => () => pedirGuardado('/api/encuadre/', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codigos }),
      })),
      ...[...regiones.map(urlBandera), ...fotos.map((f) => f.miniatura)].filter((url) => url !== null)
        .map((url) => () => pedirGuardado(url)),
    ])
    await sacarSobrantes(fotos, regiones)
    cambiar({ lista: 'si' })
    // Que el teléfono no la borre cuando le falta espacio. Si dice que no, queda como estaba.
    await navigator.storage?.persist?.()
  } catch (error) {
    // Con la compu apagada es lo esperable: queda la copia anterior, y el panel dice de cuándo es.
    if (!(error instanceof SinConexion)) console.warn('La copia sin conexión quedó incompleta:', error)
    cambiar({ lista: error instanceof SinConexion ? 'no' : error instanceof SinLugar ? 'sin-lugar' : 'incompleta' })
  }
}

// Al volver a la app después de este rato, lo que se ve puede ser viejo: en el celular no se la cierra, se la deja.
const RATO = 60_000
// Mientras se ve la copia, cada cuánto se prueba si la compu ya está.
const CADA_CUANTO = 20_000

/** La copia sin conexión, y que lo que se ve sea lo último: `refrescar` vuelve a pedir lo que está en pantalla. */
export function cuidarCopia(refrescar: () => Promise<unknown>) {
  if (!('serviceWorker' in navigator)) return
  let ocupado = false
  let ultima = Date.now()
  const actualizar = async (antes: () => Promise<unknown>) => {
    if (ocupado) return
    ocupado = true
    await antes().catch(() => undefined)
    if (estado.de === null) await guardarTodo()
    ultima = Date.now()
    ocupado = false
  }
  const aLaVista = () => document.visibilityState === 'visible'
  document.addEventListener('visibilitychange', () => {
    if (aLaVista() && (estado.de !== null || Date.now() - ultima > RATO)) void actualizar(refrescar)
  })
  setInterval(() => {
    if (aLaVista() && estado.de !== null) void actualizar(refrescar)
  }, CADA_CUANTO)
  void actualizar(() => Promise.resolve())
}
