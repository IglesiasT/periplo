// La página que abre dioramas.mjs: monta la vitrina de verdad con un solo logro y un avance simulado, sin el resto de
// la app. Cada celda es una vitrina entera, con el estilo de su tema.
import { TEMAS } from '/src/tema/index.ts'
import { DIORAMAS } from '/src/vitrina/dioramas/index.ts'
import { fuentesDe } from '/src/vitrina/comun.ts'
import { montarVitrina } from '/src/vitrina/escena.ts'
import { codigoDe, logroSimulado, OBJETIVOS, revisarDiorama } from '/src/vitrina/simulado.ts'

const espera = (ms) => new Promise((r) => setTimeout(r, ms))
let montadas = []

/** `nada`, `mitad` (uno sí y uno no), `completo` o los códigos cumplidos separados por + (`ITA+FRA`). */
function cumplidoSegun(id, avance) {
  if (avance === 'nada') return () => false
  if (avance === 'mitad') return (i) => i % 2 === 0
  if (avance === 'completo') return () => true
  const codigos = avance.split('+'), hay = OBJETIVOS[id].map(codigoDe)
  const raros = codigos.filter((c) => !hay.includes(c))
  if (raros.length) throw new Error(`${id} no tiene ${raros.join(', ')}. Tiene ${hay.join(', ')}`)
  return (_, codigo) => codigos.includes(codigo)
}

window.dioramas = {
  temas: Object.keys(TEMAS),

  /** Carga el diorama aunque todavía no esté en DIORAMAS, así se puede probar antes de sumarlo. */
  async cargar(id) {
    if (!OBJETIVOS[id]) throw new Error(`no hay un logro "${id}" en simulado.ts`)
    if (!DIORAMAS[id]) {
      const modulo = await import(/* @vite-ignore */ `/src/vitrina/dioramas/${id}.ts`)
      if (!modulo[id]) throw new Error(`dioramas/${id}.ts no exporta "${id}"`)
      DIORAMAS[id] = modulo[id]
    }
    const { piezas } = DIORAMAS[id](logroSimulado(id, () => true), { diorama: TEMAS.atlas.vitrina.diorama, madera: TEMAS.atlas.vitrina.madera })
    const triangulos = piezas.reduce((n, { g }) => n + (g.index ?? g.attributes.position).count / 3, 0)
    return { problemas: revisarDiorama(id, DIORAMAS[id]), piezas: piezas.length, triangulos, objetivos: OBJETIVOS[id].length }
  },

  /**
   * Monta una fila de celdas `{ tema, avance, vista, giro, ancho, alto }`. La vista `cerca` es la de un logro elegido
   * y `estante` la general, del tamaño con que se ve de lejos. `giro`, en grados, lo gira como si se lo arrastrara.
   */
  async montar(id, celdas) {
    for (const escena of montadas) escena.destruir()
    const fila = document.getElementById('fila')
    fila.replaceChildren()
    document.getElementById('hoja').replaceChildren()
    montadas = await Promise.all(celdas.map(async ({ tema: nombre, avance, vista, giro = 0, ancho, alto, titulo }) => {
      const tema = TEMAS[nombre]
      const figura = document.createElement('figure'), canvas = document.createElement('canvas'), pie = document.createElement('figcaption')
      canvas.style.width = `${ancho}px`
      canvas.style.height = `${alto}px`
      pie.textContent = titulo
      figura.append(canvas, pie)
      fila.append(figura)
      await Promise.all(fuentesDe(tema.vitrina).map((fuente) => document.fonts.load(fuente)))
      const escena = await new Promise((listo) => {
        const e = montarVitrina(canvas, {
          logros: [logroSimulado(id, cumplidoSegun(id, avance))],
          vitrina: tema.vitrina,
          filtroBandera: tema.forma.filtroBandera,
          novedades: new Map(),
          reducirMovimiento: true,
          alElegir: () => {},
          alListo: () => listo(e),
          margenes: () => ({ izquierda: 0, ficha: 0 }),
        })
        e.enfocar(vista === 'cerca' ? id : null)
      })
      if (giro) {
        // Un arrastre gira 0,01 radianes por píxel, y la escena lo suma de a poco.
        const x = 100 + (giro * Math.PI) / 180 / 0.01
        canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 10 }))
        canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: 10 }))
        window.dispatchEvent(new PointerEvent('pointerup'))
        canvas.dispatchEvent(new PointerEvent('pointerleave'))
      }
      return escena
    }))
    // La cámara llega a su lugar de a poco, según el tiempo y no según los cuadros.
    await espera(1800)
    const { width, height } = fila.getBoundingClientRect()
    return { ancho: Math.ceil(width), alto: Math.ceil(height) }
  },

  /** Las filas ya capturadas, una debajo de la otra. */
  async juntar(imagenes) {
    for (const escena of montadas) escena.destruir()
    montadas = []
    document.getElementById('fila').replaceChildren()
    const hoja = document.getElementById('hoja')
    hoja.replaceChildren(...imagenes.map((datos) => Object.assign(new Image(), { src: `data:image/png;base64,${datos}` })))
    await Promise.all([...hoja.children].map((imagen) => imagen.decode()))
    const alto = Math.ceil(hoja.getBoundingClientRect().height), ancho = Math.max(...[...hoja.children].map((i) => i.naturalWidth))
    return { ancho, alto }
  },
}
