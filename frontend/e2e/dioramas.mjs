// Captura el diorama de un logro en los 5 temas, con un avance simulado: nada cumplido, la mitad y completo. Sirve para
// diseñarlos (skill crear-diorama). No necesita ningún servidor prendido ni toca la base, y se puede correr varias
// veces a la vez: cada una prende su propio Vite y su propio Chrome.
// Antes de capturar revisa el diorama (una pieza por objetivo, colores del tema, medidas) y dice qué está mal.
//
// Uso, desde frontend/:
//   npm run dioramas -- roma                     la hoja con los 5 temas, y una fila grande por tema
//   npm run dioramas -- roma --rapido            solo Atlas y Matriz: para ir probando
//   npm run dioramas -- roma --temas orbita      solo esos temas, separados por coma
//   npm run dioramas -- roma --avances ITA,FRA+ESP   otros avances, separados por coma; + junta objetivos cumplidos
//   npm run dioramas -- roma --vueltas           además, completo y girado de a 90°
//   --salida <carpeta>                           por defecto, capturas/ (fuera del repo)
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { createServer } from 'vite'

const CHROMES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]
const ANCHO = 460, ALTO = 580
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

const { values: opciones, positionals: ids } = parseArgs({
  allowPositionals: true,
  options: {
    temas: { type: 'string' }, avances: { type: 'string', default: 'nada,mitad,completo' },
    rapido: { type: 'boolean' }, vueltas: { type: 'boolean' }, salida: { type: 'string', default: 'capturas' },
  },
})
if (!ids.length) {
  console.log('Falta el logro: npm run dioramas -- roma')
  process.exit(1)
}
const chromePath = CHROMES.find((ruta) => ruta && existsSync(ruta))
if (!chromePath) {
  console.log('No hay Chrome en esta máquina (se puede indicar con CHROME=ruta)')
  process.exit(1)
}

// Sin recarga en caliente: si otro diorama cambia mientras se captura, esta página no se entera.
const vite = await createServer({
  configFile: false, root: resolve(import.meta.dirname, '..'), logLevel: 'error',
  server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
})
const perfil = mkdtempSync(join(tmpdir(), 'periplo-dioramas-'))
let chrome
let fallas = 0

try {
  await vite.listen()
  const base = `http://127.0.0.1:${vite.httpServer.address().port}`
  chrome = spawn(chromePath, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--window-size=2200,1000', '--hide-scrollbars',
    ...(process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : []),
    ...(process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []),
    '--no-first-run', '--disable-extensions', 'about:blank',
  ], { stdio: 'ignore' })

  // Con el puerto en 0, Chrome elige uno libre y lo anota en su perfil.
  const anotado = join(perfil, 'DevToolsActivePort')
  let url
  for (let i = 0; i < 80 && !url; i++) {
    await espera(250)
    if (!existsSync(anotado)) continue
    const puerto = readFileSync(anotado, 'utf8').split('\n')[0]
    const pestanas = await fetch(`http://127.0.0.1:${puerto}/json`).then((r) => r.json()).catch(() => [])
    url = pestanas.find((t) => t.type === 'page')?.webSocketDebuggerUrl
  }
  if (!url) throw new Error('Chrome no levantó')

  const ws = new WebSocket(url)
  await new Promise((r) => { ws.onopen = r })
  let n = 0
  const pendientes = new Map(), errores = []
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    pendientes.get(m.id)?.(m)
    pendientes.delete(m.id)
    if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
  }
  const cdp = (method, params = {}) => new Promise((r) => {
    pendientes.set(++n, r)
    ws.send(JSON.stringify({ id: n, method, params }))
  })
  const evaluar = async (expression) => {
    const { result } = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
    return result.result.value
  }
  const llamar = (funcion, ...args) => evaluar(`dioramas.${funcion}(${args.map((a) => JSON.stringify(a)).join(', ')})`)
  const capturar = async ({ ancho, alto }) => {
    const { result } = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: ancho, height: alto, scale: 1 } })
    return result.data
  }
  const guardar = (ruta, datos) => {
    writeFileSync(ruta, Buffer.from(datos, 'base64'))
    console.log(`       ${ruta}`)
  }

  await cdp('Page.enable')
  await cdp('Runtime.enable')

  for (const id of ids) {
    // Cada logro arranca en una página nueva, así un diorama roto no arrastra al siguiente.
    await cdp('Page.navigate', { url: `${base}/e2e/dioramas.html` })
    for (let i = 0; i < 200 && !(await evaluar('Boolean(window.dioramas)')); i++) await espera(100)
    try {
      const { problemas, piezas, triangulos, objetivos } = await llamar('cargar', id)
      console.log(`${problemas.length ? 'FALLA' : 'ok   '}  ${id}: ${objetivos} objetivos, ${piezas} piezas, ${triangulos} triángulos`)
      for (const problema of problemas) console.log(`       - ${problema}`)
      fallas += problemas.length

      const temas = opciones.temas?.split(',') ?? (opciones.rapido ? ['atlas', 'matriz'] : await evaluar('dioramas.temas'))
      const avances = opciones.avances.split(',')
      const carpeta = resolve(opciones.salida, id)
      mkdirSync(carpeta, { recursive: true })
      const filas = []
      for (const tema of temas) {
        filas.push(await capturar(await llamar('montar', id, [
          ...avances.map((avance) => ({ tema, avance, vista: 'cerca', ancho: ANCHO, alto: ALTO, titulo: `${tema} · ${avance}` })),
          // De lejos: el mismo nicho como se ve en la vitrina entera, en una ventana de 900 de alto.
          { tema, avance: avances.at(-1), vista: 'estante', ancho: 300, alto: ALTO, titulo: 'de lejos' },
        ])))
        guardar(join(carpeta, `${tema}.png`), filas.at(-1))
      }
      guardar(join(carpeta, 'hoja.png'), await capturar(await llamar('juntar', filas)))
      if (opciones.vueltas) {
        guardar(join(carpeta, 'vueltas.png'), await capturar(await llamar('montar', id, [0, 90, 180, 270].map((giro) => (
          { tema: temas[0], avance: 'completo', vista: 'cerca', giro, ancho: ANCHO, alto: ALTO, titulo: `girado ${giro}°` })))))
      }
    } catch (error) {
      console.log(`FALLA  ${id}: ${error.message}`)
      fallas++
    }
  }
  for (const error of errores) console.log(`FALLA  excepción en la página: ${error}`)
  fallas += errores.length
  ws.close()
} catch (error) {
  console.log(`FALLA  ${error.message}`)
  fallas++
} finally {
  chrome?.kill()
  await vite.close()
  await espera(800)
  try { rmSync(perfil, { recursive: true, force: true }) } catch { /* Chrome todavía lo tiene tomado */ }
}
process.exit(fallas ? 1 : 0)
