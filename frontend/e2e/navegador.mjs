// Un Chrome sin ventana manejado por su protocolo (CDP), con un perfil temporal: lo que comparten los dos recorridos.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROMES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]

export const espera = (ms) => new Promise((r) => setTimeout(r, ms))

let fallos = 0
export const fallas = () => fallos
export function comprobar(nombre, condicion, detalle = '') {
  console.log(`${condicion ? 'ok   ' : 'FALLA'}  ${nombre}${!condicion && detalle ? `: ${detalle}` : ''}`)
  if (!condicion) fallos++
}

/** Sin Chrome en la máquina, avisa y termina bien: no hay nada que probar. */
export async function abrirChrome({ puerto, ventana }) {
  const chromePath = CHROMES.find((ruta) => ruta && existsSync(ruta))
  if (!chromePath) {
    console.log('omitido: no hay Chrome en esta máquina (se puede indicar con CHROME=ruta)')
    process.exit(0)
  }
  const perfil = mkdtempSync(join(tmpdir(), 'periplo-recorrido-'))
  const chrome = spawn(chromePath, [
    '--headless=new', `--remote-debugging-port=${puerto}`, `--user-data-dir=${perfil}`, `--window-size=${ventana}`,
    ...(process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : []),
    // En Linux sin GPU (el CI de GitHub), WebGL por software: sin esto MapLibre no arranca.
    ...(process.platform === 'linux' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []),
    '--no-first-run', '--disable-extensions', 'about:blank',
  ], { stdio: 'ignore' })
  let ws
  const cerrar = async () => {
    ws?.close()
    chrome.kill()
    await espera(800)
    try { rmSync(perfil, { recursive: true, force: true }) } catch { /* Chrome todavía lo tiene tomado */ }
  }

  try {
    ws = new WebSocket(await conectar(puerto))
    await new Promise((r) => { ws.onopen = r })
  } catch (error) {
    await cerrar()
    throw error
  }
  let id = 0
  const pendientes = new Map()
  const excepciones = []
  ws.onmessage = (evento) => {
    const m = JSON.parse(evento.data)
    if (m.id && pendientes.has(m.id)) {
      pendientes.get(m.id)(m)
      pendientes.delete(m.id)
    }
    if (m.method === 'Runtime.exceptionThrown') {
      const { text, exception } = m.params.exceptionDetails
      excepciones.push(exception?.description ?? text)
    }
  }
  const cdp = (method, params = {}) => new Promise((r) => {
    const n = ++id
    pendientes.set(n, r)
    ws.send(JSON.stringify({ id: n, method, params }))
  })
  const evaluar = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (r.result?.exceptionDetails) throw new Error(`${expression}: ${r.result.exceptionDetails.exception?.description}`)
    return r.result?.result?.value
  }
  const hasta = async (expression, ms = 30000) => {
    const inicio = Date.now()
    while (Date.now() - inicio < ms) {
      if (await evaluar(`Boolean(${expression})`)) return true
      await espera(50)
    }
    return false
  }
  await cdp('Page.enable')
  await cdp('Runtime.enable')
  return { cdp, evaluar, hasta, excepciones, cerrar }
}

async function conectar(puerto) {
  for (let i = 0; i < 80; i++) {
    try {
      const pestanas = await (await fetch(`http://127.0.0.1:${puerto}/json`)).json()
      const pagina = pestanas.find((t) => t.type === 'page')
      if (pagina) return pagina.webSocketDebuggerUrl
    } catch { /* todavía no levantó */ }
    await espera(250)
  }
  throw new Error('Chrome no levantó')
}
