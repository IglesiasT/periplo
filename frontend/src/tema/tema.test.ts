import { describe, expect, it } from 'vitest'
import css from '../index.css?raw'
import globo from '../globo/Globo.tsx?raw'
import cssPantalla from '../pantallas/pantalla.css?raw'
import { TEMA_POR_DEFECTO, TEMAS, variablesCss } from '.'
import { atlas } from './atlas'
import { conAlfa, variablesTextura } from './textura'

const usadas = [...new Set([...(css + cssPantalla + globo).matchAll(/var\((--[a-z-]+)\)/g)].map((m) => m[1]))]

/** Luminancia relativa y contraste de WCAG, de colores `#rrggbb`. */
function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const canal = parseInt(hex.slice(i, i + 2), 16) / 255
    return canal <= 0.03928 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** `a` con `b` encima a `alfa` de opacidad, como `#rrggbb`. */
function mezclar(a: string, b: string, alfa: number): string {
  const canal = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16)
  return '#' + [1, 3, 5].map((i) => Math.round(canal(a, i) * (1 - alfa) + canal(b, i) * alfa).toString(16).padStart(2, '0')).join('')
}

function contraste(a: string, b: string): number {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x)
  return (claro + 0.05) / (oscuro + 0.05)
}

/** Distancia entre dos colores en OKLab: ~0,02 es lo mínimo que el ojo separa. */
function distancia(a: string, b: string): number {
  const oklab = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const canal = parseInt(hex.slice(i, i + 2), 16) / 255
      return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4
    })
    const [l, m, s] = [
      0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
      0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
      0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
    ].map(Math.cbrt)
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ]
  }
  const [x, y] = [oklab(a), oklab(b)]
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
}

/** La distancia más chica entre dos colores cualesquiera de la lista. */
function menorDistancia(colores: string[]): number {
  return Math.min(...colores.flatMap((a, i) => colores.slice(i + 1).map((b) => distancia(a, b))))
}

describe.each(Object.values(TEMAS))('tema $id', (tema) => {
  it('define todas las variables que usa index.css', () => {
    const definidas = new Set(Object.keys(variablesCss(tema)))
    expect(usadas.filter((variable) => !definidas.has(variable))).toEqual([])
  })

  it('está registrado con su propio id', () => {
    expect(TEMAS[tema.id]).toBe(tema)
  })

  it('tiene al menos las 10 aguadas que reparte el backend entre vecinas (historia.CANTIDAD_TONOS)', () => {
    expect(tema.aguadas.length).toBeGreaterThanOrEqual(10)
  })

  it('la textura sale de los colores del tema', () => {
    const { color, filete } = tema.textura
    const propios = Object.values(tema.ui)
    expect(color).toMatch(/^#[0-9a-f]{6}$/i)
    expect(propios).toContain(color)
    if (filete) expect(propios).toContain(filete)
    // Lo que escribe en las variables: el color de la textura, su versión con transparencia o el del filete.
    const permitidos = [color, filete].filter(Boolean)
    const sinAlfa = (rgba: string) => rgba.replace(/, [0-9.]+\)$/, '')
    for (const valor of Object.values(variablesTextura(tema.textura))) {
      for (const [hex] of valor.matchAll(/#[0-9a-f]{6}/gi)) expect(permitidos).toContain(hex)
      for (const [rgba] of valor.matchAll(/rgba\([^)]*\)/g)) expect(sinAlfa(rgba)).toBe(sinAlfa(conAlfa(color, 1)))
      for (const [codificado] of valor.matchAll(/%23[0-9a-f]{6}/gi)) expect(permitidos).toContain(decodeURIComponent(codificado))
    }
  })

  it('con el grano encima, el texto se sigue leyendo sobre el panel', () => {
    const { tipo, color, opacidadPanel } = tema.textura
    if (opacidadPanel === 0 || tipo === 'ninguna') return
    // El peor punto: donde el ruido es pleno (ver grano en textura.ts, que multiplica la opacidad por 1,6).
    const peor = mezclar(tema.ui.papel, color, Math.min(1, opacidadPanel * 1.6))
    expect(contraste(tema.ui.tinta, peor)).toBeGreaterThanOrEqual(4.5)
    expect(contraste(tema.ui.tenue, peor)).toBeGreaterThanOrEqual(4.5)
  })

  it('el texto se lee sobre el papel', () => {
    const { papel, papelHondo, tinta, tenue, carminOscuro, activo, activoTexto } = tema.ui
    expect(contraste(tinta, papel)).toBeGreaterThanOrEqual(4.5)
    expect(contraste(tenue, papel)).toBeGreaterThanOrEqual(4.5)
    expect(contraste(tenue, papelHondo)).toBeGreaterThanOrEqual(4.5)
    expect(contraste(carminOscuro, papel)).toBeGreaterThanOrEqual(4.5)
    expect(contraste(activoTexto, activo)).toBeGreaterThanOrEqual(4.5)
  })

  it('lo visitado y los deseos se separan de la tierra sin visitar', () => {
    const { visitada, hogar, deseo } = tema.estados
    const tierra = tema.mapa.noVisitado
    expect(contraste(visitada, tierra)).toBeGreaterThanOrEqual(3)
    expect(contraste(hogar, tierra)).toBeGreaterThanOrEqual(3)
    expect(contraste(deseo, tierra)).toBeGreaterThanOrEqual(3)
  })

  it('los personajes se separan de la tierra, de lo visitado y de su borde', () => {
    const { personaje, noVisitado, halo } = tema.mapa
    expect(contraste(personaje, noVisitado)).toBeGreaterThanOrEqual(3)
    expect(contraste(personaje, halo)).toBeGreaterThanOrEqual(3)
    expect(distancia(personaje, tema.estados.visitada)).toBeGreaterThanOrEqual(0.15)
  })

  it('el globo de los errores se entiende: la cara sobre el mar y la tierra, y una separada del otro', () => {
    const { mar, tierra } = tema.globo
    expect(contraste(tema.ui.tinta, mar)).toBeGreaterThanOrEqual(4.5)
    expect(contraste(tema.ui.tinta, tierra)).toBeGreaterThanOrEqual(4.5)
    expect(distancia(mar, tierra)).toBeGreaterThanOrEqual(0.05)
  })

  describe('las aguadas de las épocas', () => {
    const entintadas = tema.aguadas.map(([entintada]) => entintada)
    const diluidas = tema.aguadas.map(([, diluida]) => diluida)

    it('no se confunden con lo visitado ni con el deseo', () => {
      for (const entintada of entintadas) {
        expect(distancia(entintada, tema.estados.visitada), entintada).toBeGreaterThanOrEqual(0.1)
        expect(distancia(entintada, tema.estados.deseo), entintada).toBeGreaterThanOrEqual(0.1)
      }
    })

    it('lo pisado se separa de lo no pisado de la misma entidad', () => {
      const minimo = tema.esquema === 'dark' ? 3.5 : 1.9
      for (const [entintada, diluida] of tema.aguadas) {
        expect(contraste(entintada, diluida), entintada).toBeGreaterThanOrEqual(minimo)
      }
    })

    it('lo no pisado se separa de la tierra sin visitar', () => {
      for (const diluida of diluidas) {
        expect(distancia(diluida, tema.mapa.noVisitado), diluida).toBeGreaterThanOrEqual(0.04)
      }
    })

    it('dos vecinas no se confunden', () => {
      expect(menorDistancia(entintadas)).toBeGreaterThanOrEqual(0.04)
      expect(menorDistancia(diluidas)).toBeGreaterThanOrEqual(0.02)
    })
  })

  it('el hogar no se confunde con lo visitado', () => {
    expect(distancia(tema.estados.hogar, tema.estados.visitada)).toBeGreaterThanOrEqual(0.15)
  })
})

it('el tema por defecto es el atlas', () => {
  expect(TEMA_POR_DEFECTO).toBe(atlas)
})

const COLOR_LITERAL = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi

it('index.css no define colores propios: todos vienen del tema', () => {
  expect(css.match(COLOR_LITERAL)).toBeNull()
})

it('el globo y las pantallas de error tampoco', () => {
  const archivos = import.meta.glob<string>(
    ['../globo/*.{ts,tsx}', '../pantallas/*.{ts,tsx}'], { query: '?raw', import: 'default', eager: true },
  )
  expect(Object.keys(archivos).length).toBeGreaterThan(3)
  for (const [ruta, codigo] of Object.entries(archivos)) expect(codigo.match(COLOR_LITERAL), ruta).toBeNull()
  expect(cssPantalla.match(COLOR_LITERAL)).toBeNull()
})

// La imagen exportada se dibuja en un canvas, sin CSS: también tiene que sacar todo color del tema.
const lamina = import.meta.glob<string>(
  ['../lamina/*.ts', '!../lamina/*.test.ts'], { query: '?raw', import: 'default', eager: true },
)

it('la lámina existe para revisarla', () => {
  expect(Object.keys(lamina).length).toBeGreaterThan(0)
})

it.each(Object.entries(lamina))('%s no define colores propios', (_, codigo) => {
  expect(codigo.match(COLOR_LITERAL)).toBeNull()
})

// La vitrina la pinta Three.js en un canvas: sus colores salen de `tema.vitrina`, como los de la lámina.
const vitrina = import.meta.glob<string>(
  ['../vitrina/*.ts', '../vitrina/estilos/*.ts', '!../vitrina/*.test.ts', '../components/Vitrina.tsx'], { query: '?raw', import: 'default', eager: true },
)

it('la vitrina existe para revisarla', () => {
  expect(Object.keys(vitrina).length).toBeGreaterThan(3)
})

it.each(Object.entries(vitrina))('%s no define colores propios', (_, codigo) => {
  expect(codigo.match(COLOR_LITERAL)).toBeNull()
})

describe.each(Object.values(TEMAS))('la vitrina de $nombre', (tema) => {
  const { vitrina: v } = tema
  it('el título y la ayuda se leen sobre el fondo', () => {
    expect(contraste(v.texto, v.fondo)).toBeGreaterThanOrEqual(4.5)
    expect(contraste(v.textoTenue, v.fondo)).toBeGreaterThanOrEqual(4.5)
  })
  if (v.estilo === 'gabinete') {
    it('lo que falta de un diorama se ve sobre el fondo del nicho', () => {
      expect(distancia(v.grabado, v.fondoNicho)).toBeGreaterThanOrEqual(0.15)
    })
    it('la placa se lee sobre su metal', () => {
      for (const metal of v.placa.metal) expect(contraste(v.placa.tinta, metal), metal).toBeGreaterThanOrEqual(3)
    })
  } else if (v.estilo === 'maqueta') {
    it('lo cumplido, lo que falta y la maqueta no se confunden', () => {
      expect(distancia(v.cumplido, v.maqueta)).toBeGreaterThanOrEqual(0.15)
      expect(distancia(v.canto, v.maqueta)).toBeGreaterThanOrEqual(0.15)
      expect(distancia(v.canto, v.cumplido)).toBeGreaterThanOrEqual(0.15)
      expect(distancia(v.agua, v.maqueta)).toBeGreaterThanOrEqual(0.08)
    })
    it('la tarjeta se lee', () => {
      expect(contraste(v.tarjeta.tinta, v.tarjeta.papel)).toBeGreaterThanOrEqual(4.5)
      expect(contraste(v.tarjeta.tenue, v.tarjeta.papel)).toBeGreaterThanOrEqual(4.5)
      expect(contraste(v.tarjeta.barra, v.tarjeta.riel)).toBeGreaterThanOrEqual(3)
    })
  } else if (v.estilo === 'plano') {
    it('lo cumplido, lo que falta y la escenografía se ven sobre el papel', () => {
      expect(contraste(v.tinta, v.papel)).toBeGreaterThanOrEqual(4.5)
      expect(contraste(v.falta, v.papel)).toBeGreaterThanOrEqual(4.5)
      expect(contraste(v.cumplido, v.papel)).toBeGreaterThanOrEqual(3)
      expect(distancia(v.escena, v.papel)).toBeGreaterThanOrEqual(0.15)
      expect(distancia(v.cumplido, v.falta)).toBeGreaterThanOrEqual(0.15)
    })
  } else {
    it('lo cumplido, lo que falta y la escenografía no se confunden', () => {
      expect(distancia(v.cumplido, v.senial)).toBeGreaterThanOrEqual(0.15)
      expect(distancia(v.cumplido, v.escena)).toBeGreaterThanOrEqual(0.15)
      expect(distancia(v.senial, v.escena)).toBeGreaterThanOrEqual(0.08)
    })
    it('los hologramas y el rótulo se ven sobre el fondo', () => {
      for (const color of [v.cumplido, v.senial, v.texto]) expect(contraste(color, v.fondo), color).toBeGreaterThanOrEqual(4.5)
    })
  }
})

it('variablesCss pasa los nombres a guiones y suma las fuentes', () => {
  const variables = variablesCss(atlas)
  expect(variables['--papel-hondo']).toBe(atlas.ui.papelHondo)
  expect(variables['--carmin-oscuro']).toBe(atlas.ui.carminOscuro)
  expect(variables['--titulo']).toBe(atlas.fuentes.titulo)
  expect(variables['--radio-control']).toBe(atlas.forma.radioControl)
})

// La jerarquía de letras: las versalitas (o mayúsculas, según el tema) de la letra de etiqueta van solo en las
// pestañas y los títulos de sección. Si todo las lleva, compiten entre sí y nada se distingue (ver DESIGN.md).
const CON_LETRA_DE_ETIQUETA = ['.panel h3', '.panel .pestanias button']

it('la letra de etiqueta va solo en las pestañas y los títulos de sección', () => {
  const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const usan = [...sinComentarios.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, , bloque]) => /var\(--(etiqueta|caso-etiqueta|escala-etiqueta|espaciado-etiqueta)\)/.test(bloque))
    .map(([, selector]) => selector.trim().replace(/\s+/g, ' '))
  expect(usan.sort()).toEqual([...CON_LETRA_DE_ETIQUETA].sort())
})
