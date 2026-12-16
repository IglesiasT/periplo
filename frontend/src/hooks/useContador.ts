import { useEffect, useRef, useState } from 'react'
import { sinMovimiento } from '../components/mapa/tinta'

const DURACION = 700

/**
 * Una cifra que, cuando cambia, sube (o baja) contando hasta el valor nuevo en vez de saltar: 4 → 5 países.
 * `desdeCero` la hace contar también al aparecer. Sin movimiento (prefers-reduced-motion), salta como siempre.
 */
export function useContador(valor: number, { desdeCero = false } = {}): number {
  const [mostrado, setMostrado] = useState(desdeCero && !sinMovimiento() ? 0 : valor)
  const actual = useRef(mostrado)

  useEffect(() => {
    const desde = actual.current
    if (desde === valor) return
    // Sin movimiento no hay nada que animar: lo que se muestra es el valor (ver el return de abajo).
    if (sinMovimiento()) {
      actual.current = valor
      return
    }
    const inicio = performance.now()
    let cuadro = 0
    const paso = (ahora: number) => {
      const t = Math.min((ahora - inicio) / DURACION, 1)
      const siguiente = Math.round(desde + (valor - desde) * (1 - (1 - t) ** 3))
      actual.current = siguiente
      setMostrado(siguiente)
      if (t < 1) cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    // Sin cuadros (pestaña en segundo plano), la cifra no se queda a mitad de camino.
    const respaldo = setTimeout(() => {
      cancelAnimationFrame(cuadro)
      actual.current = valor
      setMostrado(valor)
    }, DURACION + 200)
    return () => {
      cancelAnimationFrame(cuadro)
      clearTimeout(respaldo)
    }
  }, [valor])

  return sinMovimiento() ? valor : mostrado
}
