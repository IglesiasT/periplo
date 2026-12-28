import { useSyncExternalStore } from 'react'

// El mismo ancho que el @media de index.css. Una tableta o un celular acostado usan el diseño de siempre.
const CONSULTA = '(max-width: 640px)'

function escuchar(oyente: () => void) {
  const consulta = window.matchMedia(CONSULTA)
  consulta.addEventListener('change', oyente)
  return () => consulta.removeEventListener('change', oyente)
}

/** Si la pantalla es angosta como la de un celular parado: el panel es una hoja que sube desde abajo. */
export const useCelular = () => useSyncExternalStore(escuchar, () => window.matchMedia(CONSULTA).matches)
