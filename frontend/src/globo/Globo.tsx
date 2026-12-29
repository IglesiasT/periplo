import { RADIO, TIERRA } from './tierra'

/** Qué le pasó al globo. Cada una es una situación (ver "El globo" en DESIGN.md). */
export type Escena = 'caido' | 'perdido' | 'enfermo' | 'caja' | 'dormido' | 'curita'

// Los colores son las variables del tema, así que sirve igual adentro de la app y en las páginas sueltas (src/pantallas/).
const TINTA = 'var(--tinta)'
const TENUE = 'var(--tenue)'
const PAPEL = 'var(--papel)'
const ACENTO = 'var(--carmin)'

/** El globo terráqueo de Periplo, que aparece cuando algo falla. Es un dibujo: lo que pasó lo cuenta el texto de al lado. */
export default function Globo({ escena, className, chico = false }: {
  escena: Escena
  className?: string
  /** Recortado al globo, para una tarjeta o un aviso. Solo para las que no se salen del soporte. */
  chico?: boolean
}) {
  const Dibujo = ESCENAS[escena]
  const recuadro = !chico ? '-135 -100 270 192' : escena === 'dormido' ? '-78 -98 188 188' : '-78 -98 156 188'
  return (
    <svg className={className} viewBox={recuadro} aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
      <path d="M-125 86H125" style={{ stroke: TENUE }} strokeWidth="1.3" />
      <Dibujo />
    </svg>
  )
}

const ESCENAS: Record<Escena, () => React.JSX.Element> = {
  // Se soltó del soporte, rodó y se rajó.
  caido: () => (
    <>
      <g transform="translate(-58 0) rotate(-7)"><Soporte /></g>
      <g transform="translate(66 30) rotate(20)">
        <Bola cara={<Mareada />}>
          <path d="M30 -48L24 -34L36 -26L28 -14" fill="none" style={{ stroke: ACENTO }} strokeWidth="3.5" />
        </Bola>
      </g>
      <g fill="none" style={{ stroke: TENUE }} strokeWidth="2.4">
        <path d="M-44 -44Q8 -84 44 -46" strokeDasharray="5 6" />
        <path d="M-4 66l-12 -5M-3 77h-13" />
      </g>
    </>
  ),
  // Buscando dónde queda lo que se pidió, con una bandera de pregunta.
  perdido: () => (
    <>
      <Soporte />
      <Bola cara={<Mirando />} />
      <g transform="translate(26 -47)" fill="none">
        <path d="M0 0V-46" style={{ stroke: TINTA }} strokeWidth="3" />
        <path d="M0 -46h36l-8 12l8 12H0Z" style={{ fill: ACENTO }} />
        <path d="M10 -37a4.5 4.5 0 1 1 6 4.2q-1.8 1 -1.8 3" style={{ stroke: PAPEL }} strokeWidth="2.6" />
        <circle cx="14.2" cy="-26" r="1.6" style={{ fill: PAPEL }} />
      </g>
    </>
  ),
  // Con termómetro y bolsa de hielo.
  enfermo: () => (
    <>
      <Soporte />
      <Bola cara={<Descompuesta />} />
      <g fill="none">
        <path d="M10 21L58 6" style={{ stroke: TINTA }} strokeWidth="8" />
        <path d="M12 20.4L57 6.3" style={{ stroke: PAPEL }} strokeWidth="4" />
        <path d="M12 20.4L44 10.4" style={{ stroke: ACENTO }} strokeWidth="2.6" />
      </g>
      <g transform="rotate(-14)" style={{ stroke: TINTA, fill: PAPEL }}>
        <path d="M-22 -54q-6 -22 14 -24q4 -9 12 0q22 0 18 24z" strokeWidth="3" />
        <path d="M-10 -78h22" strokeWidth="5" />
      </g>
    </>
  ),
  // Todavía embalado: la app no llegó a abrirse.
  caja: () => (
    <>
      <g transform="translate(0 6)"><Bola cara={<Asomada />} /></g>
      <path d="M-78 18H78V86H-78Z" style={{ fill: 'var(--globo-tierra)', stroke: TINTA }} strokeWidth="3.5" />
      <path d="M-78 41H78M-78 64H78" style={{ stroke: TENUE }} strokeWidth="1.4" />
      <g fill="none" style={{ stroke: TINTA }}>
        <path d="M-78 18L-104 2L-62 4M78 18L104 2L62 4" strokeWidth="3.5" />
        <path d="M-11 67V39M-18 47l7 -9l7 9M11 67V39M4 47l7 -9l7 9" strokeWidth="3" />
      </g>
    </>
  ),
  dormido: () => (
    <>
      <Soporte />
      <Bola cara={<Dormida />} />
      <path
        d="M57 -54h9l-9 10h9M71 -72h12l-12 13h12M89 -94h15l-15 16h15"
        fill="none" style={{ stroke: TENUE }} strokeWidth="2.6"
      />
    </>
  ),
  // Una parte se lastimó y el resto sigue andando.
  curita: () => (
    <>
      <Soporte />
      <Bola cara={<Bien />} />
      <g transform="translate(28 -32) rotate(38)" style={{ fill: PAPEL, stroke: TINTA }}>
        <rect x="-15" y="-6" width="30" height="12" rx="6" strokeWidth="2.5" />
        <path d="M-5 -6V6M5 -6V6" strokeWidth="1.5" />
      </g>
    </>
  ),
}

/** El arco que lo agarra de los polos, con el eje inclinado, y la base. */
function Soporte() {
  return (
    <g fill="none" style={{ stroke: TINTA }} strokeLinecap="butt">
      <g transform="rotate(23)">
        <path d="M0 -66A66 66 0 0 0 0 66" strokeWidth="4.5" />
        <path d="M0 -70V-56M0 56V70" strokeWidth="5" />
      </g>
      <path d="M-27 60V80" strokeWidth="5" />
      <path d="M-58 83H6" strokeWidth="7" />
    </g>
  )
}

function Bola({ cara, children }: { cara: React.ReactNode; children?: React.ReactNode }) {
  return (
    <>
      <circle r={RADIO} style={{ fill: 'var(--globo-mar)' }} />
      <path d={TIERRA} style={{ fill: 'var(--globo-tierra)', stroke: 'var(--globo-tierra)' }} strokeWidth="0.8" />
      {children}
      <circle r={RADIO} fill="none" style={{ stroke: TINTA }} strokeWidth="3.5" />
      <g fill="none" style={{ stroke: TINTA }} strokeWidth="3.6">{cara}</g>
    </>
  )
}

/** Un ojo abierto en `x`, con la pupila corrida hacia donde mira. */
const Ojo = ({ x, dx = 0, dy = 0 }: { x: number; dx?: number; dy?: number }) => (
  <>
    <circle cx={x} cy="-6" r="9" style={{ fill: PAPEL }} />
    <circle cx={x + dx} cy={-6 + dy} r="4" style={{ fill: TINTA }} stroke="none" />
  </>
)

const Mareada = () => <path d="M-21 -12l12 12m0 -12l-12 12M9 -12l12 12m0 -12l-12 12M-11 18q5.5 -7 11 0t11 0" />
const Mirando = () => <><Ojo x={-15} dx={3} dy={-4} /><Ojo x={15} dx={3} dy={-4} /><path d="M-7 16h14" /></>
const Descompuesta = () => (
  <><Ojo x={-15} dy={3} /><Ojo x={15} dy={3} /><path d="M-24 -9h18M6 -9h18M-24 -20l18 -6M6 -26l18 6M-9 19q9 -9 18 0" /></>
)
const Asomada = () => <><Ojo x={-15} dy={-1} /><Ojo x={15} dy={-1} /></>
const Dormida = () => <><path d="M-23 -6q8 8 16 0M7 -6q8 8 16 0" /><circle cx="0" cy="15" r="4" /></>
const Bien = () => (
  <>
    <g style={{ fill: TINTA }} stroke="none"><circle cx="-15" cy="-6" r="4.5" /><circle cx="15" cy="-6" r="4.5" /></g>
    <path d="M-8 12q8 7 16 0" />
  </>
)
