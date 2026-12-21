import type { ReactNode } from 'react'

/** Los íconos de la barra del mapa: trazos de 1,6 en `currentColor`, así toman el color del tema y su hover.
 *  Son decorativos: el botón que los lleva tiene su nombre en `aria-label` y en `title`. */
function Icono({ children }: { children: ReactNode }) {
  return (
    <svg
      className="icono-svg" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

/** La época: un reloj. */
export const IconoReloj = () => (
  <Icono>
    <circle cx="10" cy="10" r="7" />
    <path d="M10 5.8V10l2.8 1.8" />
  </Icono>
)

/** La vista (la lente): tres láminas apiladas, como los modos de mapa. */
export const IconoCapas = () => (
  <Icono>
    <path d="M10 3.5 17 7l-7 3.5L3 7z" />
    <path d="m3 10.5 7 3.5 7-3.5" />
    <path d="m3 14 7 3.5 7-3.5" />
  </Icono>
)

/** Los personajes: un busto. */
export const IconoPersona = () => (
  <Icono>
    <circle cx="10" cy="6.8" r="3.2" />
    <path d="M4 16.5c.6-3.4 2.9-5 6-5s5.4 1.6 6 5z" />
  </Icono>
)

/** Exportar: bajar el mapa como imagen. */
export const IconoBajar = () => (
  <Icono>
    <path d="M10 3v9M6.5 8.5 10 12l3.5-3.5M4 13.5V16h12v-2.5" />
  </Icono>
)
