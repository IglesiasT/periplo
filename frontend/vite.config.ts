/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Qué no se lleva el celular al instalar la app: las banderas, que son muchas y se guardan a medida que hacen falta, la
 *  vitrina en 3D, que ahí no está, y las fuentes en el formato viejo o de otros alfabetos. */
const NO_SE_LLEVA = /^sw\.js$|^banderas\/|^assets\/Vitrina-|\.woff$|-(cyrillic|greek|vietnamese)-.*\.woff2$/

/** Deja dist/sw.js: src/sw.js con la lista de archivos de esta compilación y una versión que cambia con cualquiera. */
function serviceWorker(): Plugin {
  return {
    name: 'periplo-service-worker',
    apply: 'build',
    writeBundle({ dir }) {
      const rutas = readdirSync(dir!, { recursive: true, withFileTypes: true })
        .filter((archivo) => archivo.isFile())
        .map((archivo) => relative(dir!, join(archivo.parentPath, archivo.name)).split(sep).join('/'))
        .filter((ruta) => !NO_SE_LLEVA.test(ruta)).sort()
      const plantilla = readFileSync('src/sw.js', 'utf8')
      const version = createHash('sha256').update(plantilla)
      for (const ruta of rutas) version.update(ruta).update(readFileSync(join(dir!, ruta)))
      const archivos = rutas.map((ruta) => (ruta === 'index.html' ? '/' : `/${ruta}`))
      writeFileSync(join(dir!, 'sw.js'), plantilla
        .replace('__VERSION__', version.digest('hex').slice(0, 12))
        .replace('__ARCHIVOS__', JSON.stringify(archivos)))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), serviceWorker()],
  // Vitest vacía los .css por defecto, también con ?raw: los tests del tema leen index.css, así que ese se carga.
  test: { css: { include: [/index\.css/] } },
  server: {
    // El navegador le pide /api (y las fotos y las banderas históricas) a Vite y Vite se lo reenvía a Django:
    // mismo origen, sin CORS.
    proxy: {
      '/api': 'http://127.0.0.1:8000',
      '/media': 'http://127.0.0.1:8000',
      '/banderas-historicas': 'http://127.0.0.1:8000',
    },
  },
})
