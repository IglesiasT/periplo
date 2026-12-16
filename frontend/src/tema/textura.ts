import type { Textura } from './tipos'

/** Lo que la textura le pone a una superficie: la imagen y su tamaño, como valores de `background-image` y
 *  `background-size`. Sin textura, `none`. */
export interface Superficie {
  imagen: string
  tamanio: string
}

const LISA: Superficie = { imagen: 'none', tamanio: 'auto' }

/** `#rrggbb` con transparencia, como `rgba(…)`. */
export function conAlfa(hex: string, alfa: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgba(${r}, ${g}, ${b}, ${Number(alfa.toFixed(3))})`
}

/** Ruido de papel: un SVG con `feTurbulence`. El ruido decide dónde hay pigmento y el color del tema lo pinta; la
 *  opacidad va adentro, así el mismo grano sirve más fuerte en el mapa y más suave en el panel. */
function grano(color: string, opacidad: number): Superficie {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'>`
    + `<filter id='g' x='0' y='0' width='100%' height='100%'>`
    + `<feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch' result='ruido'/>`
    + `<feColorMatrix in='ruido' values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${Number((opacidad * 1.6).toFixed(3))} 0 0 0 0' result='alfa'/>`
    + `<feFlood flood-color='${color}'/><feComposite in2='alfa' operator='in'/></filter>`
    + `<rect width='100%' height='100%' filter='url(#g)'/></svg>`
  return { imagen: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, tamanio: '240px 240px' }
}

function superficie({ tipo, color }: Textura, opacidad: number): Superficie {
  if (opacidad <= 0) return LISA
  switch (tipo) {
    case 'grano':
      return grano(color, opacidad)
    case 'vineta':
      // Los bordes se apagan, como la Tierra que se curva fuera de la vista.
      return { imagen: `radial-gradient(ellipse at center, transparent 55%, ${conAlfa(color, opacidad)} 100%)`, tamanio: '100% 100%' }
    case 'reticula': {
      const linea = conAlfa(color, opacidad)
      return {
        imagen: `linear-gradient(${linea} 1px, transparent 1px), linear-gradient(90deg, ${linea} 1px, transparent 1px)`,
        tamanio: '48px 48px',
      }
    }
    case 'trama':
      return { imagen: `radial-gradient(${conAlfa(color, opacidad)} 0.8px, transparent 1.2px)`, tamanio: '6px 6px' }
    case 'ninguna':
      return LISA
  }
}

/** Las variables CSS de la textura: la del mapa, la del panel, su mezcla y el filete alrededor del mapa. */
export function variablesTextura(textura: Textura): Record<string, string> {
  const mapa = superficie(textura, textura.opacidadMapa)
  const panel = superficie(textura, textura.opacidadPanel)
  return {
    '--textura-mapa': mapa.imagen,
    '--textura-mapa-tam': mapa.tamanio,
    '--textura-panel': panel.imagen,
    '--textura-panel-tam': panel.tamanio,
    '--textura-mezcla': textura.mezcla,
    '--filete-mapa': textura.filete ? `3px double ${textura.filete}` : 'none',
  }
}
