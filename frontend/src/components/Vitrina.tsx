import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ordenarVitrina } from '../logros'
import { useTema } from '../tema/contexto'
import type { Logro } from '../types'
import { type Escena, montarVitrina } from '../vitrina/escena'
import { guardarVistos, leerVistos, type Novedades, novedadesDe, vistosDe } from '../vitrina/vistos'

interface Props {
  logros: Logro[]
  /** El logro elegido: la cámara se acerca a su diorama. */
  elegido: string | null
  onElegir: (id: string | null) => void
  onVerMapa: () => void
}

/**
 * La vitrina de logros, en el lugar del mapa mientras se mira la pestaña Logros. Se carga aparte (con Three.js)
 * solo al abrirla. El canvas es decoración: la lista del panel dice lo mismo y es la que se maneja con el teclado.
 */
export default function Vitrina({ logros, elegido, onElegir, onVerMapa }: Props) {
  const { tema } = useTema()
  const lienzo = useRef<HTMLCanvasElement>(null)
  const escena = useRef<Escena | null>(null)
  const [sinWebgl, setSinWebgl] = useState(false)
  // Hasta que compila los shaders y pinta el primer cuadro, el canvas no se ve y queda el aviso.
  const [listo, setListo] = useState(false)
  const ordenados = useMemo(() => ordenarVitrina(logros), [logros])
  // Lo cumplido de cada logro: si cambia (un viaje nuevo), se vuelve a armar la escena.
  const clave = useMemo(
    () => `${tema.id}|${ordenados.map((l) => `${l.id}:${l.objetivos.map((o) => Number(o.cumplido)).join('')}`).join(',')}`,
    [tema.id, ordenados],
  )
  // Lo nuevo se calcula una sola vez por estado de los logros, antes de marcarlo como visto: así React,
  // que en desarrollo monta dos veces, no se come la animación.
  const [novedadesPorClave] = useState(() => new Map<string, Map<string, Novedades>>())
  if (!novedadesPorClave.has(clave)) {
    const vistos = leerVistos()
    novedadesPorClave.set(clave, new Map(ordenados.map((l) => [l.id, novedadesDe(l, vistos)])))
  }
  const novedades = novedadesPorClave.get(clave)!
  // Lo último que se eligió y a quién avisar, para la escena, que se arma una sola vez.
  const elegidoActual = useRef(elegido)
  const onElegirActual = useRef(onElegir)
  useLayoutEffect(() => {
    elegidoActual.current = elegido
    onElegirActual.current = onElegir
  })

  useEffect(() => {
    const canvas = lienzo.current
    if (!canvas) return
    let cancelado = false
    setListo(false)
    const { placa, placaCursiva } = tema.vitrina.fuentes
    // Las placas se pintan en un canvas: sin esperar a las fuentes saldrían en Georgia.
    Promise.all([document.fonts.load(`40px ${placa}`), document.fonts.load(`italic 30px ${placaCursiva}`)])
      .catch(() => undefined)
      .then(() => {
        if (cancelado) return
        try {
          escena.current = montarVitrina(canvas, {
            logros: ordenados,
            vitrina: tema.vitrina,
            filtroBandera: tema.forma.filtroBandera,
            novedades,
            reducirMovimiento: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
            alElegir: (id) => onElegirActual.current(id),
            alListo: () => {
              if (!cancelado) setListo(true)
            },
          })
          escena.current.enfocar(elegidoActual.current)
          guardarVistos(vistosDe(ordenados))
        } catch {
          setSinWebgl(true)
        }
      })
    return () => {
      cancelado = true
      escena.current?.destruir()
      escena.current = null
    }
    // `clave` resume los logros y el tema: con eso alcanza para saber cuándo rearmar.
  }, [clave]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    escena.current?.enfocar(elegido)
  }, [elegido])

  const { voz, luz } = tema.vitrina
  return (
    <section className="vitrina" aria-label="Vitrina de logros" style={{ background: tema.vitrina.fondo, color: luz.reflejo }}>
      <canvas ref={lienzo} aria-hidden="true" data-listo={listo || undefined} />
      {!listo && !sinWebgl && <p className="vitrina-aviso vitrina-armando">Armando la vitrina…</p>}
      {sinWebgl && <p className="vitrina-aviso">Este navegador no puede armar la vitrina (le falta WebGL). La lista del panel tiene todo.</p>}
      <div className="vitrina-acciones">
        {elegido && <button type="button" className="chip" onClick={() => onElegir(null)}>← Toda la vitrina</button>}
        <button type="button" className="chip" onClick={onVerMapa}>Ver en el mapa</button>
      </div>
      <p className="vitrina-ayuda">
        {elegido ? 'Arrastrá para girar el diorama.' : 'Tocá un diorama para acercarte. Con la rueda, los otros estantes.'}
        {' '}Lo que falta queda grabado; lo {voz.sellado.toLowerCase()}, sobre latón.
      </p>
    </section>
  )
}
