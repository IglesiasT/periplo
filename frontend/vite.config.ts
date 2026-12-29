/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin, type ProxyOptions } from 'vite'

/** Qué no se lleva el celular al instalar la app: las banderas, que son muchas y se guardan a medida que hacen falta, la
 *  vitrina en 3D, que ahí no está, las fuentes en el formato viejo o de otros alfabetos y las de las pantallas de error
 *  sueltas, que sin ellas usan las del sistema. */
const NO_SE_LLEVA = /^sw\.js$|^banderas\/|^letras\/|^assets\/Vitrina-|\.woff$|-(cyrillic|greek|vietnamese)-.*\.woff2$/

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

/** Suma a index.html la pantalla que se ve si la app no llega a arrancar. Va escrita ahí adentro y no como un archivo
 *  aparte porque lo que falla puede ser justamente bajar archivos. La genera `npm run pantallas`. */
function pantallaDeArranque(): Plugin {
  return {
    name: 'periplo-pantalla-de-arranque',
    // post: la pantalla ya está lista, que Vite no la procese.
    transformIndexHtml: {
      order: 'post',
      handler: (html) => html.replace('<div id="root"></div>', (raiz) => raiz + readFileSync('src/pantallas/arranque.html', 'utf8')),
    },
  }
}

/** Con Django apagado, Vite contesta un error vacío. La app lo sabe leer (ver api.ts), pero abierto en una pestaña (una foto
 *  en grande) sería una página en blanco: ahí va la pantalla del servidor apagado. */
const aDjango: ProxyOptions = {
  target: 'http://127.0.0.1:8000',
  configure: (proxy) => proxy.on('error', (_error, pedido, respuesta) => {
    if (!('writeHead' in respuesta) || respuesta.headersSent || !pedido.headers.accept?.includes('text/html')) return
    respuesta.writeHead(502, { 'Content-Type': 'text/html; charset=utf-8' })
      .end(readFileSync('../backend/mapa/paginas_error/sin-servidor.html'))
  }),
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pantallaDeArranque(), serviceWorker()],
  // Vitest vacía los .css por defecto, también con ?raw: los tests del tema leen index.css, así que ese se carga.
  test: { css: { include: [/index\.css/, /pantalla\.css/] } },
  server: {
    // El navegador le pide /api (y las fotos y las banderas históricas) a Vite y Vite se lo reenvía a Django:
    // mismo origen, sin CORS.
    proxy: {
      '/api': aDjango,
      '/media': aDjango,
      '/banderas-historicas': aDjango,
    },
  },
})
