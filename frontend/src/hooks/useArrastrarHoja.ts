import { type PointerEvent, type RefObject, useRef } from 'react'
import { type Posicion, posicionAlSoltar } from '../hoja'

// Hasta acá es un toque con el dedo que tembló, no un arrastre.
const MINIMO = 6

/** Los eventos de lo que se arrastra (el asa de la hoja). Mientras se mueve, el alto se escribe directo en la hoja, sin
 *  volver a dibujar el panel en cada cuadro; al soltarla, `onSoltar` dice a cuál de las tres alturas va. */
export function useArrastrarHoja(hoja: RefObject<HTMLElement | null>, onSoltar: (posicion: Posicion) => void) {
  const arrastre = useRef<{ desde: number; alto: number; y: number; cuando: number; velocidad: number; movio: boolean } | null>(null)

  const soltar = () => {
    arrastre.current = null
    hoja.current?.style.removeProperty('height')
    hoja.current?.style.removeProperty('transition')
  }

  return {
    onPointerDown: (e: PointerEvent) => {
      if (!hoja.current || !e.isPrimary) return
      arrastre.current = {
        desde: e.clientY, alto: hoja.current.offsetHeight, y: e.clientY, cuando: e.timeStamp, velocidad: 0, movio: false,
      }
    },
    onPointerMove: (e: PointerEvent) => {
      const a = arrastre.current
      if (!a || !hoja.current) return
      if (!a.movio) {
        if (Math.abs(e.clientY - a.desde) < MINIMO) return
        a.movio = true
        // Recién ahora: si se capturara al apoyar el dedo, el toque no llegaría a los botones del asa.
        e.currentTarget.setPointerCapture(e.pointerId)
        hoja.current.style.setProperty('transition', 'none')
      }
      a.velocidad = (a.y - e.clientY) / Math.max(1, e.timeStamp - a.cuando)
      a.y = e.clientY
      a.cuando = e.timeStamp
      hoja.current.style.setProperty('height', `${Math.max(0, a.alto + a.desde - e.clientY)}px`)
    },
    onPointerUp: (e: PointerEvent) => {
      const a = arrastre.current
      soltar()
      // Quedarse quieto antes de soltar no es un empujón, aunque se haya llegado rápido.
      if (a?.movio) onSoltar(posicionAlSoltar(a.alto + a.desde - e.clientY, window.innerHeight, e.timeStamp - a.cuando > 80 ? 0 : a.velocidad))
    },
    onPointerCancel: soltar,
  }
}
