import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, objetivoDe, PI, pieza, suelo } from '../piezas'

/** La cordillera con el camino del Inca: un tambo por país, y el tramo que llega hasta él. */
export const qhapaq_nan: Constructor = (L, { diorama: D }) => {
  const P: Pieza[] = [suelo(D.tierra)]
  ;([[-0.45, -0.35, 0.55], [-0.1, -0.5, 0.7], [0.3, -0.42, 0.5], [0.52, -0.1, 0.4], [-0.55, 0.05, 0.38]] as const)
    .forEach(([x, z, h]) => {
      P.push(pieza(cono(0.24, h, 5), D.roca, [x, 0.06 + h / 2, z], 'escena', [0, x * 3, 0]))
      P.push(pieza(cono(0.09, h * 0.33, 5), D.nieve, [x, 0.06 + h - h * 0.165 + 0.005, z], 'escena', [0, x * 3, 0]))
    })
  const paises = ['COL', 'ECU', 'PER', 'BOL', 'CHL', 'ARG']
  const ruta = paises.map((_, i) => {
    const t = i / (paises.length - 1)
    return [Math.sin(t * PI * 2.2) * 0.32, -0.15 + t * 0.7] as const
  })
  paises.forEach((codigo, i) => {
    const o = objetivoDe(L, codigo)
    const [x, z] = ruta[i]
    P.push(pieza(cilindro(0.05, 0.055, 0.07, 8), D.muroSombra, [x, 0.095, z], o))
    P.push(pieza(cono(0.075, 0.08, 8), D.ocre, [x, 0.17, z], o))
    if (i === 0) return
    const [px, pz] = ruta[i - 1], dx = x - px, dz = z - pz
    P.push(pieza(caja(0.04, 0.02, Math.hypot(dx, dz)), D.muro, [(x + px) / 2, 0.07, (z + pz) / 2], o, [0, Math.atan2(dx, dz), 0]))
  })
  return { piezas: P }
}
