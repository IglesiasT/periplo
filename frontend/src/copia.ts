import { urlBandera } from './banderas'
import type { FichaResumen, Foto, Logro, MarcaResumen, Viaje, Visita } from './types'
import { regionesAEncuadrar, resaltarLogro, resaltarViaje } from './resaltado'

/** La copia para ver sin conexión, en el celular: qué se guarda y qué se está viendo. La guarda y la contesta el
 *  service worker (src/sw.js); esto le pide de antemano lo que se puede llegar a mirar. */
export interface EstadoCopia {
  /** Cuándo se guardó lo que se está viendo, si la compu no contestó; null si lo que se ve es de ahora. */
  de: string | null
  /** Si ya se bajó lo que hace falta para verlo sin conexión. */
  lista: 'no' | 'guardando' | 'si'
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

/** Lo llama cada pedido a la API: el service worker le pone esta cabecera a lo que contesta de la copia. */
export const anotarRespuesta = (respuesta: Response) => cambiar({ de: respuesta.headers.get('X-Periplo-Copia') })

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

// Django atiende con SQLite: de a pocos, para que la app siga respondiendo mientras tanto.
const A_LA_VEZ = 4

async function deAPocos(pedidos: (() => Promise<unknown>)[]) {
  const cola = [...pedidos]
  await Promise.all(Array.from({ length: A_LA_VEZ }, async () => {
    for (let pedido = cola.shift(); pedido; pedido = cola.shift()) await pedido()
  }))
}

async function leer<T>(url: string): Promise<T> {
  const respuesta = await fetch(url)
  // De la copia, o un error: la compu no está. No hay nada nuevo que guardar.
  if (!respuesta.ok || respuesta.headers.has('X-Periplo-Copia')) throw new Error(`Sin conexión: ${url}`)
  return respuesta.json() as Promise<T>
}

/** Registra el service worker y le hace guardar el diario entero, menos las fotos en grande y los mapas de cada año
 *  (los que se miran quedan guardados igual). */
export async function prepararCopia() {
  if (!('serviceWorker' in navigator)) return
  try {
    await navigator.serviceWorker.register('/sw.js')
    await navigator.serviceWorker.ready
    // La primera vez, recién instalado, todavía no atiende los pedidos de esta página.
    if (!navigator.serviceWorker.controller) {
      await new Promise((listo) => navigator.serviceWorker.addEventListener('controllerchange', listo, { once: true }))
    }
    cambiar({ lista: 'guardando' })
    const [viajes, logros, fotos, fichas, marcas, sueltas] = await Promise.all([
      leer<Viaje[]>('/api/viajes/'), leer<Logro[]>('/api/logros/'), leer<Foto[]>('/api/fotos/'),
      leer<FichaResumen[]>('/api/fichas/'), leer<MarcaResumen[]>('/api/marcas/'),
      leer<Visita[]>('/api/visitas/?viaje=ninguno'),
      ...['estados', 'estadisticas', 'colecciones', 'repeticion', 'historia'].map((que) => leer(`/api/${que}/`)),
    ])
    const regiones = regionesParaLlevar({ viajes, fichas, marcas, sueltas })
    await deAPocos([
      ...regiones.map((codigo) => () => leer(`/api/regiones/${encodeURIComponent(codigo)}/`)),
      ...encuadresParaLlevar({ viajes, logros }, regiones).map((codigos) => () => fetch('/api/encuadre/', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codigos }),
      })),
      // Las imágenes ya guardadas no se vuelven a bajar.
      ...regiones.map(urlBandera).filter((url) => url !== null).map((url) => () => fetch(url)),
      ...fotos.flatMap((f) => (f.miniatura ? [() => fetch(f.miniatura!)] : [])),
    ])
    cambiar({ lista: 'si' })
  } catch (error) {
    // Con la compu apagada es lo esperable: queda la copia anterior, y el pie del panel dice de cuándo es.
    console.info('No se renovó la copia sin conexión:', error)
    cambiar({ lista: 'no' })
  }
}
