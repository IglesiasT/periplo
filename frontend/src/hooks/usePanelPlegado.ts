import { useState } from 'react'

const CLAVE = 'periplo:panel-plegado'

// Se recuerda por navegador, como el tema. Puede no haber localStorage (ventana privada): arranca desplegado.
function leer() {
  try {
    return localStorage.getItem(CLAVE) === '1'
  } catch {
    return false
  }
}

/** Si el panel está plegado a una franja angosta, para que el mapa ocupe casi toda la pantalla. */
export function usePanelPlegado() {
  const [plegado, setPlegado] = useState(leer)
  const cambiar = (nuevo: boolean) => {
    setPlegado(nuevo)
    try {
      localStorage.setItem(CLAVE, nuevo ? '1' : '0')
    } catch { /* sin almacenamiento: se olvida al recargar */ }
  }
  return [plegado, cambiar] as const
}
