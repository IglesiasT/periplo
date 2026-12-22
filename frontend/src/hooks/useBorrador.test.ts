import { afterEach, describe, expect, it, vi } from 'vitest'
import { esBorradorDeFicha, esBorradorDeViaje, escribirBorrador, esTexto, leerBorrador, soltarBorrador } from './useBorrador'

function almacenamientoFalso() {
  const datos = new Map<string, string>()
  return {
    getItem: (clave: string) => datos.get(clave) ?? null,
    setItem: (clave: string, valor: string) => void datos.set(clave, valor),
    removeItem: (clave: string) => void datos.delete(clave),
  }
}

describe('borradores', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('se guardan por clave y null los borra', () => {
    vi.stubGlobal('localStorage', almacenamientoFalso())
    escribirBorrador('ficha.AR-Y', 'Tilcara')
    escribirBorrador('ficha.AR-A', 'Cafayate')
    expect(leerBorrador('ficha.AR-Y', esTexto)).toBe('Tilcara')
    escribirBorrador('ficha.AR-Y', null)
    expect(leerBorrador('ficha.AR-Y', esTexto)).toBeNull()
    expect(leerBorrador('ficha.AR-A', esTexto)).toBe('Cafayate')
  })

  it('conserva un texto vacío: vaciar una ficha es un borrador, no la falta de uno', () => {
    vi.stubGlobal('localStorage', almacenamientoFalso())
    escribirBorrador('ficha.AR-Y', '')
    expect(leerBorrador('ficha.AR-Y', esTexto)).toBe('')
  })

  it('sin almacenamiento no rompe', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('bloqueado') },
      setItem: () => { throw new Error('lleno') },
      removeItem: () => { throw new Error('bloqueado') },
    })
    expect(() => escribirBorrador('ficha.AR-Y', 'x')).not.toThrow()
    expect(leerBorrador('ficha.AR-Y', esTexto)).toBeNull()
  })

  it('un valor corrupto cuenta como que no hay borrador', () => {
    vi.stubGlobal('localStorage', { ...almacenamientoFalso(), getItem: () => '{roto' })
    expect(leerBorrador('ficha.AR-Y', esTexto)).toBeNull()
  })

  it('uno con otra forma (de una versión anterior) también', () => {
    vi.stubGlobal('localStorage', almacenamientoFalso())
    escribirBorrador('ficha.AR-Y', { texto: 'Tilcara' })
    expect(leerBorrador('ficha.AR-Y', esTexto)).toBeNull()
  })
})

describe('esBorradorDeViaje', () => {
  it('acepta uno entero o al que le falta un campo nuevo', () => {
    expect(esBorradorDeViaje({ nombre: 'NOA', estado: 'hecho', fecha_inicio: '2024-01-01', fecha_fin: null, notas: '' })).toBe(true)
    expect(esBorradorDeViaje({ nombre: 'NOA' })).toBe(true)
  })

  it('rechaza lo que rompería el formulario', () => {
    for (const malo of [null, 'NOA', [], { fecha_inicio: 20240101 }, { fecha_inicio: 'abc' }, { nombre: null }, { estado: 'volando' }]) {
      expect(esBorradorDeViaje(malo)).toBe(false)
    }
  })
})

describe('esBorradorDeFicha', () => {
  it('acepta el de ahora y el texto suelto de versiones anteriores, que no se puede perder', () => {
    expect(esBorradorDeFicha({ texto: 'Tilcara', antes: '' })).toBe(true)
    expect(esBorradorDeFicha('Tilcara')).toBe(true)
    expect(esBorradorDeFicha({ texto: 'Tilcara' })).toBe(false)
  })
})

describe('soltarBorrador', () => {
  afterEach(() => vi.unstubAllGlobals())
  const seguir = (texto: string) => `${texto} (sigue)`

  it('lo que se guardó tal cual se va', () => {
    vi.stubGlobal('localStorage', almacenamientoFalso())
    escribirBorrador('ficha.AR-Y', 'Uno.')
    expect(soltarBorrador('ficha.AR-Y', 'Uno.', seguir)).toBe(true)
    expect(leerBorrador('ficha.AR-Y', esTexto)).toBeNull()
  })

  it('lo escrito mientras se guardaba queda', () => {
    vi.stubGlobal('localStorage', almacenamientoFalso())
    escribirBorrador('ficha.AR-Y', 'Uno. Dos.')
    expect(soltarBorrador('ficha.AR-Y', 'Uno.', seguir)).toBe(false)
    expect(leerBorrador('ficha.AR-Y', esTexto)).toBe('Uno. Dos. (sigue)')
  })
})
