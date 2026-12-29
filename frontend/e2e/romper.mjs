// Rompe la app a propósito en un Chrome sin ventana y mira si lo que falla queda contenido: la API caída o con otra
// forma, archivos que no bajan, sin WebGL, datos viejos en el navegador, datos que cambian mientras se los mira.
// Lo usa el agente rompe-pantallas (.claude/agents/). Necesita los dos servidores prendidos.
// No guarda nada: todo pedido que escribe se contesta acá, sin llegar a Django.
//
// Uso, desde frontend/:
//   node e2e/romper.mjs                              todos los escenarios
//   node e2e/romper.mjs sinWebgl repeticionSeAcorta  solo esos
//   --capturas <carpeta>                             guarda un PNG de cada uno
//   --escenarios <archivo.mjs>                       corre los de su `export default { nombre: escenario }`; para sumar
//                                                    alguno de los de siempre, nombrarlos a todos
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const BASE = process.env.PERIPLO_URL ?? 'http://localhost:5173'
const CHROMES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

const json = (cuerpo, status = 200) => ({ status, tipo: 'application/json', cuerpo: JSON.stringify(cuerpo) })
// Lo que contesta Vite con Django apagado.
const CAIDO = { status: 500, tipo: 'text/plain', cuerpo: '' }
const FICHA = json({ texto: 'uno', actualizada: '2026-01-01T00:00:00Z' })
const VIAJE = {
  id: 999999, nombre: 'x', estado: 'hecho', fecha_inicio: null, fecha_fin: null, notas: '', notion_id: null, visitas: [],
}
const VISITA = {
  id: 1, viaje: 1, region: 'AR-A', region_nombre: 'Salta', region_nivel: 'provincia', region_ancestros: ['ARG'],
  realizada: true, desde_notion: false,
}
// Se prende cuando el mapa de la pantalla ya cargó, para que falten solo las de la lámina.
let cortarFronteras = false
const momento = (regiones) => ({ regiones, paises: 1, provincias: 0 })

/**
 * Un escenario:
 * - url: qué se abre (por defecto '/').
 * - guardado: lo que ya había en localStorage, { clave: texto }.
 * - antes: código que corre en la página antes que el suyo.
 * - responder({ ruta, metodo, vez }): 'cortar', 'colgar' (no contesta nunca), una respuesta { status, tipo, cuerpo, demora? (ms) } o undefined para
 *   dejarlo pasar.
 *   `vez` cuenta los pedidos a esa ruta con ese método, desde 0.
 * - hacer({ evaluar, hasta, click, boton, escribir }): lo que se toca después de cargar. `boton` clickea por su texto.
 * - esperar: expresión que tiene que cumplirse en la página; si no, es una falla.
 * - nunca: expresión que no se tiene que cumplir en ningún momento, para lo malo que dura un instante.
 * - sinWebgl: true para abrirlo en un Chrome sin WebGL.
 * - appEntera: true si lo esperado es la pantalla de la app entera ("Se nos cayó el mundo").
 * - sinApp: true si lo esperado es la pantalla que trae index.html, porque la app no llega a arrancar.
 * - excepcion: el texto de una excepción que se provoca a propósito, para no contarla como falla.
 */
const ESCENARIOS = {
  normal: { esperar: "document.querySelector('.controles-mapa')" },
  apiCaida: {
    url: '/?pestania=fichas', responder: ({ ruta }) => (ruta.startsWith('/api/') ? 'cortar' : undefined),
    esperar: "document.querySelector('.aviso-datos')?.textContent.includes('no responde')",
  },
  apiConHtml: {
    url: '/?pestania=fichas',
    responder: ({ ruta }) => (ruta.startsWith('/api/') ? { status: 200, tipo: 'text/html', cuerpo: '<!doctype html>' } : undefined),
    esperar: "document.querySelector('.aviso-datos')",
  },
  sinFronteras: {
    responder: ({ ruta }) => (ruta.startsWith('/geo/') ? { status: 404, tipo: 'text/plain', cuerpo: '' } : undefined),
    esperar: "document.querySelector('.fallo-aviso')",
  },
  sinWebgl: { sinWebgl: true, esperar: "document.querySelector('.app > .fallo-zona') && document.querySelector('.panel')" },
  vitrinaNoBaja: {
    url: '/?pestania=logros', responder: ({ ruta }) => (ruta.includes('/components/Vitrina.tsx') ? 'cortar' : undefined),
    esperar: "document.querySelector('.mapa > .fallo-zona') && document.querySelector('.panel .logros')",
  },
  numerosIncompletos: {
    url: '/?pestania=numeros',
    responder: ({ ruta }) => (ruta === '/api/estadisticas/' ? json({ paises_visitados: 1 }) : undefined),
    esperar: "document.querySelector('.panel .error button') && document.querySelector('.controles-mapa')",
  },
  logrosConOtraForma: {
    url: '/?pestania=logros', responder: ({ ruta }) => (ruta === '/api/logros/' ? json({}) : undefined),
    esperar: "[...document.querySelectorAll('.panel .error')].some((e) => e.textContent.includes('los logros')) && document.querySelector('.controles-mapa')",
  },
  // La forma de afuera es buena y lo de adentro no: se escapa del control de api.ts y prueba la última red.
  basuraAdentro: { responder: ({ ruta }) => (ruta === '/api/fichas/' ? json([null]) : undefined), appEntera: true },
  // La app no llega a existir: queda la pantalla que trae index.html.
  noBajaLaApp: { sinApp: true, responder: ({ ruta }) => (ruta === '/src/App.tsx' ? 'cortar' : undefined) },
  noTerminaDeBajar: { sinApp: true, responder: ({ ruta }) => (ruta === '/src/App.tsx' ? 'colgar' : undefined) },
  seRompeElTema: {
    sinApp: true, excepcion: 'tema roto',
    antes: "CSSStyleDeclaration.prototype.setProperty = () => { throw new Error('tema roto') }",
  },
  errorSuelto: {
    excepcion: 'suelto',
    hacer: async ({ evaluar, hasta }) => {
      await hasta("document.querySelector('.cargando.listo')")
      await evaluar("setTimeout(() => { throw new Error('suelto') })")
    },
    esperar: "document.querySelector('.aviso-flotante')?.textContent.includes('no sabemos qué') && document.querySelector('.controles-mapa')",
  },
  promesaSuelta: {
    excepcion: 'suelto',
    hacer: async ({ evaluar, hasta }) => {
      await hasta("document.querySelector('.cargando.listo')")
      await evaluar("void Promise.reject(new Error('suelto'))")
    },
    esperar: "document.querySelector('.aviso-flotante')?.textContent.includes('no sabemos qué')",
  },
  servidorDescompuesto: {
    responder: ({ ruta }) => (ruta.startsWith('/api/') ? json({ detail: 'El servidor falló al responder.' }, 500) : undefined),
    esperar: "document.querySelector('.aviso-datos')?.textContent.includes('se descompuso')",
  },
  sinCopiaEnElCelular: {
    responder: ({ ruta }) => (ruta.startsWith('/api/') ? json({ detail: 'No quedó guardado en el teléfono.' }, 504) : undefined),
    esperar: "document.querySelector('.aviso-datos')?.textContent.includes('durmiendo')",
  },
  epocaIncompleta: {
    url: '/?anio=1800',
    responder: ({ ruta }) => (ruta === '/api/historia/' ? json([1500, 1800]) : ruta === '/api/historia/1800/' ? json({ anio: 1800 }) : undefined),
    esperar: "document.querySelector('.aviso-datos') && document.querySelector('.epoca-selector') && document.querySelector('.cargando.listo')",
  },
  logrosCaidos: {
    url: '/?pestania=logros', responder: ({ ruta }) => (ruta === '/api/logros/' ? CAIDO : undefined),
    esperar: "document.querySelector('.panel .error button') && !document.querySelector('.panel').textContent.includes('Cargando')",
  },
  reintentarVuelveAPedir: {
    url: '/?pestania=numeros',
    responder: ({ ruta, vez }) => (ruta === '/api/estadisticas/' && vez === 0 ? json({ continentes: [], paises: [null] }) : undefined),
    hacer: ({ boton }) => boton('Reintentar'),
    esperar: "document.querySelector('.estadisticas')",
  },
  exportarSinFronteras: {
    responder: ({ ruta }) => (cortarFronteras && ruta.startsWith('/geo/') ? { status: 404, tipo: 'text/plain', cuerpo: '' } : undefined),
    hacer: async ({ click, hasta }) => {
      await hasta("document.querySelector('.cargando.listo')")
      cortarFronteras = true
      await click('.exportar-boton:not(:disabled)')
    },
    esperar: "document.querySelector('.exportar .error')?.textContent.includes('fronteras') && !document.querySelector('.exportar img')",
  },
  exportarSinEncuadre: {
    url: '/?viaje=1',
    responder: ({ ruta }) => (ruta === '/api/encuadre/' ? CAIDO : ruta === '/api/viajes/' ? json([{ ...VIAJE, id: 1, visitas: [VISITA] }]) : undefined),
    hacer: ({ click }) => click('.exportar-boton:not(:disabled)'),
    esperar: "document.querySelector('.exportar .error')?.textContent.includes('No se pudo encuadrar')",
  },
  mapaSinPlaca: {
    hacer: async ({ hasta, evaluar }) => {
      await hasta("document.querySelector('.cargando.listo')")
      await evaluar("document.querySelector('.maplibregl-canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    },
    esperar: "document.querySelector('.fallo-aviso')?.textContent.includes('placa de video')",
  },
  borradorDeViajeRoto: {
    url: '/?viaje=nuevo', guardado: { 'periplo.borrador.viaje.nuevo': '{"nombre":"x","fecha_inicio":20240101}' },
    esperar: "document.querySelector('.panel .formulario')",
  },
  borradorDeFichaRoto: {
    url: '/?region=ARG', guardado: { 'periplo.borrador.ficha.ARG': '{"a":1}' },
    esperar: "document.querySelector('.panel h2')",
  },
  vistosRotos: {
    url: '/?pestania=logros', guardado: { 'periplo.vitrina.vistos': '{"continentes":5}' },
    esperar: "document.querySelector('.vitrina')",
  },
  enlaceViejo: { url: '/?region=NOEXISTE&viaje=999999&logro=nada', esperar: "document.querySelector('.panel .volver')" },
  // Un viaje cambia mientras se mira "Mi periplo" y la repetición se queda sin la parada en la que estaba.
  repeticionSeAcorta: {
    url: '/?viaje=nuevo',
    responder: ({ ruta, metodo, vez }) => {
      if (ruta === '/api/repeticion/') {
        const pasos = [1, 2, 3].map((viaje) => ({
          viaje, nombre: `Viaje ${viaje}`, fecha_inicio: `2024-01-0${viaje}`, fecha_fin: null, ...momento({ ARG: 'visitada' }),
        }))
        return json({ inicio: momento({ ARG: 'visitada' }), pasos: vez === 0 ? pasos : [] })
      }
      if (ruta === '/api/viajes/' && metodo === 'POST') {
        return json(VIAJE, 201)
      }
    },
    hacer: async ({ hasta, click, escribir }) => {
      await click('.repeticion button')
      await click('.repeticion [aria-label="Pausar"]')
      for (let i = 0; i < 3; i++) await click('.repeticion [aria-label="Viaje siguiente"]')
      await escribir('.formulario input', 'x')
      await click('.formulario button[type="submit"]')
      await hasta("!document.querySelector('.formulario')")
    },
    esperar: "document.querySelector('.panel') && !document.querySelector('.formulario')",
  },
  // Guardar tarda, y mientras tanto se sigue usando la app.
  fichaSeSigueEscribiendo: {
    url: '/?region=ARG', responder: ({ metodo }) => (metodo === 'PUT' ? { ...FICHA, demora: 1000 } : undefined),
    hacer: async ({ boton, escribir }) => {
      await boton('Escribir')
      await escribir('.formulario textarea', 'uno')
      await boton('Guardar')
      await escribir('.formulario textarea', 'uno y dos')
      await espera(2500)
    },
    esperar: "document.querySelector('.formulario textarea')?.value === 'uno y dos' && localStorage.getItem('periplo.borrador.ficha.ARG').includes('uno y dos')",
  },
  fichaCambioEnOtroLado: {
    url: '/?region=ARG',
    responder: ({ metodo, vez }) => (metodo !== 'PUT' ? undefined : vez === 0 ? json({ detail: 'La ficha ahora dice "otra cosa".' }, 409) : FICHA),
    hacer: async ({ boton, escribir, click }) => {
      await boton('Escribir')
      await escribir('.formulario textarea', 'uno')
      await boton('Guardar')
      await click('.confirmacion[open] .peligro')
    },
    esperar: "!document.querySelector('.formulario') && localStorage.getItem('periplo.borrador.ficha.ARG') === null",
  },
  fichaCancelarPregunta: {
    url: '/?region=ARG',
    hacer: async ({ boton, escribir }) => {
      await boton('Escribir')
      await escribir('.formulario textarea', 'una hora de texto')
      await boton('Cancelar')
    },
    esperar: "document.querySelector('.confirmacion[open]') && document.querySelector('.formulario textarea').value === 'una hora de texto'",
  },
  fallaDespuesDeSalir: {
    url: '/?region=ARG', responder: ({ metodo }) => (metodo === 'PUT' ? { ...CAIDO, demora: 800 } : undefined),
    hacer: async ({ boton, click }) => {
      await boton('Viví acá')
      await click('.volver')
    },
    esperar: "document.querySelector('.aviso-flotante')?.textContent.includes('no responde')",
  },
  viajeNuevoUnaSolaVez: {
    url: '/?viaje=nuevo',
    responder: ({ metodo, ruta, vez }) => (metodo !== 'POST' || ruta !== '/api/viajes/' ? undefined
      : vez === 0 ? { ...json({ ...VIAJE, nombre: 'Japón' }, 201), demora: 1200 } : json({ detail: 'REPETIDO' }, 500)),
    hacer: async ({ boton, escribir, click, hasta }) => {
      await escribir('.formulario input', 'Japón')
      await boton('Crear viaje')
      if (!await hasta("document.querySelector('.formulario fieldset:disabled')", 500)) throw new Error('el formulario no se bloqueó')
      // Irse y volver a abrirlo mientras se guarda: después tiene que quedar vacío.
      await click('.volver')
      await boton('+ Viaje')
      await click('.formulario [type="submit"]')
      await hasta("document.querySelector('.formulario fieldset:not(:disabled)')")
    },
    esperar: "document.querySelector('.formulario input').value === '' && !document.getElementById('root').textContent.includes('REPETIDO')",
  },
  marcarPreguntaAntesDePerder: {
    url: '/?viaje=1#1.5/10/-20',
    responder: ({ ruta }) => (ruta === '/api/viajes/' ? json([{ ...VIAJE, id: 1, visitas: [{ ...VISITA, region: 'ARG', region_nombre: 'Argentina', region_nivel: 'pais', region_ancestros: [] }] }]) : undefined),
    hacer: async ({ boton, hasta, evaluar }) => {
      await hasta("document.querySelector('.cargando.listo')")
      await boton('Marcar en el mapa')
      await espera(1500)
      await evaluar(`(() => {
        const mapa = window.__mapaPeriplo
        const lngLat = mapa.getCenter().constructor.convert([-65, -34])
        mapa.fire('click', { point: mapa.project(lngLat), lngLat })
      })()`)
    },
    esperar: "document.querySelector('.confirmacion[open]')?.textContent.includes('Se pierde que fuiste')",
  },
  fechaImposible: {
    url: '/?viaje=nuevo', responder: ({ metodo, ruta }) => (metodo === 'POST' && ruta === '/api/viajes/' ? json(VIAJE, 201) : undefined),
    hacer: async ({ evaluar, escribir }) => {
      await escribir('.formulario input', 'Japón')
      await escribir('.campo-fecha input', '31/02/2024')
      await evaluar("document.querySelector('.formulario').requestSubmit()")
      await espera(800)
    },
    esperar: "document.querySelector('.campo-fecha input')?.value === '31/02/2024'",
  },
  fotosCaidasAlBorrarViaje: {
    url: '/?viaje=1',
    responder: ({ ruta }) => (ruta === '/api/fotos/' ? CAIDO : ruta === '/api/viajes/' ? json([{ ...VIAJE, id: 1 }]) : undefined),
    hacer: ({ boton }) => boton('Borrar'),
    esperar: "/foto/.test(document.querySelector('.confirmacion[open]')?.textContent) && !document.querySelector('.panel').textContent.includes('Sin fotos')",
  },
}

// La pantalla de arranque, de borde a borde: que esté en la página no alcanza, puede haber quedado abajo de todo.
const TAPA_TODO = `(() => {
  const caja = document.getElementById('no-arranca')?.getBoundingClientRect()
  return caja?.top === 0 && caja.left === 0 && caja.width === innerWidth && caja.height === innerHeight
})()`

// Mensajes del navegador, de React o de las librerías: no tienen que verse fuera del "Detalle técnico".
const EN_CRUDO = 'Failed to fetch|Unexpected token|Cannot read|is not a function|is not valid JSON|undefined|is required to|matches the given|La API respondió'

async function abrirChrome(ruta, sinWebgl, puerto) {
  const perfil = mkdtempSync(join(tmpdir(), 'periplo-romper-'))
  const chrome = spawn(ruta, [
    '--headless=new', `--remote-debugging-port=${puerto}`, `--user-data-dir=${perfil}`, '--window-size=1400,900',
    ...(sinWebgl ? ['--disable-gpu', '--disable-3d-apis']
      : process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist']
        : process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []),
    '--no-first-run', '--disable-extensions', 'about:blank',
  ], { stdio: 'ignore' })
  const cerrar = async () => {
    chrome.kill()
    await espera(500)
    try { rmSync(perfil, { recursive: true, force: true }) } catch { /* Chrome todavía lo tiene tomado */ }
  }
  let direccion
  for (let i = 0; i < 80 && !direccion; i++) {
    try {
      const pestanas = await (await fetch(`http://127.0.0.1:${puerto}/json`)).json()
      direccion = pestanas.find((t) => t.type === 'page')?.webSocketDebuggerUrl
    } catch { /* todavía no levantó */ }
    if (!direccion) await espera(250)
  }
  if (!direccion) {
    await cerrar()
    throw new Error('Chrome no levantó')
  }
  const ws = new WebSocket(direccion)
  await new Promise((r) => { ws.onopen = r })
  let ultimo = 0
  const pendientes = new Map()
  const oyentes = {}
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    if (m.id) {
      pendientes.get(m.id)?.(m)
      pendientes.delete(m.id)
    } else oyentes[m.method]?.(m.params)
  }
  const cdp = (method, params = {}) => new Promise((r) => {
    pendientes.set(++ultimo, r)
    ws.send(JSON.stringify({ id: ultimo, method, params }))
  })
  for (const dominio of ['Page', 'Runtime']) await cdp(`${dominio}.enable`)
  await cdp('Fetch.enable', { patterns: [{ urlPattern: `${BASE}/*` }] })
  return { cdp, oyentes, cerrar }
}

/** Corre un escenario y devuelve qué salió mal; vacío si todo quedó contenido. */
async function correr({ cdp, oyentes }, nombre, escenario, capturas) {
  const { url = '/', guardado = {}, responder = () => undefined, hacer, esperar, nunca, appEntera = false, sinApp = false, excepcion, antes = '' } = escenario
  const evaluar = async (expression) => {
    const { result } = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (result?.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? 'falló en la página')
    return result?.result?.value
  }
  const hasta = async (expression, ms = 15000) => {
    for (const fin = Date.now() + ms; Date.now() < fin; await espera(50)) {
      if (await evaluar(`Boolean(${expression})`).catch(() => false)) return true
    }
    return false
  }
  const click = async (selector) => {
    const donde = `document.querySelector(${JSON.stringify(selector)})`
    if (!await hasta(donde)) throw new Error(`no apareció ${selector}`)
    await evaluar(`${donde}.click()`)
    await espera(100)
  }

  const boton = async (texto) => {
    const donde = `[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(texto)})`
    if (!await hasta(donde)) throw new Error(`no apareció el botón "${texto}"`)
    await evaluar(`${donde}.click()`)
    await espera(100)
  }
  // React solo se entera de lo escrito si el valor se pone con el setter del navegador.
  const escribir = async (selector, texto) => {
    const donde = `document.querySelector(${JSON.stringify(selector)})`
    if (!await hasta(donde)) throw new Error(`no apareció ${selector}`)
    await evaluar(`(() => {
      const campo = ${donde}
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo), 'value').set.call(campo, ${JSON.stringify(texto)})
      campo.dispatchEvent(new Event('input', { bubbles: true }))
    })()`)
  }

  const excepciones = []
  const veces = new Map()
  oyentes['Runtime.exceptionThrown'] = ({ exceptionDetails: d }) => excepciones.push(d.exception?.description ?? d.text)
  oyentes['Fetch.requestPaused'] = ({ requestId, request }) => {
    const ruta = new URL(request.url).pathname
    const metodo = request.method
    const clave = `${metodo} ${ruta}`
    const vez = veces.get(clave) ?? 0
    veces.set(clave, vez + 1)
    const escribe = ruta.startsWith('/api/') && !['GET', 'HEAD'].includes(metodo) && ruta !== '/api/encuadre/'
    const respuesta = responder({ ruta, metodo, vez }) ?? (escribe ? json({ detail: 'Simulado: no se guarda.' }, 403) : undefined)
    if (respuesta === undefined) return void cdp('Fetch.continueRequest', { requestId })
    if (respuesta === 'colgar') return
    if (respuesta === 'cortar') return void cdp('Fetch.failRequest', { requestId, errorReason: 'ConnectionRefused' })
    void espera(respuesta.demora ?? 0).then(() => cdp('Fetch.fulfillRequest', {
      requestId, responseCode: respuesta.status, body: Buffer.from(respuesta.cuerpo).toString('base64'),
      responseHeaders: [{ name: 'Content-Type', value: respuesta.tipo }],
    }))
  }

  await cdp('Page.navigate', { url: 'about:blank' })
  const { result: { identifier } } = await cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `if (location.origin === ${JSON.stringify(new URL(BASE).origin)}) {
      localStorage.clear()
      for (const [clave, texto] of Object.entries(${JSON.stringify(guardado)})) localStorage.setItem(clave, texto)
      ${antes}
    }`,
  })
  const problemas = []
  try {
    await cdp('Page.navigate', { url: BASE + url })
    if (sinApp) {
      // Más que ESPERA_ARRANQUE (src/pantallas/generar.tsx), por si el archivo ni falla ni llega.
      if (!await hasta(TAPA_TODO, 25000)) problemas.push('no apareció la pantalla de arranque')
    } else if (!await hasta("document.querySelector('#root > *')")) problemas.push('la página quedó en blanco')
    if (nunca) {
      await evaluar(`(() => {
        window.__pasoAlgo = false
        const mirar = () => { try { if (${nunca}) window.__pasoAlgo = true } catch { /* todavía no está */ } }
        mirar()
        new MutationObserver(mirar).observe(document, { subtree: true, childList: true, characterData: true, attributes: true })
      })()`)
    }
    if (hacer) await hacer({ evaluar, hasta, click, boton, escribir })
    if (esperar && !await hasta(esperar)) problemas.push(`no se cumplió: ${esperar}`)
    if (appEntera && !await hasta("document.querySelector('#root .fallo-pagina')")) problemas.push('no apareció la pantalla de la app entera')
    await espera(1500) // que se vea si algo se rompe un poco después
    if (nunca && await evaluar('window.__pasoAlgo')) problemas.push(`pasó lo que no tenía que pasar: ${nunca}`)
    const vista = await evaluar(`(() => {
      const copia = document.getElementById(${sinApp} ? 'no-arranca' : 'root')?.cloneNode(true)
      copia?.querySelectorAll('details').forEach((d) => d.closest('.fallo, .fallo-pagina') && d.remove())
      // Lo escrito en los campos también se ve, y no es parte del texto.
      copia?.append(...[...document.querySelectorAll('input, textarea')].map((campo) => ' ' + campo.value + ' '))
      return {
        vacia: !copia?.textContent.trim(),
        entera: document.querySelector('#root .fallo-pagina')?.innerText ?? null,
        detalle: document.querySelector('#root :is(.fallo, .fallo-pagina) details p')?.textContent ?? null,
        crudo: copia?.textContent.match(/.{0,40}(${EN_CRUDO}).{0,60}/)?.[0] ?? null,
      }
    })()`)
    if (vista.vacia) problemas.push('la página quedó en blanco')
    if (vista.entera && !appEntera) problemas.push(`se perdió la app entera: ${vista.detalle}`)
    if (vista.crudo) problemas.push(`se ve un mensaje técnico: "${vista.crudo.trim()}"`)
    const inesperadas = excepciones.filter((e) => !excepcion || !e.includes(excepcion))
    if (inesperadas.length) problemas.push(`excepciones sin atrapar: ${inesperadas[0].split('\n')[0]}`)
  } catch (error) {
    problemas.push(`el escenario se cortó: ${error.message}`)
  }
  if (capturas) {
    const { result } = await cdp('Page.captureScreenshot', { format: 'png' })
    if (result?.data) writeFileSync(join(capturas, `${nombre}.png`), Buffer.from(result.data, 'base64'))
  }
  await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier })
  return problemas
}

const { values, positionals } = parseArgs({
  allowPositionals: true, options: { capturas: { type: 'string' }, escenarios: { type: 'string' } },
})
const todos = { ...ESCENARIOS }
const propios = values.escenarios ? (await import(pathToFileURL(resolve(values.escenarios)).href)).default : {}
Object.assign(todos, propios)
const desconocido = positionals.find((nombre) => !Object.hasOwn(todos, nombre))
if (desconocido) {
  console.log(`No existe "${desconocido}". Hay: ${Object.keys(todos).join(', ')}`)
  process.exit(2)
}
const chrome = CHROMES.find((ruta) => ruta && existsSync(ruta))
if (!chrome) {
  console.log('No hay Chrome en esta máquina: no se probó nada. Se puede indicar con CHROME=ruta.')
  process.exit(2)
}
if (!await fetch(BASE).then((r) => r.ok, () => false) || !await fetch(`${BASE}/api/estados/`).then((r) => r.ok, () => false)) {
  console.log(`No se probó nada: hacen falta los dos servidores prendidos (Vite en ${BASE} y Django).`)
  process.exit(2)
}
if (values.capturas) mkdirSync(values.capturas, { recursive: true })

const elegidos = (positionals.length ? positionals : Object.keys(values.escenarios ? propios : todos)).map((nombre) => [nombre, todos[nombre]])
let fallas = 0
// Tres Chrome con WebGL y uno sin, a la vez: cada uno toma el siguiente de su fila cuando termina.
const filas = [true, false].map((sinWebgl) => elegidos.filter(([, escenario]) => Boolean(escenario.sinWebgl) === sinWebgl))
await Promise.all([[true, 9336], [false, 9337], [false, 9338], [false, 9339]].map(async ([sinWebgl, puerto], i) => {
  const suyos = filas[sinWebgl ? 0 : 1]
  if (i > 1 ? suyos.length < i : !suyos.length) return
  const navegador = await abrirChrome(chrome, sinWebgl, puerto)
  try {
    while (suyos.length) {
      const [nombre, escenario] = suyos.shift()
      const problemas = await correr(navegador, nombre, escenario, values.capturas)
      console.log(`${problemas.length ? 'FALLA' : 'ok   '}  ${nombre}`)
      for (const problema of problemas) console.log(`         ${problema}`)
      if (problemas.length) fallas++
    }
  } finally {
    await navegador.cerrar()
  }
}))
process.exit(fallas ? 1 : 0)
