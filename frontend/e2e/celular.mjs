// Recorre la app como se ve en un iPhone 17 (402×681, lo que deja Safari), entrando como entra el celular: la app
// compilada que sirve Django, a través de un proxy que hace de `tailscale serve`. Necesita Django prendido y la app
// recién compilada (npm run build). Solo mira: no guarda nada, y comprueba que desde ahí no se pueda.
//
// Uso: npm run e2e:celular
//   --capturas <carpeta>   guarda un PNG de cada pantalla
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { abrirChrome, comprobar, espera, fallas } from './navegador.mjs'

const { capturas } = parseArgs({ options: { capturas: { type: 'string' } } }).values
if (capturas) mkdirSync(capturas, { recursive: true })

const DJANGO = Number(process.env.PERIPLO_PUERTO ?? 8000)
const ANCHO = 402
const ALTO = 681

// Lo mismo que hace `tailscale serve`: pasa el pedido con su Host y agrega X-Forwarded-Host. Con la compu "apagada" no
// contesta, que es lo que ve el celular: ni un error, solo silencio.
let prendida = true
// Rutas que fallan o tardan: { '/api/logros/': 500 } o { '/api/logros/': 6000 } (ms).
let fallan = {}
let tardan = {}
const proxy = createServer(async (pedido, respuesta) => {
  if (!prendida) return
  const [ruta] = pedido.url.split('?')
  if (fallan[ruta]) return respuesta.writeHead(fallan[ruta]).end()
  if (tardan[ruta]) await espera(tardan[ruta])
  pedido.pipe(request({
    host: '127.0.0.1', port: DJANGO, method: pedido.method, path: pedido.url,
    headers: { ...pedido.headers, 'x-forwarded-host': pedido.headers.host, 'x-forwarded-proto': 'https' },
  }, (r) => {
    respuesta.writeHead(r.statusCode, r.headers)
    r.pipe(respuesta)
  }).on('error', () => respuesta.writeHead(502).end()))
})
await new Promise((listo) => proxy.listen(0, '127.0.0.1', listo))
// Chrome lleva cualquier *.localhost a esta máquina, y lo trata como seguro: el service worker anda sin HTTPS.
const BASE = `http://celular.localhost:${proxy.address().port}`

const { cdp, evaluar, hasta, excepciones, cerrar } = await abrirChrome({ puerto: 9336, ventana: `${ANCHO},${ALTO}` })

const medir = (width, height) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true })
const abrir = async (ruta) => {
  await cdp('Page.navigate', { url: BASE + ruta })
  await espera(200)
  return hasta("document.querySelector('.cargando.listo')")
}
const dedo = (type, x, y) => cdp('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
const tocar = async (x, y) => {
  await dedo('touchStart', x, y)
  await dedo('touchEnd')
}
const centro = (selector) => evaluar(`(() => {
  const caja = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect()
  return { x: caja.x + caja.width / 2, y: caja.y + caja.height / 2 }
})()`)
const tocarEn = async (selector) => {
  const { x, y } = await centro(selector)
  await tocar(x, y)
}
const arrastrar = async (selector, hastaY) => {
  const { x, y } = await centro(selector)
  await dedo('touchStart', x, y)
  for (let paso = 1; paso <= 10; paso++) {
    await dedo('touchMove', x, y + ((hastaY - y) * paso) / 10)
    await espera(16)
  }
  // Quieto antes de soltar: que decida la altura y no el envión.
  await espera(150)
  await dedo('touchEnd')
}
const altoHoja = () => evaluar("Math.round(document.querySelector('.panel').getBoundingClientRect().height)")
const hojaEn = (alto) => hasta(`Math.abs(document.querySelector('.panel').getBoundingClientRect().height - ${alto}) < 2`, 3000)

/** Lo que se sale de la pantalla o se pisa entre lo que flota sobre el mapa. Vacío = todo bien. */
const problemas = () => evaluar(`(() => {
  const se = (e) => e.checkVisibility() && e.getBoundingClientRect().width > 0
  const piezas = [...document.querySelectorAll(
    '.panel, .controles-mapa > *, .lentes, .personajes-tarjeta, .epoca-panel, .rosa, .maplibregl-ctrl',
  )].filter(se)
  const nombre = (e) => e.className.toString().split(' ').slice(0, 2).join('.') || e.tagName
  const cajas = piezas.map((e) => [e, e.getBoundingClientRect()])
  const males = []
  if (document.documentElement.scrollWidth > innerWidth) males.push('la página desborda a ' + document.documentElement.scrollWidth)
  if (document.documentElement.scrollHeight > innerHeight) males.push('la página desborda hacia abajo')
  for (const [e, a] of cajas) {
    if (a.left < 0 || a.top < 0 || a.right > innerWidth + 0.5 || a.bottom > innerHeight + 0.5) males.push(nombre(e) + ' se sale')
    for (const [otra, b] of cajas) {
      if (e === otra || e.contains(otra) || otra.contains(e) || piezas.indexOf(e) > piezas.indexOf(otra)) continue
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) {
        males.push(nombre(e) + ' pisa a ' + nombre(otra))
      }
    }
  }
  return males.join(', ')
})()`)
// Lo ancho que se desplaza adentro del panel no desborda la página, pero tampoco se lee.
const panelDesborda = () => evaluar(`(() => {
  const c = document.querySelector('.panel-contenido')
  return c ? c.scrollWidth - c.clientWidth : 0
})()`)
const nadaSeRompe = async (donde) => {
  // Que termine de subir o bajar la hoja: mientras se arma un mapa, la animación puede tardar más de lo que dura.
  await espera(100)
  await hasta("document.querySelector('.panel').getAnimations().length === 0", 5000)
  const males = await problemas()
  comprobar(`${donde}: nada se sale ni se pisa`, males === '', males)
  const sobra = await panelDesborda()
  if (sobra > 0) comprobar(`${donde}: el panel no se desplaza a lo ancho`, false, `sobran ${sobra} px`)
  if (capturas) {
    const { result } = await cdp('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(capturas, `${donde.replaceAll(/[^\p{L}\p{N}]+/gu, '-')}.png`), Buffer.from(result.data, 'base64'))
  }
}
const EDITAR = 'Guardar|Escribir|Editar|Marcar|Listo|Subir|Borrar|Quitar|Sumar|Viaje|Fui|Viví acá|Quiero ir|No fui'
const sinEditar = async (donde) => {
  const sobran = await evaluar(`[...document.querySelectorAll('.panel-contenido button, .panel-contenido input:not([name=tema]), .panel-contenido textarea, .panel-contenido select')]
    .filter((e) => e.tagName !== 'BUTTON' || /^(\\+ ?)?(${EDITAR})\\b/.test(e.textContent.trim()) || e.classList.contains('icono'))
    .map((e) => e.textContent.trim() || e.tagName).join(', ')`)
  comprobar(`${donde}: no hay nada para editar`, sobran === '', sobran)
}
const pedir = (metodo, ruta, cuerpo) => evaluar(`fetch(${JSON.stringify(ruta)}, {
  method: '${metodo}', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(cuerpo)},
}).then((r) => r.status)`)

try {
  await medir(ANCHO, ALTO)
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true })

  const cargo = await abrir('/')
  comprobar('la app compilada carga desde Django', cargo, 'falta npm run build, o Django no está prendido')
  if (!cargo) throw new Error('sin la app no hay qué mirar')
  comprobar('arranca con la hoja cerrada', await hojaEn(56), `mide ${await altoHoja()}`)
  const pais = await evaluar(`fetch('/api/estadisticas/').then((r) => r.json())
    .then(({ paises }) => [...paises].sort((a, b) => b.provincias_visitadas - a.provincias_visitadas)[0]?.codigo ?? null)`)
  let enElPais = null
  if (pais) {
    const limites = await evaluar(`fetch('/api/encuadre/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codigos: ['${pais}'] }),
    }).then((r) => r.json()).then((r) => r.limites)`)
    comprobar('desde el celular se puede pedir el encuadre', Array.isArray(limites))
    enElPais = `(() => {
      const [, lat, lon] = location.hash.slice(1).split('/').map(Number)
      const [oeste, sur, este, norte] = ${JSON.stringify(limites)}
      return lon > oeste && lon < este && lat > sur && lat < norte
    })()`
    comprobar(`el mapa arranca en ${pais} y no en el Atlántico`, await hasta(enElPais, 8000), await evaluar('location.hash'))
  }
  await nadaSeRompe('cerrada')
  comprobar('no están el zoom, la escala ni la rosa', await evaluar(
    "[...document.querySelectorAll('.maplibregl-ctrl-group, .maplibregl-ctrl-scale, .rosa')].every((e) => !e.checkVisibility())"))
  const chips = await evaluar(`[...document.querySelectorAll('.controles-mapa .chip')].filter((e) => e.checkVisibility())
    .map((e) => { const { top, height } = e.getBoundingClientRect(); return { top, height } })`)
  comprobar('los chips van en una fila y se tocan bien', chips.length >= 2 && chips.every((c) => c.top === chips[0].top && c.height >= 44),
    JSON.stringify(chips))

  for (const [nombre, selector] of [['Vista', '.lentes-chip:not(.personajes-chip) summary'], ['Personajes', '.personajes-chip summary']]) {
    if (!(await evaluar(`Boolean(document.querySelector('${selector}'))`))) continue
    await tocarEn(selector)
    await nadaSeRompe(`con ${nombre} abierto`)
    if (nombre === 'Vista') comprobar('la leyenda está adentro de Vista', await evaluar("document.querySelector('.lentes .leyenda')?.checkVisibility()"))
    await tocarEn(selector)
  }
  if (await evaluar("Boolean(document.querySelector('.repeticion-cerrada'))")) {
    await tocarEn('.repeticion-cerrada button')
    await hasta("document.querySelector('.repeticion.tarjeta-control')", 3000)
    await nadaSeRompe('con Mi periplo abierto')
    await evaluar("document.querySelector('.repeticion .epoca-plegar').click()")
  }

  // La hoja: tocar una región la abre a la mitad, y la manija la lleva entre las tres alturas.
  const media = Math.round(ALTO / 2)
  const entera = ALTO - 44
  await tocar(ANCHO / 2, 240)
  comprobar('tocar el mapa abre la ficha a media altura', await hasta("new URLSearchParams(location.search).has('region')", 5000) && await hojaEn(media))
  comprobar('los chips se van', await evaluar("[...document.querySelectorAll('.controles-mapa .chip')].every((e) => !e.checkVisibility())"))
  comprobar('sin globos abiertos sobre el mapa', await evaluar("!document.querySelector('.maplibregl-popup')"))
  await hasta("document.querySelector('.panel h2')", 5000)
  await nadaSeRompe('ficha a media altura')
  await sinEditar('la ficha')
  await tocarEn('.hoja-manija')
  comprobar('un toque en la manija la agranda', await hojaEn(entera), `mide ${await altoHoja()}`)
  await nadaSeRompe('ficha entera')
  await arrastrar('.hoja-manija', media)
  comprobar('arrastrarla hacia abajo la achica', await hojaEn(media), `mide ${await altoHoja()}`)
  await arrastrar('.hoja-manija', 60)
  comprobar('y hacia arriba la agranda', await hojaEn(entera), `mide ${await altoHoja()}`)
  await arrastrar('.hoja-manija', ALTO - 20)
  comprobar('hasta abajo la cierra', await hojaEn(56), `mide ${await altoHoja()}`)
  await arrastrar('.desplegar-panel', ALTO - 200)
  comprobar('y desde ahí se sube con el dedo', await hojaEn(media), `mide ${await altoHoja()}`)

  for (const pestania of ['viajes', 'logros', 'fichas', 'numeros']) {
    await tocarEn(`#pestania-${pestania}`)
    await hasta(`document.querySelector('#pestania-${pestania}.activa')`, 2000)
    await nadaSeRompe(`pestaña ${pestania}`)
    await sinEditar(`la pestaña ${pestania}`)
  }
  comprobar('en Logros no se abre la vitrina', await evaluar("!document.querySelector('.vitrina')"))
  await tocarEn('.hoja-cerrar')
  comprobar('la × la cierra', await hojaEn(56))

  const viaje = await evaluar("fetch('/api/viajes/').then((r) => r.json()).then((v) => v.find((x) => x.visitas.length > 0) ?? null)")
  if (viaje) {
    await abrir(`/?viaje=${viaje.id}`)
    comprobar('un viaje se lee', await hasta(`document.querySelector('.panel h2')?.textContent === ${JSON.stringify(viaje.nombre)}`, 5000))
    await nadaSeRompe('viaje')
    await sinEditar('el viaje')
    comprobar('desde el celular no se puede escribir', await pedir('PATCH', `/api/viajes/${viaje.id}/`, '{}') === 403)
  }
  comprobar('ni entrar al admin', await evaluar("fetch('/admin/').then((r) => r.status)") === 403)
  await abrir('/?viaje=nuevo')
  await sinEditar('el enlace a un viaje nuevo')

  const anios = await evaluar("fetch('/api/historia/').then((r) => r.json())")
  if (anios?.length) {
    await abrir(`/?anio=${anios[anios.length - 2]}`)
    await hasta("document.querySelector('.epoca-panel')", 5000)
    await nadaSeRompe('un año')
    await tocarEn('.epoca-panel summary')
    await nadaSeRompe('un año con sus entidades')
  }

  // Los cinco temas: cambia la letra y el ancho de todo.
  await abrir('/?region=DE-NI')
  await hasta("document.querySelector('.panel h2')", 5000)
  // Que llegue a la región: el mapa del tema nuevo arranca donde quedó el anterior.
  await hasta("Number(location.hash.slice(1).split('/')[0]) > 3", 8000)
  for (const tema of ['orbita', 'consola', 'cristal', 'matriz', 'atlas']) {
    await evaluar(`document.querySelector('.selector-tema input[value="${tema}"]').click()`)
    await hasta(`document.documentElement.dataset.tema === '${tema}' && document.querySelector('.cargando.listo')`)
    await nadaSeRompe(`ficha en ${tema}`)
    await evaluar("document.querySelector('.hoja-cerrar').click()")
    await nadaSeRompe(`cerrada en ${tema}`)
    await evaluar("document.querySelector('.desplegar-panel').click()")
  }

  // Otros tamaños: un celular más chico, la app instalada (sin las barras de Safari), acostado y una tableta.
  for (const [ancho, alto] of [[360, 640], [402, 874], [640, 900]]) {
    await medir(ancho, alto)
    await nadaSeRompe(`ficha a ${ancho}×${alto}`)
  }
  for (const [ancho, alto] of [[874, 402], [768, 1024]]) {
    await medir(ancho, alto)
    await espera(300)
    comprobar(`a ${ancho}×${alto} la página no desborda`, await evaluar('document.documentElement.scrollWidth <= innerWidth'))
    comprobar(`a ${ancho}×${alto} el panel es el de siempre`, await evaluar("document.querySelector('.panel').offsetWidth") === 344)
  }
  await medir(ANCHO, ALTO)

  // La copia para verla sin conexión dice la verdad: si algo no se guardó, no dice que está guardada.
  const copiaDice = (texto, ms = 30000) => hasta(`document.querySelector('.estado-copia')?.textContent.startsWith('${texto}')`, ms)
  const loQueDice = () => evaluar("document.querySelector('.estado-copia')?.textContent ?? 'nada'")
  const ficha = '/?region=DE-NI'
  fallan = { '/api/marcas/': 500 }
  await abrir(ficha)
  comprobar('si algo no se pudo guardar, lo dice', await copiaDice('No se pudo guardar todo'), await loQueDice())
  fallan = {}
  // Sin lugar en el teléfono no se guarda nada, pero lo que contesta la compu se ve igual.
  await cdp('Storage.overrideQuotaForOrigin', { origin: BASE, quotaSize: 1 })
  await abrir(ficha)
  comprobar('sin lugar en el teléfono también lo dice', await copiaDice('No hay lugar'), await loQueDice())
  comprobar('y la app se ve igual', await evaluar("Boolean(document.querySelector('.panel h2')) && !document.querySelector('.error')"))
  await cdp('Storage.overrideQuotaForOrigin', { origin: BASE })
  // Una foto que se borró en la compu no queda en el teléfono.
  const borrada = '/media/fotos/miniaturas/borrada-en-la-compu.jpg'
  await evaluar(`caches.open('periplo-imagenes').then((c) => c.put('${borrada}', new Response('x')))`)
  await abrir(ficha)
  comprobar('se guarda para verlo sin conexión', await copiaDice('Guardado', 60000), await loQueDice())
  comprobar('lo borrado en la compu se va del teléfono', await evaluar(`caches.match('${borrada}').then((r) => r === undefined)`))
  // Que un pedido tarde no quiere decir que la compu esté apagada.
  tardan = { '/api/logros/': 7000 }
  await abrir(ficha)
  await espera(6000)
  comprobar('un pedido lento no es estar sin conexión', !(await loQueDice()).startsWith('Sin conexión'), await loQueDice())
  tardan = {}

  // La compu se apaga: la app abre igual, con lo de la última vez.
  prendida = false
  proxy.closeAllConnections()
  comprobar('con la compu apagada abre igual', await abrir('/'))
  // Antes de lo que tarda el service worker en darse cuenta de que la compu no está.
  if (enElPais) comprobar('y arranca donde la última vez, sin esperar los datos', await hasta(enElPais, 2500), await evaluar('location.hash'))
  await abrir(viaje ? `/?viaje=${viaje.id}` : '/?region=ARG')
  comprobar('muestra lo guardado', await hasta(viaje ? `document.querySelector('.panel h2')?.textContent === ${JSON.stringify(viaje.nombre)}`
    : "document.querySelector('.panel h2')", 10000))
  comprobar('y avisa de cuándo es', await copiaDice('Sin conexión', 10000))
  await nadaSeRompe('sin conexión')
  if (viaje) {
    await abrir(`/?region=${viaje.visitas[0].region}`)
    comprobar('las fichas también', await hasta(`document.querySelector('.panel h2')?.textContent === ${JSON.stringify(viaje.visitas[0].region_nombre)}`, 10000))
    comprobar('y el mapa se acerca', await hasta("Number(location.hash.slice(1).split('/')[0]) > 3", 8000), await evaluar('location.hash'))
  }
  // Un lugar que no visité no está en la copia: se dice enseguida, en vez de quedar cargando.
  await abrir('/?region=JPN')
  comprobar('lo que no está guardado lo dice enseguida', await hasta("document.querySelector('#pestania-contenido')?.textContent.includes('No quedó guardado')", 10000),
    await evaluar("document.querySelector('#pestania-contenido')?.textContent"))
  comprobar('y sigue avisando que no hay conexión', await copiaDice('Sin conexión', 1000))
  // La compu vuelve con la app abierta: se actualiza sola. Antes, el navegador busca una versión nueva del service worker
  // y queda esperando a la compu apagada: eso no la tiene que trabar.
  await evaluar("void navigator.serviceWorker.register('/sw.js').catch(() => undefined)")
  await abrir('/?region=JPN')
  await espera(3000)
  prendida = true
  comprobar('cuando la compu vuelve, se actualiza sola', await hasta(
    "!document.querySelector('.estado-copia')?.textContent.startsWith('Sin conexión') && document.querySelector('.panel h2')?.textContent === 'Japón'", 60000,
  ), await loQueDice())

  comprobar('sin excepciones en la página', excepciones.length === 0, excepciones.slice(0, 3).join(' | '))
} catch (error) {
  comprobar(`el recorrido se cortó: ${error.message}`, false)
} finally {
  await cerrar()
  proxy.closeAllConnections()
  proxy.close()
}

process.exit(fallas() ? 1 : 0)
