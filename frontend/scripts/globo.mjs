// Dibuja la tierra del globo terráqueo (la mascota de los errores, src/globo/Globo.tsx) desde las fronteras del mapa y la
// escribe en src/globo/tierra.ts. Solo hace falta volver a correrlo para girar el globo o cambiarle el tamaño.
//
// Uso, desde frontend/:  npm run globo
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const FRONTEND = join(dirname(fileURLToPath(import.meta.url)), '..')
const RADIO = 56
// El centro es el Atlántico Sur: la cara va sobre el agua, con América y África de mejillas.
const [LON, LAT] = [-24, -8]
// En grados cuadrados y en unidades del dibujo: lo más chico no se ve a este tamaño.
const AREA_MINIMA = 25
const PASO_MINIMO = 1.6

const rad = (grados) => (grados * Math.PI) / 180
const area = (anillo) => Math.abs(anillo.slice(1).reduce((s, [x, y], i) => s + anillo[i][0] * y - x * anillo[i][1], 0) / 2)

/** La vista desde lejos (proyección ortográfica). Lo que cae del otro lado se lleva al borde del disco. */
function proyectar([lon, lat]) {
  const [l, f, f0] = [rad(lon - LON), rad(lat), rad(LAT)]
  const x = Math.cos(f) * Math.sin(l)
  const y = -(Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(l))
  const adelante = Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(l) > 0
  const largo = adelante ? 1 : Math.hypot(x, y) || 1
  return { adelante, punto: [(x / largo) * RADIO, (y / largo) * RADIO] }
}

const trazos = JSON.parse(readFileSync(join(FRONTEND, 'public/geo/paises.geojson'), 'utf-8')).features
  .flatMap(({ geometry: g }) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map(([borde]) => borde))
  .filter((borde) => area(borde) > AREA_MINIMA)
  .map((borde) => borde.map(proyectar))
  .filter((borde) => borde.some(({ adelante }) => adelante))
  .map((borde) => borde.reduce((puntos, { punto }) => {
    const ultimo = puntos.at(-1)
    if (!ultimo || Math.hypot(punto[0] - ultimo[0], punto[1] - ultimo[1]) > PASO_MINIMO) puntos.push(punto)
    return puntos
  }, []))
  .filter((puntos) => puntos.length > 2)
  .map((puntos) => `M${puntos.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`)

writeFileSync(join(FRONTEND, 'src/globo/tierra.ts'), [
  '// Generado por scripts/globo.mjs (npm run globo): no editar a mano.',
  `export const RADIO = ${RADIO}`,
  '/** La tierra vista desde el Atlántico Sur, en un disco de ese radio centrado en 0. */',
  `export const TIERRA = '${trazos.join('')}'`,
  '',
].join('\n'))
console.log(`${trazos.length} pedazos de tierra en src/globo/tierra.ts.`)
