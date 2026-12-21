import { type RefObject, useEffect } from 'react'

/** Cierra un <details> con un click afuera o con Escape, como cualquier menú. */
export function useCerrarDesplegable(desplegable: RefObject<HTMLDetailsElement | null>) {
  useEffect(() => {
    const cerrarSiAfuera = (evento: PointerEvent) => {
      const elemento = desplegable.current
      if (elemento?.open && !elemento.contains(evento.target as Node)) elemento.open = false
    }
    const cerrarConEscape = (evento: KeyboardEvent) => {
      const elemento = desplegable.current
      if (evento.key !== 'Escape' || !elemento?.open) return
      elemento.open = false
      elemento.querySelector('summary')?.focus()
    }
    document.addEventListener('pointerdown', cerrarSiAfuera)
    document.addEventListener('keydown', cerrarConEscape)
    return () => {
      document.removeEventListener('pointerdown', cerrarSiAfuera)
      document.removeEventListener('keydown', cerrarConEscape)
    }
  }, [desplegable])
}
