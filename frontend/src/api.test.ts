import { afterEach, describe, expect, it, vi } from 'vitest'
import { ErrorApi, listarViajes, obtenerEpoca, pedir, reintentar } from './api'
import { RESPUESTA_ILEGIBLE, SERVIDOR_FALLO, SIN_SERVIDOR, TARDA_DEMASIADO, YA_NO_EXISTE } from './fallos'

describe('reintentar', () => {
  it('no insiste con lo que el servidor rechazó: una región que no existe no va a aparecer', () => {
    expect(reintentar(0, new ErrorApi(404, null))).toBe(false)
    expect(reintentar(0, new ErrorApi(400, null))).toBe(false)
  })

  it('no insiste con lo que no quedó en la copia del celular', () => {
    expect(reintentar(0, new ErrorApi(504, { detail: 'No quedó guardado' }))).toBe(false)
  })

  it('insiste con los errores del servidor y de la red, hasta tres veces', () => {
    expect(reintentar(0, new ErrorApi(502, null))).toBe(true)
    expect(reintentar(2, new TypeError('Failed to fetch'))).toBe(true)
    expect(reintentar(3, new ErrorApi(502, null))).toBe(false)
  })
})

describe('el mensaje de un ErrorApi', () => {
  it('usa el detalle si lo hay', () => {
    expect(new ErrorApi(403, { detail: 'Viene de Notion.' }).message).toBe('Viene de Notion.')
  })

  it('usa el error general de la validación', () => {
    const error = new ErrorApi(400, { non_field_errors: ['Los campos viaje, region deben formar un conjunto único.'] })
    expect(error.message).toBe('Los campos viaje, region deben formar un conjunto único.')
  })

  it('si no, el error del primer campo', () => {
    const error = new ErrorApi(400, { fecha_fin: ['No puede ser anterior a la fecha de inicio.'] })
    expect(error.message).toBe('No puede ser anterior a la fecha de inicio.')
    expect(error.campos.fecha_fin).toEqual(['No puede ser anterior a la fecha de inicio.'])
  })

  it('sin nada legible, el estado', () => {
    expect(new ErrorApi(500, null).message).toBe('La API respondió 500')
    expect(new ErrorApi(400, {}).message).toBe('La API respondió 400')
  })
})

describe('lo que dice pedir cuando falla', () => {
  afterEach(() => vi.unstubAllGlobals())
  const responder = (respuesta: () => Promise<Response>) => vi.stubGlobal('fetch', respuesta)

  it('sin red, que el servidor no responde', async () => {
    responder(() => Promise.reject(new TypeError('Failed to fetch')))
    await expect(pedir('GET', '/api/estados/')).rejects.toThrow(SIN_SERVIDOR)
  })

  it('con Django apagado (el 500 vacío del proxy de Vite), lo mismo', async () => {
    responder(async () => new Response('', { status: 500, headers: { 'Content-Type': 'text/plain' } }))
    await expect(pedir('GET', '/api/estados/')).rejects.toThrow(SIN_SERVIDOR)
  })

  it('con la página de error de Django, que falló el servidor', async () => {
    responder(async () => new Response('<h1>Error</h1>', { status: 500, headers: { 'Content-Type': 'text/html' } }))
    await expect(pedir('GET', '/api/estados/')).rejects.toMatchObject({ status: 500, message: SERVIDOR_FALLO })
  })

  it('con algo que ya no está, no repite el inglés de Django', async () => {
    responder(async () => Response.json({ detail: 'No Viaje matches the given query.' }, { status: 404 }))
    await expect(pedir('GET', '/api/viajes/9/')).rejects.toMatchObject({ status: 404, message: YA_NO_EXISTE })
  })

  it('si no contesta a tiempo, que tarda', async () => {
    responder(() => Promise.reject(new DOMException('signal timed out', 'TimeoutError')))
    await expect(pedir('GET', '/api/estados/')).rejects.toThrow(TARDA_DEMASIADO)
    await expect(pedir('POST', '/api/viajes/')).rejects.toThrow(/fijate antes de repetirlo/)
  })

  it('con otra forma que la esperada, es un error de ese pedido', async () => {
    responder(async () => Response.json({}))
    await expect(listarViajes()).rejects.toThrow(RESPUESTA_ILEGIBLE)
    responder(async () => Response.json({ anio: 1800 }))
    await expect(obtenerEpoca(1800)).rejects.toThrow(RESPUESTA_ILEGIBLE)
  })

  it('con una respuesta que no es JSON, que no se entiende', async () => {
    responder(async () => new Response('<!doctype html>'))
    await expect(pedir('GET', '/api/estados/')).rejects.toThrow(RESPUESTA_ILEGIBLE)
  })
})
