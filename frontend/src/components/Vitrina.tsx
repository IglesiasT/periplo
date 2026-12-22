import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ordenarVitrina } from '../logros'
import { useTema } from '../tema/contexto'
import type { Vitrina as ColoresVitrina } from '../tema/tipos'
import type { Logro } from '../types'
import { type Escena, montarVitrina } from '../vitrina/escena'
import { guardarVistos, leerVistos, type Novedades, novedadesDe, vistosDe } from '../vitrina/vistos'

interface Props {
  logros: Logro[]
  /** El logro elegido: la cámara se acerca a su diorama y a la derecha aparece su ficha. */
  elegido: string | null
  onElegir: (id: string | null) => void
  onVerMapa: () => void
}

/** Las letras que la escena pinta en canvas (placas, rótulos): hay que esperarlas, o saldrían en otra fuente. */
function fuentesDe(vitrina: ColoresVitrina): string[] {
  if (vitrina.estilo === 'gabinete') return [`40px ${vitrina.fuentes.placa}`, `italic 30px ${vitrina.fuentes.placaCursiva}`]
  if (vitrina.estilo === 'maqueta') return [`700 40px ${vitrina.fuentes.tarjeta}`, `600 30px ${vitrina.fuentes.tarjeta}`]
  if (vitrina.estilo === 'plano') return [`500 40px ${vitrina.fuentes.etiqueta}`, `900 40px ${vitrina.fuentes.cifra}`]
  return [`500 40px ${vitrina.fuentes.rotulo}`, `400 30px ${vitrina.fuentes.rotulo}`]
}

/** Lo que tapa el canvas: el panel, que flota encima, y el ancho de la ficha con su margen. */
function margenesDe(canvas: HTMLCanvasElement) {
  const caja = canvas.getBoundingClientRect()
  const panel = document.querySelector('.panel:not(.plegado)')?.getBoundingClientRect()
  // El panel flota encima del canvas: lo que tapa es hasta su borde derecho (plegado es una cartela y se ignora).
  const izquierda = panel && panel.left < caja.left + caja.width / 2 ? Math.max(0, panel.right - caja.left) : 0
  return { izquierda, ficha: caja.width > 900 ? 400 : 0 }
}

/**
 * La vitrina de logros, en el lugar del mapa mientras se mira la pestaña Logros. Se carga aparte (con Three.js)
 * solo al abrirla. El canvas es decoración: los textos de encima y la lista del panel dicen lo mismo.
 */
export default function Vitrina({ logros, elegido, onElegir, onVerMapa }: Props) {
  const { tema } = useTema()
  const lienzo = useRef<HTMLCanvasElement>(null)
  const escena = useRef<Escena | null>(null)
  // Por qué no se puede ver, si no se puede.
  const [fallo, setFallo] = useState<string | null>(null)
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
    setFallo(null)
    // La placa de video se cortó: three.js no avisa y queda el fondo liso.
    const alCortarse = () => setFallo('La vitrina se quedó sin la placa de video. Recargá la página.')
    canvas.addEventListener('webglcontextlost', alCortarse)
    Promise.all(fuentesDe(tema.vitrina).map((fuente) => document.fonts.load(fuente)))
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
            margenes: () => margenesDe(canvas),
          })
          escena.current.enfocar(elegidoActual.current)
          guardarVistos(vistosDe(ordenados))
        } catch (error) {
          console.error('La vitrina no se pudo armar:', error)
          setFallo(/webgl/i.test(String(error)) ? 'Este navegador no puede armar la vitrina: le falta WebGL.' : 'La vitrina no se pudo armar.')
        }
      })
    return () => {
      cancelado = true
      canvas.removeEventListener('webglcontextlost', alCortarse)
      escena.current?.destruir()
      escena.current = null
    }
    // `clave` resume los logros y el tema: con eso alcanza para saber cuándo rearmar.
  }, [clave]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    escena.current?.enfocar(elegido)
  }, [elegido])

  // Con un logro elegido se pasa al anterior o al siguiente sin volver a la vitrina entera, en el orden de los
  // estantes; del último se vuelve al primero.
  const indice = ordenados.findIndex((l) => l.id === elegido)
  const vecino = (paso: number) => (indice < 0 ? undefined : ordenados[(indice + paso + ordenados.length) % ordenados.length])
  const anterior = vecino(-1), siguiente = vecino(1)
  useEffect(() => {
    if (indice < 0) return
    const alApretar = (evento: KeyboardEvent) => {
      // Las flechas ya las usa quien tenga el foco (las pestañas del panel, un campo de texto).
      const destino = evento.target as HTMLElement | null
      if (evento.defaultPrevented || evento.altKey || evento.ctrlKey || evento.metaKey) return
      if (destino?.closest('input, textarea, select, [contenteditable], [role="tab"]')) return
      const ir = evento.key === 'ArrowLeft' ? anterior : evento.key === 'ArrowRight' ? siguiente : null
      if (ir) onElegirActual.current(ir.id)
      else if (evento.key === 'Escape') onElegirActual.current(null)
      else return
      evento.preventDefault()
    }
    window.addEventListener('keydown', alApretar)
    return () => window.removeEventListener('keydown', alApretar)
  }, [indice, anterior, siguiente])

  const logro = logros.find((l) => l.id === elegido)
  const completos = logros.filter((l) => l.completo).length
  // Los cumplidos primero, como en la lista del panel.
  const objetivos = logro ? [...logro.objetivos].sort((a, b) => Number(b.cumplido) - Number(a.cumplido)) : []
  const { fondo, texto, textoTenue } = tema.vitrina
  return (
    <section className="vitrina" aria-label="Vitrina de logros" style={{ background: fondo, color: texto }}>
      <canvas ref={lienzo} aria-hidden="true" data-listo={listo || undefined} />
      {!listo && !fallo && <p className="vitrina-aviso vitrina-armando">Armando la vitrina…</p>}
      <header className="vitrina-cabecera">
        <h2>Vitrina</h2>
        <p style={{ color: textoTenue }}>{completos} de {logros.length} {tema.voz.completos}</p>
      </header>
      {fallo && <p className="vitrina-aviso" role="alert">{fallo} La lista del panel tiene todo.</p>}
      {!logro && (
        <div className="vitrina-acciones">
          <button type="button" className="chip" onClick={onVerMapa}>Ver en el mapa</button>
        </div>
      )}
      {logro && (
        <aside className="vitrina-ficha" aria-label={logro.nombre}>
          {anterior && siguiente && (
            <nav className="vitrina-pasar" aria-label="Otros logros">
              <button type="button" className="chip" onClick={() => onElegir(anterior.id)} aria-label={`Anterior: ${anterior.nombre}`} title="Anterior (←)">‹</button>
              <span>{indice + 1} de {ordenados.length}</span>
              <button type="button" className="chip" onClick={() => onElegir(siguiente.id)} aria-label={`Siguiente: ${siguiente.nombre}`} title="Siguiente (→)">›</button>
            </nav>
          )}
          <h3>{logro.nombre}</h3>
          <p className="vitrina-ficha-avance">{logro.completo ? tema.voz.completo : `${logro.cumplidos} de ${logro.total}`}</p>
          <p className="vitrina-ficha-descripcion">{logro.descripcion}</p>
          <ul className="vitrina-objetivos">
            {objetivos.map((objetivo) => (
              <li key={`${objetivo.nombre}·${objetivo.regiones[0]}`} className={objetivo.cumplido ? 'cumplido' : ''}>
                <span className="vitrina-rombo" aria-hidden="true" />
                {objetivo.nombre}
                {objetivo.cumplido && <span className="solo-lectores"> (cumplido)</span>}
              </li>
            ))}
          </ul>
          <div className="vitrina-ficha-acciones">
            <button type="button" className="chip" onClick={() => onElegir(null)}>← Volver a la vitrina</button>
            <button type="button" className="chip" onClick={onVerMapa}>Ver en el mapa</button>
          </div>
        </aside>
      )}
      <p className="vitrina-ayuda" style={{ color: textoTenue }}>
        Tocá un diorama para acercarte · arrastrá para girarlo
      </p>
    </section>
  )
}
