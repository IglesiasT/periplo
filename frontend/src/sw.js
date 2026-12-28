// El service worker: la copia de Periplo para verlo en el celular con la compu apagada. Solo se registra al entrar desde
// otro dispositivo (ver main.tsx y copia.ts); en la compu no existe.
// `vite build` lo deja en dist/sw.js con la versión y la lista de archivos de esa compilación (ver vite.config.ts).
const VERSION = '__VERSION__'
const ARCHIVOS = __ARCHIVOS__

// La app y las fronteras, enteras y de una sola versión. Los datos y las imágenes sobreviven a una versión nueva.
const APP = `periplo-app-${VERSION}`
const DATOS = 'periplo-datos'
const IMAGENES = 'periplo-imagenes'

// Con la compu apagada, Tailscale no rechaza el pedido: lo deja esperando. Pasado este tiempo se contesta con la copia.
const PACIENCIA = 4000
// Y por un rato se contesta con la copia de entrada, para no esperar lo mismo en cada pedido.
const TREGUA = 30000
let caidaHasta = 0

const conPrefijo = (ruta, prefijos) => prefijos.some((prefijo) => ruta.startsWith(prefijo))

self.addEventListener('install', (evento) => {
  // reload: sin pasar por la caché del navegador, que podría dar un archivo de la versión anterior.
  evento.waitUntil(caches.open(APP)
    .then((cache) => cache.addAll(ARCHIVOS.map((ruta) => new Request(ruta, { cache: 'reload' }))))
    .then(() => self.skipWaiting()))
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(caches.keys()
    .then((claves) => Promise.all(claves
      .filter((clave) => clave.startsWith('periplo-') && ![APP, DATOS, IMAGENES].includes(clave))
      .map((clave) => caches.delete(clave))))
    .then(() => self.clients.claim()))
})

self.addEventListener('fetch', (evento) => {
  const { request: pedido } = evento
  const { origin, pathname: ruta } = new URL(pedido.url)
  if (origin !== self.location.origin) return
  if (ruta === '/api/encuadre/' ? pedido.method === 'POST' : ruta.startsWith('/api/') && pedido.method === 'GET') {
    evento.respondWith(datos(evento))
  } else if (pedido.method !== 'GET') {
    return
  } else if (ruta === '/' || ARCHIVOS.includes(ruta)) {
    // '/' con cualquier ?…: lo que está elegido lo lee la app.
    evento.respondWith(caches.match(ruta, { cacheName: APP }).then((guardado) => guardado ?? fetch(pedido)))
  } else if (conPrefijo(ruta, ['/banderas/', '/banderas-historicas/', '/media/fotos/miniaturas/'])) {
    evento.respondWith(imagen(pedido))
  }
})

/** Con qué clave se guarda: un POST no se puede guardar, así que el encuadre va como si fuera un GET con su cuerpo. */
async function claveDe(pedido) {
  if (pedido.method === 'GET') return pedido.url
  const resumen = await crypto.subtle.digest('SHA-256', await pedido.clone().arrayBuffer())
  return `${pedido.url}?cuerpo=${[...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, '0')).join('')}`
}

/** Lo guardado lleva cuándo se guardó: con esa cabecera la app sabe que está viendo la copia, y de cuándo es. */
async function guardar(cache, clave, respuesta) {
  const cabeceras = new Headers(respuesta.headers)
  cabeceras.set('X-Periplo-Copia', new Date().toISOString())
  await cache.put(clave, new Response(await respuesta.blob(), { headers: cabeceras }))
}

/** Lo de ahora si la compu contesta; si no, lo último que contestó. */
async function datos(evento) {
  const cache = await caches.open(DATOS)
  const clave = await claveDe(evento.request)
  const red = fetch(evento.request.clone()).then(async (respuesta) => {
    // Tailscale contesta 502 si la compu está prendida pero Django no.
    if (respuesta.status >= 500) throw Object.assign(new Error(`Respondió ${respuesta.status}`), { respuesta })
    caidaHasta = 0
    if (respuesta.ok) await guardar(cache, clave, respuesta.clone())
    // Ya no existe (un viaje borrado): que tampoco reaparezca sin conexión.
    else if (respuesta.status === 404) await cache.delete(clave)
    return respuesta
  })
  // Aunque se conteste con la copia, el pedido sigue: si llega, la próxima vez ya está lo nuevo.
  evento.waitUntil(red.catch(() => undefined))
  const guardada = await cache.match(clave)
  if (!guardada) {
    return red.catch((error) => {
      if (error.respuesta) return error.respuesta
      throw error
    })
  }
  if (Date.now() < caidaHasta) return guardada
  const tarda = new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('Tarda demasiado')), PACIENCIA))
  return Promise.race([red, tarda]).catch(() => {
    caidaHasta = Date.now() + TREGUA
    return guardada
  })
}

/** Una imagen no cambia: la guardada sirve siempre. */
async function imagen(pedido) {
  const cache = await caches.open(IMAGENES)
  const guardada = await cache.match(pedido.url)
  if (guardada) return guardada
  const respuesta = await fetch(pedido)
  if (respuesta.ok) await cache.put(pedido.url, respuesta.clone())
  return respuesta
}
