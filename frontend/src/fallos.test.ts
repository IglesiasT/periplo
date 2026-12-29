import { describe, expect, it } from 'vitest'
import { contarSuelto, explicarFallo } from './fallos'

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

describe('contarSuelto', () => {
  it('cuenta un bug en palabras, sin el texto del navegador', () => {
    const texto = contarSuelto(new TypeError('x is not a function'), 'http://localhost:5173/src/App.tsx')
    expect(texto).toMatch(/recargá la página/)
    expect(texto).not.toMatch(/not a function/)
  })

  it('también si lo que se tiró no es un Error', () => {
    expect(contarSuelto('se rompió')).toMatch(/Algo falló/)
  })

  it('no avisa lo que no es de Periplo o se cortó a propósito', () => {
    expect(contarSuelto(new DOMException('x', 'AbortError'))).toBeNull()
    expect(contarSuelto(new Error('x'), 'chrome-extension://abc/contenido.js')).toBeNull()
    expect(contarSuelto(null)).toBeNull()
  })
})
