import { describe, expect, it } from 'vitest'
import { explicarFallo } from './fallos'

describe('explicarFallo', () => {
  it('reconoce la falta de WebGL, como la avisa MapLibre', () => {
    expect(explicarFallo(new Error('WebGL2 is required to display this map.'))).toMatch(/aceleración por hardware/)
  })

  it('reconoce un pedazo de la app que no bajó, en cada navegador', () => {
    for (const mensaje of [
      'Failed to fetch dynamically imported module: http://localhost:5173/src/components/Vitrina.tsx',
      'error loading dynamically imported module: http://localhost:5173/src/components/Vitrina.tsx',
      'Importing a module script failed.',
    ]) expect(explicarFallo(new Error(mensaje))).toMatch(/Recargá/)
  })

  it('de un bug cualquiera no inventa una causa', () => {
    expect(explicarFallo(new TypeError("Cannot read properties of undefined (reading 'regiones')"))).toBeNull()
  })
})
