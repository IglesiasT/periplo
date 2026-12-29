// El service worker: la copia de Periplo para verlo en el celular con la compu apagada. Solo se registra al entrar desde
// otro dispositivo (ver main.tsx y copia.ts); en la compu no existe.
// `vite build` lo deja en dist/sw.js con la versión y la lista de archivos de esa compilación (ver vite.config.ts).
const VERSION = '__VERSION__'
const ARCHIVOS = __ARCHIVOS__

// La app, las fronteras y los encuadres, que salen de ellas, son de una sola versión. Los datos y las imágenes sobreviven
// a una versión nueva.
const APP = `periplo-app-${VERSION}`
const ENCUADRES = `periplo-encuadres-${VERSION}`
const DATOS = 'periplo-datos'
const IMAGENES = 'periplo-imagenes'

// Con la compu apagada, Tailscale no rechaza el pedido: lo deja esperando. Si uno tarda más que esto, se le pregunta a la
// compu si está; puede estar prendida y tardar con ese pedido.
const PACIENCIA = 2000
const ESPERA_PREGUNTA = 3000
// Si no está, por un rato se contesta con la copia de entrada, para no esperar lo mismo en cada pedido.
const TREGUA = 15000
const LIMITE_IMAGEN = 20000
let caidaHasta = 0

const espera = (ms) => new Promise((listo) => setTimeout(listo, ms))
const conPrefijo = (ruta, prefijos) => prefijos.some((prefijo) => ruta.startsWith(prefijo))

self.addEventListener('install', (evento) => {
  // reload: sin pasar por la caché del navegador, que podría dar un archivo de la versión anterior.
  evento.waitUntil(caches.open(APP)
    .then((cache) => Promise.all(ARCHIVOS.map(async (ruta) => {
      // Lo de assets/ cambia de nombre cuando cambia: si la versión anterior ya lo tenía, no se baja de nuevo.
      const anterior = ruta.startsWith('/assets/') && await caches.match(ruta)
      return anterior ? cache.put(ruta, anterior) : cache.add(new Request(ruta, { cache: 'reload' }))
    })))
    .then(() => self.skipWaiting()))
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(caches.keys()
    .then((claves) => Promise.all(claves
      .filter((clave) => clave.startsWith('periplo-') && ![APP, ENCUADRES, DATOS, IMAGENES].includes(clave))
      .map((clave) => caches.delete(clave))))
    .then(() => self.clients.claim()))
})

self.addEventListener('fetch', (evento) => {
  const { request: pedido } = evento
  const { origin, pathname: ruta } = new URL(pedido.url)
  if (origin !== self.location.origin) return
  if (ruta === '/api/encuadre/' && pedido.method === 'POST') {
    evento.respondWith(encuadre(evento))
  } else if (pedido.method !== 'GET') {
    return
  } else if (ruta.startsWith('/api/')) {
    evento.respondWith(datos(evento))
  } else if (ruta === '/' || ARCHIVOS.includes(ruta)) {
    // '/' con cualquier ?…: lo que está elegido lo lee la app.
    evento.respondWith(caches.match(ruta, { cacheName: APP }).then((guardado) => guardado ?? fetch(pedido)))
  } else if (conPrefijo(ruta, ['/banderas/', '/banderas-historicas/', '/media/fotos/miniaturas/'])) {
    evento.respondWith(imagen(pedido))
  }
})

/** Guarda y devuelve lo que llegó. Sin lugar en el teléfono no se guarda, pero lo que llegó sirve igual: va con una
 *  cabecera, para que la app no diga que quedó guardado (ver copia.ts). */
async function guardar(cache, clave, respuesta, cabecerasDeLaCopia = {}) {
  try {
    const cabeceras = new Headers(respuesta.headers)
    for (const [nombre, valor] of Object.entries(cabecerasDeLaCopia)) cabeceras.set(nombre, valor)
    await cache.put(clave, new Response(await respuesta.clone().blob(), { headers: cabeceras }))
    return respuesta
  } catch {
    const cabeceras = new Headers(respuesta.headers)
    cabeceras.set('X-Periplo-Sin-Lugar', '1')
    return new Response(respuesta.body, { status: respuesta.status, headers: cabeceras })
  }
}

let pregunta = null

/** Si la compu está, con lo más liviano que sirve Django. La pregunta es una sola para todos los pedidos que esperan. */
function contesta() {
  pregunta ??= fetch('/manifest.webmanifest', {
    method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(ESPERA_PREGUNTA),
  }).then((respuesta) => respuesta.ok, () => false).finally(() => { pregunta = null })
  return pregunta
}

/** Falla cuando se sabe que la compu no está. Si está, o si el pedido ya llegó, no termina nunca: manda el pedido. */
async function siNoEsta(yaLlego) {
  if (Date.now() >= caidaHasta) {
    await espera(PACIENCIA)
    if (yaLlego() || await contesta()) return new Promise(() => {})
    caidaHasta = Date.now() + TREGUA
  }
  throw new Error('La compu no contesta')
}

/** Lo de ahora si la compu está; si no, la copia, y si tampoco hay copia, un 504 que lo dice (ver api.ts). */
async function deLaCompu(evento, alLlegar, buscarCopia) {
  const corte = new AbortController()
  let llego = false
  const red = fetch(evento.request.clone(), { signal: corte.signal }).then((respuesta) => {
    // Lo contesta Tailscale cuando la compu está prendida pero Django no. Un 500 es de Django: ese se muestra.
    if ([502, 503, 504].includes(respuesta.status)) throw new Error('Django no contesta')
    caidaHasta = 0
    llego = true
    return alLlegar(respuesta)
  })
  // Aunque se conteste con la copia, el pedido sigue: si llega, la próxima vez ya está lo nuevo.
  evento.waitUntil(red.catch(() => undefined))
  try {
    return await Promise.race([red, siNoEsta(() => llego)])
  } catch {
    // Un pedido colgado ocupa una conexión, y son pocas: cuando la compu volviera, los nuevos no saldrían.
    setTimeout(() => corte.abort(), ESPERA_PREGUNTA)
    return (await buscarCopia()) ?? Response.json(
      { detail: 'No quedó guardado en el teléfono: para verlo hace falta conexión con tu compu.' }, { status: 504 },
    )
  }
}

/** Lo guardado lleva cuándo se guardó: con esa cabecera la app sabe que está viendo la copia, y de cuándo es. */
async function datos(evento) {
  const { url } = evento.request
  const cache = await caches.open(DATOS)
  return deLaCompu(evento, async (respuesta) => {
    // Ya no existe (un viaje borrado): que tampoco reaparezca sin conexión.
    if (respuesta.status === 404) await cache.delete(url)
    return respuesta.ok ? guardar(cache, url, respuesta, { 'X-Periplo-Copia': new Date().toISOString() }) : respuesta
  }, () => cache.match(url))
}

/** El recuadro de unas regiones no cambia: el guardado sirve siempre. Un POST no se puede guardar, así que va como un GET
 *  con el resumen de su cuerpo. */
async function encuadre(evento) {
  const cache = await caches.open(ENCUADRES)
  const resumen = await crypto.subtle.digest('SHA-256', await evento.request.clone().arrayBuffer())
  const cuerpo = [...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, '0')).join('')
  const clave = `${evento.request.url}?cuerpo=${cuerpo}`
  return (await cache.match(clave))
    ?? deLaCompu(evento, (respuesta) => (respuesta.ok ? guardar(cache, clave, respuesta) : respuesta), () => undefined)
}

/** Una imagen tampoco cambia. Las de fotos borradas las saca copia.ts. */
async function imagen(pedido) {
  const cache = await caches.open(IMAGENES)
  const guardada = await cache.match(pedido.url)
  if (guardada) return guardada
  // Con un límite, por lo mismo que en deLaCompu: colgada, ocupa una conexión.
  const respuesta = await fetch(pedido, { signal: AbortSignal.timeout(LIMITE_IMAGEN) })
  return respuesta.ok ? guardar(cache, pedido.url, respuesta) : respuesta
}
