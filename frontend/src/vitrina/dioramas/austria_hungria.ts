import * as THREE from 'three'
import type { Constructor, Pieza } from '../piezas'
import { caja, cilindro, cono, esfera, PI, pieza, suelo } from '../piezas'

/** Un arco plano de la rueda, de `a0` a `a1` y centrado en el eje, con `prof` de espesor. */
function arco(adentro: number, afuera: number, a0: number, a1: number, prof: number) {
  const lados = 3, punto = (r: number, k: number) => {
    const a = a0 + ((a1 - a0) * k) / lados
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)
  }
  const ks = Array.from({ length: lados + 1 }, (_, k) => k)
  const forma = new THREE.Shape([...ks.map((k) => punto(afuera, k)), ...ks.reverse().map((k) => punto(adentro, k))])
  return new THREE.ExtrudeGeometry(forma, { depth: prof, bevelEnabled: false }).translate(0, 0, -prof / 2)
}

/** El vagoncito de una cabina, con dos ventanas que lo pasan de lado a lado. */
function vagon(ancho: number, alto: number, prof: number) {
  const x = ancho / 2, y = alto / 2, m = 0.016, y0 = -0.022, y1 = y - 0.022
  const forma = new THREE.Shape([[-x, -y], [x, -y], [x, y], [-x, y]].map(([u, v]) => new THREE.Vector2(u, v)))
  for (const [x0, x1] of [[-x + m, -m / 2], [m / 2, x - m]]) {
    forma.holes.push(new THREE.Path([[x0, y0], [x0, y1], [x1, y1], [x1, y0]].map(([u, v]) => new THREE.Vector2(u, v))))
  }
  return new THREE.ExtrudeGeometry(forma, { depth: prof, bevelEnabled: false }).translate(0, 0, -prof / 2)
}

/** El techo, de costados inclinados, de un vagoncito, apoyado en y = 0. */
function techo(ancho: number, alto: number, prof: number) {
  const x = ancho / 2
  const forma = new THREE.Shape([[-x, 0], [x, 0], [x * 0.6, alto], [-x * 0.6, alto]].map(([u, v]) => new THREE.Vector2(u, v)))
  return new THREE.ExtrudeGeometry(forma, { depth: prof, bevelEnabled: false }).translate(0, 0, -prof / 2)
}

/**
 * La noria del Prater de Viena, de 1897, de frente. Cada país es una cabina con su tramo de los dos aros y sus rayos:
 * la rueda se cierra a medida que se viaja. Los soportes y el parque son escenografía; con el logro completo se
 * prenden las luces.
 */
export const austria_hungria: Constructor = (L, { diorama: D, madera }) => {
  const P: Pieza[] = [suelo(D.vegetacion)]
  const EJE = 0.655, RADIO = 0.36, CABINAS = 0.47, ARO = 0.085
  const total = L.objetivos.length, paso = (2 * PI) / total
  L.objetivos.forEach((_, o) => {
    // Desde arriba y como el reloj, corridas medio paso: abajo quedan dos cabinas y entre las de al lado pasan los soportes.
    const a = PI / 2 - (o + 0.5) * paso, x = Math.cos(a), y = Math.sin(a)
    for (const z of [-ARO, ARO]) {
      P.push(pieza(arco(RADIO - 0.03, RADIO, a - paso / 2 + 0.012, a + paso / 2 - 0.012, 0.03), D.muroSombra, [0, EJE, z], o))
      const largo = RADIO - 0.03 - 0.06
      P.push(pieza(caja(largo, 0.014, 0.014), D.muroSombra, [x * (0.06 + largo / 2), EJE + y * (0.06 + largo / 2), z], o, [0, 0, a]))
    }
    // El travesaño que une los dos aros, y la cabina, siempre derecha.
    P.push(pieza(caja(0.03, 0.03, 2 * ARO), D.muroSombra, [x * (RADIO - 0.015), EJE + y * (RADIO - 0.015), 0], o, [0, 0, a]))
    const cx = x * CABINAS, cy = EJE + y * CABINAS
    P.push(pieza(vagon(0.18, 0.13, 0.2), D.acento, [cx, cy - 0.015, 0], o))
    P.push(pieza(techo(0.204, 0.036, 0.224), D.muro, [cx, cy + 0.05, 0], o))
  })
  // El eje y los soportes en A, uno de cada lado, que pasan entre las cabinas.
  P.push(pieza(cilindro(0.05, 0.05, 0.4, 12), D.roca, [0, EJE, 0], 'escena', [PI / 2, 0, 0]))
  for (const z of [-0.18, 0.18]) {
    for (const lado of [-1, 1]) {
      const alto = EJE - 0.06, dx = alto * Math.tan(PI / 6)
      P.push(pieza(caja(0.024, Math.hypot(alto, dx), 0.024), D.roca, [lado * dx / 2, 0.06 + alto / 2, z], 'escena', [0, 0, lado * PI / 6]))
      P.push(pieza(caja(0.08, 0.03, 0.08), D.roca, [lado * dx, 0.075, z], 'escena'))
    }
  }
  // El parque: el andén, una calesita y los castaños de la avenida.
  P.push(pieza(caja(0.36, 0.02, 0.3), D.arena, [0, 0.07, 0], 'escena'))
  const [kx, kz] = [-0.53, 0.3]
  P.push(pieza(cilindro(0.11, 0.11, 0.02, 10), madera, [kx, 0.07, kz], 'escena'))
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * 2 * PI
    P.push(pieza(caja(0.012, 0.08, 0.012), D.muro, [kx + Math.cos(a) * 0.09, 0.12, kz + Math.sin(a) * 0.09], 'escena'))
  }
  P.push(pieza(cono(0.13, 0.07, 10), D.ocre, [kx, 0.195, kz], 'escena'))
  for (const [tx, tz, t] of [[0.57, 0.24, 1], [0.42, -0.42, 1.2], [-0.42, -0.42, 1.2], [-0.62, -0.12, 1.1]]) {
    P.push(pieza(cilindro(0.012 * t, 0.016 * t, 0.08 * t, 6), madera, [tx, 0.06 + 0.04 * t, tz], 'escena'))
    P.push(pieza(esfera(0.07 * t, 7, 5), D.salvia, [tx, 0.06 + 0.13 * t, tz], 'escena'))
  }
  // Las luces de la rueda, entre cabina y cabina, y el disco dorado del eje.
  for (let k = 0; k < total; k++) {
    const a = PI / 2 - k * paso
    P.push(pieza(esfera(0.022, 8, 6), D.ocre, [Math.cos(a) * (RADIO + 0.03), EJE + Math.sin(a) * (RADIO + 0.03), ARO], 'todos'))
  }
  P.push(pieza(cilindro(0.075, 0.075, 0.02, 12), D.ocre, [0, EJE, 0.212], 'todos', [PI / 2, 0, 0]))
  return { piezas: P }
}
