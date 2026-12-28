import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, esfera, objetivoDe, PI, pieza, suelo } from '../piezas'
import type { Parte } from './mapa'

/**
 * El camino de las caravanas, serpenteando de Chang'an (al fondo, a la derecha) a Constantinopla (adelante, a la
 * izquierda), entre el Taklamakán, el Pamir y el Karakum. Cada etapa es un edificio y el tramo que llega a él.
 */
export const ruta_de_la_seda: Constructor = (L, { diorama: D, madera }) => {
  const P: Pieza[] = [suelo(D.arena)]
  const y = 0.06
  const de = (codigo: string) => objetivoDe(L, codigo)
  // Tres pasadas: el fondo hacia la izquierda, el medio hacia la derecha y el frente hacia la izquierda.
  const ETAPAS: [string, number, number][] = [
    ['CN-SN', 0.42, -0.44], ['CN-GS', 0.02, -0.46], ['CN-XJ', -0.4, -0.42],
    ['UZ-SA', -0.5, -0.02], ['UZ-BU', -0.17, 0.02], ['TM-M', 0.17, -0.02], ['IR-30', 0.5, 0.02],
    ['IRN-3216', 0.44, 0.42], ['IQ-BG', 0.14, 0.46], ['SY-HL', -0.16, 0.44], ['TR-34', -0.46, 0.4],
  ]
  const camino = (puntos: [number, number][], o: number) => puntos.slice(1).forEach(([x, z], i) => {
    const [px, pz] = puntos[i], dx = x - px, dz = z - pz
    P.push(pieza(caja(0.045, 0.01, Math.hypot(dx, dz) + 0.012), D.roca, [(x + px) / 2, y + 0.005, (z + pz) / 2], o, [0, Math.atan2(dx, dz), 0]))
  })
  ETAPAS.forEach(([codigo, x, z], i) => {
    if (i === 0) return
    const [, px, pz] = ETAPAS[i - 1]
    // En las vueltas el camino dobla en curva, por afuera de las dos etapas.
    if (Math.abs(z - pz) < 0.2) camino([[px, pz], [x, z]], de(codigo))
    else {
      const lado = Math.sign(px), cx = (px + x) / 2 + lado * 0.05, cz = (pz + z) / 2, r = Math.abs(z - pz) / 2
      camino(Array.from({ length: 7 }, (_, k) => {
        const a = -PI / 2 + (k / 6) * PI
        return [k === 0 ? px : k === 6 ? x : cx + lado * Math.cos(a) * 0.1, cz + Math.sin(a) * r * Math.sign(z - pz)]
      }), de(codigo))
    }
  })
  const en = (codigo: string, partes: Parte[]) => {
    const [, x, z] = ETAPAS.find(([c]) => c === codigo)!
    const o = de(codigo)
    for (const [g, c, [dx, dy, dz], r, extra] of partes) P.push(pieza(g, c, [x + dx, y + dy, z + dz], o, r, extra))
  }
  // Escenografía: las dunas del Taklamakán y del Karakum, el Pamir en la vuelta, el Tigris y el Bósforo.
  ;([[0.22, -0.24, 0.07], [-0.12, -0.23, 0.06], [-0.02, 0.21, 0.05], [-0.33, 0.2, 0.04]] as const).forEach(([x, z, r]) => {
    // Una duna: media esfera aplastada y estirada, con la cresta de costado.
    const duna = esfera(r, 12, 6, 0, PI * 2, 0, PI / 2).scale(2.2, 0.45, 0.9)
    P.push(pieza(duna, D.ocre, [x, y, z], 'escena', [0, 0.4 - x, 0], { suave: true }))
  })
  ;([[-0.36, -0.2, 0.2], [-0.27, -0.13, 0.13], [-0.47, -0.22, 0.12]] as const).forEach(([x, z, h]) => {
    P.push(pieza(cono(0.11, h, 5), D.roca, [x, y + h / 2, z], 'escena', [0, x * 4, 0]))
    P.push(pieza(cono(0.04, h * 0.3, 5), D.nieve, [x, y + h * 0.85, z], 'escena', [0, x * 4, 0]))
  })
  P.push(pieza(caja(0.025, 0.006, 0.36), D.agua, [0.28, y + 0.003, 0.48], 'escena', [0, 0.5, 0]))
  P.push(pieza(caja(0.06, 0.006, 0.24), D.agua, [-0.58, y + 0.003, 0.28], 'escena', [0, -0.35, 0]))
  // Una caravana de camellos en la estepa del medio.
  ;([[0.33, 0.2], [0.25, 0.22], [0.17, 0.24]] as const).forEach(([x, z]) => {
    P.push(pieza(caja(0.05, 0.022, 0.02), D.ocre, [x, y + 0.04, z], 'escena', [0, 0.25, 0]))
    P.push(pieza(esfera(0.013, 8, 5, 0, PI * 2, 0, PI / 2), D.ocre, [x, y + 0.05, z], 'escena'))
    P.push(pieza(caja(0.008, 0.03, 0.008), D.ocre, [x - 0.03, y + 0.06, z + 0.008], 'escena'))
    for (const [lx, lz] of [[-0.018, -0.006], [0.018, 0.006]]) P.push(pieza(caja(0.006, 0.03, 0.006), D.ocre, [x + lx, y + 0.015, z + lz], 'escena'))
  })
  // Xi'an: la Gran Pagoda de la Oca Salvaje, siete pisos de ladrillo.
  en('CN-SN', Array.from({ length: 7 }, (_, k): Parte[] => {
    const a = 0.11 - k * 0.011
    return [[caja(a, 0.03, a), D.muroSombra, [0, 0.015 + k * 0.034, 0]], [caja(a + 0.016, 0.006, a + 0.016), D.techo, [0, 0.032 + k * 0.034, 0]]]
  }).flat().concat([[cono(0.02, 0.04, 4), D.techo, [0, 0.26, 0], [0, PI / 4, 0]]]))
  // Dunhuang: el acantilado de Mogao con sus grutas y el pabellón de nueve pisos.
  en('CN-GS', [
    [caja(0.24, 0.13, 0.06), D.ocre, [0, 0.065, -0.04]],
    ...[-0.08, -0.04, 0.04, 0.08].flatMap((dx): Parte[] => [0.04, 0.09].map((dy): Parte => [caja(0.018, 0.022, 0.01), D.roca, [dx, dy, -0.006]])),
    [caja(0.05, 0.11, 0.04), D.techo, [0, 0.055, 0.01]],
    ...[0, 1, 2].map((k): Parte => [cono(0.045 - k * 0.008, 0.025, 4), D.roca, [0, 0.12 + k * 0.025, 0.01], [0, PI / 4, 0]]),
  ])
  // Kashgar: la mezquita Id Kah, la fachada amarilla con sus dos minaretes.
  en('CN-XJ', [
    [caja(0.14, 0.07, 0.07), D.arena, [0, 0.035, 0]],
    [caja(0.05, 0.09, 0.075), D.arena, [0, 0.045, 0]],
    [caja(0.03, 0.05, 0.005), D.muroSombra, [0, 0.025, 0.038]],
    ...[-0.06, 0.06].flatMap((dx): Parte[] => [
      [cilindro(0.011, 0.013, 0.13, 8), D.arena, [dx, 0.065, 0.03]],
      [esfera(0.014, 8, 5, 0, PI * 2, 0, PI / 2), D.salvia, [dx, 0.13, 0.03]],
    ]),
    [esfera(0.03, 12, 6, 0, PI * 2, 0, PI / 2), D.salvia, [0, 0.07, -0.02]],
  ])
  // Samarcanda: un portal del Registán, con la cúpula azul acanalada detrás.
  en('UZ-SA', [
    [caja(0.15, 0.06, 0.1), D.muro, [0, 0.03, -0.01]],
    [caja(0.09, 0.13, 0.03), D.muro, [0, 0.065, 0.04]],
    [caja(0.045, 0.09, 0.006), D.cielo, [0, 0.05, 0.056]],
    [cilindro(0.035, 0.04, 0.03, 12), D.muro, [0, 0.075, -0.03]],
    [esfera(0.042, 12, 8, 0, PI * 2, 0, PI / 2), D.cielo, [0, 0.09, -0.03], [0, 0, 0], { suave: true }],
    ...[-0.07, 0.07].flatMap((dx): Parte[] => [
      [cilindro(0.01, 0.012, 0.15, 8), D.muro, [dx, 0.075, 0.035]],
      [esfera(0.012, 8, 5, 0, PI * 2, 0, PI / 2), D.cielo, [dx, 0.15, 0.035]],
    ]),
  ])
  // Bujará: el minarete Kalyan, una torre de ladrillo que se angosta, con su linterna.
  en('UZ-BU', [
    [cilindro(0.022, 0.034, 0.24, 14), D.arena, [0, 0.12, 0]],
    [cilindro(0.03, 0.022, 0.025, 14), D.muro, [0, 0.25, 0]],
    [cilindro(0.016, 0.016, 0.02, 14), D.arena, [0, 0.272, 0]],
    [caja(0.1, 0.035, 0.07), D.arena, [0.06, 0.0175, 0.02]],
    [esfera(0.025, 10, 6, 0, PI * 2, 0, PI / 2), D.cielo, [0.07, 0.035, 0.02]],
  ])
  // Merv: el mausoleo del sultán Sanjar, un cubo con su gran cúpula.
  en('TM-M', [
    [caja(0.1, 0.08, 0.1), D.muroSombra, [0, 0.04, 0]],
    [cilindro(0.045, 0.05, 0.03, 12), D.muroSombra, [0, 0.095, 0]],
    [esfera(0.048, 12, 8, 0, PI * 2, 0, PI / 2), D.cielo, [0, 0.11, 0], [0, 0, 0], { suave: true }],
  ])
  // Nishapur: un caravasar del Jorasán, el patio cuadrado con su portal.
  en('IR-30', [
    [caja(0.15, 0.035, 0.022), D.muro, [0, 0.0175, -0.064]],
    [caja(0.022, 0.035, 0.15), D.muro, [-0.064, 0.0175, 0]],
    [caja(0.022, 0.035, 0.15), D.muro, [0.064, 0.0175, 0]],
    [caja(0.15, 0.035, 0.022), D.muro, [0, 0.0175, 0.064]],
    [caja(0.05, 0.065, 0.03), D.muroSombra, [0, 0.0325, 0.066]],
    [caja(0.022, 0.035, 0.006), D.roca, [0, 0.0175, 0.082]],
  ])
  // Rey: la torre de Toghrul, un cilindro de ladrillo con sus estrías.
  en('IRN-3216', [
    [cilindro(0.045, 0.048, 0.18, 20), D.techo, [0, 0.09, 0]],
    [cilindro(0.05, 0.05, 0.015, 20), D.muroSombra, [0, 0.185, 0]],
    [cilindro(0.06, 0.065, 0.02, 20), D.roca, [0, 0.01, 0]],
  ])
  // Bagdad: la ciudad redonda de al-Mansur, la muralla doble con sus cuatro puertas y la cúpula verde en el medio.
  en('IQ-BG', [
    [cilindro(0.1, 0.1, 0.025, 28), D.muro, [0, 0.0125, 0]],
    [cilindro(0.08, 0.08, 0.03, 28), D.arena, [0, 0.015, 0]],
    [cilindro(0.06, 0.06, 0.032, 28), D.muro, [0, 0.016, 0]],
    ...[0, 1, 2, 3].map((k): Parte => {
      const a = PI / 4 + k * (PI / 2)
      return [caja(0.03, 0.045, 0.03), D.muroSombra, [Math.cos(a) * 0.1, 0.0225, Math.sin(a) * 0.1], [0, -a, 0]]
    }),
    [esfera(0.03, 12, 8, 0, PI * 2, 0, PI / 2), D.salvia, [0, 0.032, 0], [0, 0, 0], { suave: true }],
  ])
  // Alepo: la ciudadela sobre su colina, con la rampa y el puente de entrada.
  en('SY-HL', [
    [cilindro(0.07, 0.11, 0.07, 10), D.arena, [0, 0.035, 0]],
    [caja(0.11, 0.035, 0.1), D.muro, [0, 0.087, 0]],
    ...[[-0.05, -0.045], [0.05, -0.045], [-0.05, 0.045], [0.05, 0.045]].map(([dx, dz]): Parte => [caja(0.022, 0.05, 0.022), D.muro, [dx, 0.095, dz]]),
    [caja(0.025, 0.012, 0.14), D.muroSombra, [0.0, 0.045, 0.1], [-0.55, 0, 0]],
    [caja(0.03, 0.04, 0.025), D.muroSombra, [0, 0.02, 0.16]],
  ])
  // Constantinopla: Santa Sofía, la gran cúpula sobre su masa y los cuatro minaretes.
  en('TR-34', [
    [caja(0.14, 0.06, 0.12), D.muro, [0, 0.03, 0]],
    [cilindro(0.045, 0.05, 0.025, 16), D.muro, [0, 0.072, 0]],
    [esfera(0.05, 14, 8, 0, PI * 2, 0, PI / 2), D.muroSombra, [0, 0.084, 0], [0, 0, 0], { suave: true }],
    ...[-1, 1].map((s): Parte => [esfera(0.03, 10, 6, 0, PI * 2, 0, PI / 2), D.muroSombra, [s * 0.05, 0.06, 0], [0, 0, 0], { suave: true }]),
    ...[[-0.085, -0.075], [0.085, -0.075], [-0.085, 0.075], [0.085, 0.075]].flatMap(([dx, dz]): Parte[] => [
      [cilindro(0.008, 0.01, 0.18, 8), D.muro, [dx, 0.09, dz]],
      [cono(0.011, 0.04, 8), madera, [dx, 0.2, dz]],
    ]),
  ])
  return { piezas: P }
}
