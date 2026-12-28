/* Los dioramas que son un mapa en relieve comparten esto: la tierra, los cerros, los ríos y los emblemas por lon/lat. */
import * as THREE from 'three'
import type { Colores, Pieza } from '../piezas'
import { caja, cilindro, cono, PI, pieza } from '../piezas'

export type Lugar = [number, number]
/** Una pieza de un emblema, relativa a su lugar: geometría, color, posición y, si hace falta, giro y extras. */
export type Parte = [THREE.BufferGeometry, string, Pieza['p'], Pieza['r']?, Partial<Pieza>?]

/**
 * Un mapa en relieve sobre el agua: la tierra recortada con su contorno y, encima, montañas, ríos, caminos y un
 * emblema por objetivo, todo ubicado por lon/lat. `centro` es lo que cae en el medio del diorama y `escala` cuánto
 * mide un grado; el norte queda al fondo. Los emblemas van `tam` veces más grandes que el mapa: si no, en el nicho
 * no se distinguen.
 */
export function mapa(P: Pieza[], { diorama: D }: Colores, contorno: Lugar[], [lon0, lat0]: Lugar, escala: number, tam: number) {
  const proyectar = ([lon, lat]: Lugar) => [(lon - lon0) * escala, -(lat - lat0) * escala] as const
  P.push(pieza(cilindro(0.78, 0.8, 0.05, 32), D.agua, [0, 0.025, 0], 'escena'))
  const forma = new THREE.Shape(contorno.map((lugar) => {
    const [x, z] = proyectar(lugar)
    return new THREE.Vector2(x, -z)
  }))
  const tierra = new THREE.ExtrudeGeometry(forma, { depth: 0.05, bevelEnabled: false })
  tierra.rotateX(-PI / 2)
  P.push(pieza(tierra, D.tierra, [0, 0.05, 0], 'escena'))
  const y = 0.1
  return {
    /** Cerros nevados de escenografía, como la cordillera. */
    montanias(lugares: Lugar[]) {
      for (const lugar of lugares) {
        const [x, z] = proyectar(lugar)
        P.push(pieza(cono(0.035, 0.07, 5), D.roca, [x, y + 0.035, z], 'escena'))
        P.push(pieza(cono(0.014, 0.025, 5), D.nieve, [x, y + 0.058, z], 'escena'))
      }
    },
    /** Una línea apoyada sobre la tierra: un río, o un camino. Con `o`, el tramo de una etapa; con `alto`, un muro. */
    linea(lugares: Lugar[], color: string, ancho = 0.012, o: Pieza['o'] = 'escena', alto = 0.004) {
      const puntos = lugares.map(proyectar)
      puntos.slice(1).forEach(([x, z], i) => {
        const [px, pz] = puntos[i], dx = x - px, dz = z - pz
        P.push(pieza(caja(ancho, alto, Math.hypot(dx, dz)), color, [(x + px) / 2, y + alto / 2, (z + pz) / 2], o, [0, Math.atan2(dx, dz), 0]))
      })
    },
    emblema(o: Pieza['o'], lugar: Lugar, partes: Parte[]) {
      const [x, z] = proyectar(lugar)
      for (const [g, c, [dx, dy, dz], r, extra] of partes) {
        g.scale(tam, tam, tam)
        P.push(pieza(g, c, [x + dx * tam, y + dy * tam, z + dz * tam], o, r, extra))
      }
    },
  }
}
