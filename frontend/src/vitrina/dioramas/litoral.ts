import * as THREE from 'three'
import type { Constructor, Pieza } from '../piezas'
import { bandera, caja, cilindro, cono, objetivoDe, PI, pieza, suelo } from '../piezas'

/**
 * La llanura verde entre el Paraná y el Uruguay: el Monumento a la Bandera en la orilla santafesina, las palmeras
 * de El Palmar entre los dos ríos, los esteros del Iberá y, al norte, las Cataratas en la selva.
 */
export const litoral: Constructor = (L, { diorama: D }) => {
  const [santaFe, entreRios, corrientes, misiones] = ['AR-S', 'AR-E', 'AR-W', 'AR-N'].map((c) => objetivoDe(L, c))
  const P: Pieza[] = [suelo(D.salvia)]
  const y = 0.06
  const rio = (puntos: [number, number][], ancho: number) => puntos.slice(1).forEach(([x, z], i) => {
    const [px, pz] = puntos[i], dx = x - px, dz = z - pz
    P.push(pieza(caja(ancho, 0.012, Math.hypot(dx, dz) + ancho * 0.6), D.agua, [(x + px) / 2, y + 0.006, (z + pz) / 2], 'escena', [0, Math.atan2(dx, dz), 0]))
  })
  // El Paraná baja del fondo hacia la izquierda; el Uruguay, por la derecha.
  rio([[0.05, -0.68], [-0.04, -0.32], [-0.14, 0.02], [-0.2, 0.34], [-0.3, 0.64]], 0.11)
  rio([[0.56, -0.38], [0.5, 0], [0.42, 0.38], [0.3, 0.62]], 0.07)
  // Santa Fe: el Monumento a la Bandera, con su torre y la bandera arriba.
  P.push(pieza(caja(0.22, 0.04, 0.09), D.muro, [-0.46, y + 0.02, 0.26], santaFe))
  P.push(pieza(caja(0.06, 0.22, 0.06), D.muro, [-0.41, y + 0.11, 0.26], santaFe))
  P.push(pieza(cilindro(0.004, 0.004, 0.1, 4), D.muroSombra, [-0.41, y + 0.27, 0.26], santaFe))
  const tela = new THREE.PlaneGeometry(0.1, 0.066, 10, 3)
  tela.translate(0.05, 0, 0)
  P.push(pieza(tela, D.blanco, [-0.41, y + 0.29, 0.26], santaFe, undefined, { bandera: bandera('ARG') }))
  // Entre Ríos: las palmeras yatay de El Palmar.
  ;([[0.12, 0.3, 0.36], [0.24, 0.42, 0.3], [0.04, 0.5, 0.32]] as const).forEach(([x, z, alto]) => {
    P.push(pieza(cilindro(0.012, 0.017, alto, 5), D.ocre, [x, y + alto / 2, z], entreRios))
    for (let j = 0; j < 6; j++) {
      const a = j * 1.05
      P.push(pieza(cono(0.026, 0.16, 3), D.vegetacion, [x + Math.cos(a) * 0.06, y + alto, z + Math.sin(a) * 0.05], entreRios,
        [PI / 2 - 0.45, 0, a + PI / 2]))
    }
  })
  // Corrientes: los esteros del Iberá, con sus juncos y un carpincho.
  P.push(pieza(cilindro(0.15, 0.15, 0.01, 20), D.agua, [0.2, y + 0.005, -0.12], corrientes))
  ;([[0.08, -0.2], [0.1, -0.04], [0.32, -0.18], [0.3, -0.02], [0.18, 0.02]] as const).forEach(([x, z]) => {
    P.push(pieza(cono(0.012, 0.09, 4), D.vegetacion, [x, y + 0.045, z], corrientes))
  })
  P.push(pieza(caja(0.06, 0.03, 0.035), D.ocre, [0.22, y + 0.025, -0.12], corrientes))
  P.push(pieza(caja(0.025, 0.022, 0.028), D.ocre, [0.255, y + 0.03, -0.12], corrientes))
  // Misiones: las Cataratas, un barranco en curva con los saltos, y la selva detrás.
  ;([-0.5, 0, 0.5] as const).forEach((a, i) => {
    const x = 0.3 + Math.sin(a) * 0.17, z = -0.42 - Math.cos(a) * 0.1 + 0.1
    P.push(pieza(caja(0.13, 0.2, 0.09), D.roca, [x, y + 0.1, z], misiones, [0, -a, 0]))
    P.push(pieza(caja(0.08 - i * 0.012, 0.18, 0.012), D.hielo, [x + Math.sin(a) * 0.05, y + 0.095, z + Math.cos(a) * 0.05], misiones, [0, -a, 0]))
  })
  P.push(pieza(cilindro(0.1, 0.1, 0.008, 16), D.agua, [0.3, y + 0.004, -0.24], misiones))
  ;([[0.18, -0.6], [0.32, -0.64], [0.46, -0.56], [0.24, -0.52], [0.42, -0.48]] as const).forEach(([x, z], i) => {
    P.push(pieza(cono(0.07, 0.2 + (i % 2) * 0.06, 6), D.vegetacion, [x, y + 0.2 + (i % 2) * 0.03, z], misiones))
  })
  return { piezas: P }
}
