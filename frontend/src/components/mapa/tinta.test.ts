import { describe, expect, it } from 'vitest'
import { regionesNuevas } from './tinta'

describe('regionesNuevas', () => {
  it('solo lo que pasa a pintarse: de nada o de deseo a visitada u hogar', () => {
    expect(regionesNuevas(
      { ARG: 'visitada', CHL: 'deseo', 'AR-A': 'visitada' },
      { ARG: 'hogar', CHL: 'visitada', URY: 'hogar', BRA: 'deseo', 'AR-A': 'visitada' },
    )).toEqual(['CHL', 'URY'])
  })
})
