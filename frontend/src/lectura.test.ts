import { expect, it } from 'vitest'
import { esEstaMaquina } from './lectura'

it.each(['localhost', '127.0.0.1', '[::1]'])('en %s se edita', (host) => expect(esEstaMaquina(host)).toBe(true))

it.each(['compu.ejemplo.ts.net', '192.168.0.10', 'celular.localhost', 'localhost.malo.example'])(
  'entrando por %s se lee', (host) => expect(esEstaMaquina(host)).toBe(false),
)
