// Escribe las pantallas de error que no dependen de la app (ver src/pantallas/generar.tsx) y copia sus letras:
//   ../backend/mapa/paginas_error/*.html   las que contestan Django y Vite
//   src/pantallas/arranque.html        la que Vite suma a index.html
//   public/letras/*.woff2
// Hay que correrlo después de cambiar un tema, el globo o algo de src/pantallas/.
//
// Uso, desde frontend/:  npm run pantallas
//   --comprobar   no escribe nada: sale con error si lo que hay está desactualizado (lo corre verificar.py)
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const FRONTEND = join(dirname(fileURLToPath(import.meta.url)), '..')
const PAGINAS = join(FRONTEND, '../backend/mapa/paginas_error')
const LETRAS = join(FRONTEND, 'public/letras')
const comprobar = process.argv.includes('--comprobar')

// Vite entiende los .tsx y los .css?raw que importa generar.tsx. Sin su configuración: esa ya lee arranque.html.
const vite = await createServer({
  root: FRONTEND, configFile: false, appType: 'custom', logLevel: 'error',
  server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
})
const { generar, letras } = await vite.ssrLoadModule('/src/pantallas/generar.tsx')
const { paginas, arranque } = generar()
const deseadas = letras()
await vite.close()

const archivos = new Map([
  [join(FRONTEND, 'src/pantallas/arranque.html'), Buffer.from(arranque)],
  ...Object.entries(paginas).map(([nombre, html]) => [join(PAGINAS, nombre), Buffer.from(html)]),
  ...deseadas.flatMap(({ paquete, archivo }) => {
    const origen = join(FRONTEND, 'node_modules/@fontsource', paquete)
    return [[join(LETRAS, archivo), readFileSync(join(origen, 'files', archivo))],
      [join(LETRAS, `LICENSE-${paquete}`), readFileSync(join(origen, 'LICENSE'))]]
  }),
])
const leer = (ruta) => { try { return readFileSync(ruta) } catch { return null } }
const listar = (carpeta) => { try { return readdirSync(carpeta).map((nombre) => join(carpeta, nombre)) } catch { return [] } }

const cambiados = [...archivos].filter(([ruta, contenido]) => !leer(ruta)?.equals(contenido)).map(([ruta]) => ruta)
const sobran = [...listar(PAGINAS), ...listar(LETRAS)].filter((ruta) => !archivos.has(ruta))
const nombres = (rutas) => rutas.map((ruta) => relative(FRONTEND, ruta)).join(', ')

if (comprobar) {
  if (cambiados.length || sobran.length) {
    console.log(`Las pantallas de error están desactualizadas: corré "npm run pantallas". ${nombres([...cambiados, ...sobran])}`)
    process.exit(1)
  }
  console.log('Las pantallas de error están al día.')
} else {
  for (const carpeta of [PAGINAS, LETRAS]) mkdirSync(carpeta, { recursive: true })
  for (const ruta of cambiados) writeFileSync(ruta, archivos.get(ruta))
  for (const ruta of sobran) rmSync(ruta)
  console.log(cambiados.length || sobran.length ? `Actualizado: ${nombres([...cambiados, ...sobran])}` : 'Ya estaban al día.')
}
