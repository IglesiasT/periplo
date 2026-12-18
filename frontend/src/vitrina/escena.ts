/*
 * La vitrina de logros: estantes con un nicho por logro, cada uno con su diorama. Lo de acá es común a todos los
 * estilos (los estantes, la cámara, los clicks, la rueda, cada cuadro y la limpieza); cómo se ve cada nicho lo
 * decide el estilo del tema (`estilos/`): el gabinete del Atlas, los hologramas, la maqueta o el plano. Three.js pinta en un canvas,
 * así que todo color y toda letra salen de `tema.vitrina` (ver tema/tipos.ts).
 */
import * as THREE from 'three'
import type { Vitrina } from '../tema/tipos'
import type { Logro } from '../types'
import { ALTO, ANCHO, type Contexto, type Estilo, medidasDe, type NichoEstilo, posicionDe } from './comun'
import { gabinete } from './estilos/gabinete'
import { holograma } from './estilos/holograma'
import { maqueta } from './estilos/maqueta'
import { plano } from './estilos/plano'
import type { Novedades } from './vistos'

export interface OpcionesVitrina {
  /** En el orden en que van en los estantes, de arriba a la izquierda hacia abajo a la derecha. */
  logros: Logro[]
  vitrina: Vitrina
  /** El `filter` del tema para las banderas: traen sus propios colores. */
  filtroBandera: string
  novedades: Map<string, Novedades>
  reducirMovimiento: boolean
  alElegir: (id: string | null) => void
  /** Cuando terminó de compilar y pintó el primer cuadro. */
  alListo?: () => void
  /** Cuánto tapan lo que va encima del canvas, en píxeles: un panel flotante a la izquierda y, con un logro
   *  elegido, su ficha a la derecha. La vista se centra en lo que queda libre. */
  margenes: () => { izquierda: number; ficha: number }
}

export interface Escena {
  enfocar: (id: string | null) => void
  destruir: () => void
}

/** Cuántas columnas entran de una vez en la vista general; el resto se ve con la rueda, hacia los costados. */
const COLUMNAS_A_LA_VISTA = 4
const DISTANCIA = 14.5

interface Nicho extends NichoEstilo {
  logro: Logro
  grupo: THREE.Group
  objetivo: THREE.Mesh
  alza: number
  giro: number
  arrastre: number
}

export function montarVitrina(canvas: HTMLCanvasElement, opciones: OpcionesVitrina): Escena {
  const { logros, vitrina: V, novedades, reducirMovimiento, alElegir, margenes } = opciones
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  const escena = new THREE.Scene()
  escena.background = new THREE.Color(V.fondo)
  const camara = new THREE.PerspectiveCamera(30, 1, 0.1, 100)

  const medidas = medidasDe(logros.length)
  const contexto: Contexto = {
    renderer, escena, medidas, filtroBandera: opciones.filtroBandera, reducirMovimiento,
    inicio: performance.now() / 1000, texturas: [],
  }
  const estilo: Estilo = V.estilo === 'holograma' ? holograma(V, contexto)
    : V.estilo === 'maqueta' ? maqueta(V, contexto)
      : V.estilo === 'plano' ? plano(V, contexto) : gabinete(V, contexto)

  const nichos: Nicho[] = logros.map((logro, i) => {
    const grupo = new THREE.Group()
    grupo.position.set(...posicionDe(i, medidas))
    escena.add(grupo)
    const nicho = estilo.nicho(logro, grupo, novedades.get(logro.id))
    // Una caja invisible del tamaño del nicho: lo que se toca con el mouse.
    const objetivo = new THREE.Mesh(new THREE.BoxGeometry(ANCHO - 0.1, ALTO - 0.15, 2), new THREE.MeshBasicMaterial({ visible: false }))
    objetivo.position.y = ALTO / 2
    objetivo.userData.indice = i
    grupo.add(objetivo)
    // Sobre el mismo objeto del estilo, que puede cambiar su altura (el pedestal de latón sube con el diorama).
    return Object.assign(nicho, { logro, grupo, objetivo, alza: 0, giro: 0, arrastre: 0 })
  })

  // ---------- cámara ----------
  const { columnas, anchoTotal, altoTotal } = medidas
  const anchoVisible = Math.min(columnas, COLUMNAS_A_LA_VISTA) * ANCHO
  const xMin = -anchoTotal / 2 + 0.15 + anchoVisible / 2, xMax = Math.max(xMin, anchoTotal / 2 - 0.15 - anchoVisible / 2)
  // La altura no cambia: los tres estantes entran siempre.
  const yCentro = altoTotal / 2 - 0.35
  // Arranca a la izquierda, en los completos; si hay algo nuevo, en la columna donde está.
  const primeraNovedad = nichos.find((n) => n.novedad)
  let xGeneral = primeraNovedad ? primeraNovedad.grupo.position.x : xMin
  const posicion = new THREE.Vector3(), mira = new THREE.Vector3()
  const destinoPosicion = new THREE.Vector3(), destinoMira = new THREE.Vector3()
  let enfocado: Nicho | null = null, sobre: Nicho | null = null
  const raton = { x: 0, y: 0 }
  let arrastrando: number | null = null
  let tapado = { izquierda: 0, ficha: 0 }

  /** Corre el centro de la imagen al medio de lo que queda libre entre el panel flotante y la ficha. */
  function correrVista() {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    const derecha = enfocado ? tapado.ficha : 0
    camara.setViewOffset(w, h, -(tapado.izquierda - derecha) / 2, 0, w, h)
  }

  function encuadrar() {
    correrVista()
    if (enfocado) {
      const donde = enfocado.grupo.getWorldPosition(new THREE.Vector3())
      destinoPosicion.set(donde.x, donde.y + 1.45, donde.z + 6.2)
      destinoMira.set(donde.x, donde.y + 0.8, donde.z)
      return
    }
    xGeneral = Math.min(Math.max(xGeneral, xMin), xMax)
    // Que entren las columnas a la vista a lo ancho y los tres estantes a lo alto.
    const tangente = Math.tan((camara.fov * Math.PI) / 360)
    // Lo que tapa el panel flotante no cuenta: los estantes tienen que entrar en lo que queda libre.
    const libre = camara.aspect * Math.max(0.3, 1 - tapado.izquierda / Math.max(1, canvas.clientWidth))
    const distancia = Math.max(DISTANCIA, (anchoVisible + 1.6) / (2 * tangente * libre), (altoTotal + 0.6) / (2 * tangente))
    destinoPosicion.set(xGeneral, yCentro + 0.4, distancia)
    destinoMira.set(xGeneral, yCentro, 0)
  }

  function enfocar(id: string | null) {
    enfocado = nichos.find((n) => n.logro.id === id) ?? null
    if (enfocado) xGeneral = enfocado.grupo.position.x
    encuadrar()
  }

  const rayo = new THREE.Raycaster()
  function nichoBajo(evento: PointerEvent) {
    const caja = canvas.getBoundingClientRect()
    const punto = new THREE.Vector2(((evento.clientX - caja.left) / caja.width) * 2 - 1, -((evento.clientY - caja.top) / caja.height) * 2 + 1)
    rayo.setFromCamera(punto, camara)
    const golpe = rayo.intersectObjects(nichos.map((n) => n.objetivo))[0]
    return golpe ? nichos[golpe.object.userData.indice as number] : null
  }
  const alMover = (evento: PointerEvent) => {
    const caja = canvas.getBoundingClientRect()
    raton.x = ((evento.clientX - caja.left) / caja.width) * 2 - 1
    raton.y = ((evento.clientY - caja.top) / caja.height) * 2 - 1
    if (arrastrando !== null && enfocado) {
      enfocado.arrastre += (evento.clientX - arrastrando) * 0.01
      arrastrando = evento.clientX
      return
    }
    sobre = enfocado ? null : nichoBajo(evento)
    canvas.style.cursor = enfocado ? 'grab' : sobre ? 'pointer' : 'default'
  }
  const alApretar = (evento: PointerEvent) => {
    if (enfocado) {
      arrastrando = evento.clientX
      canvas.style.cursor = 'grabbing'
      return
    }
    const nicho = nichoBajo(evento)
    if (nicho) alElegir(nicho.logro.id)
  }
  const alSoltar = () => {
    arrastrando = null
  }
  const alSalir = () => {
    sobre = null
    raton.x = raton.y = 0
  }
  // La rueda (o el desplazamiento a los costados de un touchpad) recorre la pared de estantes.
  const alRodar = (evento: WheelEvent) => {
    if (enfocado || xMin === xMax) return
    evento.preventDefault()
    xGeneral += (evento.deltaY + evento.deltaX) * 0.006
    encuadrar()
  }
  canvas.addEventListener('pointermove', alMover)
  canvas.addEventListener('pointerdown', alApretar)
  window.addEventListener('pointerup', alSoltar)
  canvas.addEventListener('pointerleave', alSalir)
  canvas.addEventListener('wheel', alRodar, { passive: false })

  function medir() {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camara.aspect = w / h
    camara.updateProjectionMatrix()
    tapado = margenes()
    encuadrar()
  }
  const observador = new ResizeObserver(medir)
  observador.observe(canvas)
  medir()
  posicion.copy(destinoPosicion).add(new THREE.Vector3(0, -0.6, 3))
  mira.copy(destinoMira)

  // ---------- cada cuadro ----------
  let vivo = true
  // Lo que tardó en compilar: las animaciones de lo nuevo cuentan desde que se ve la vitrina, no desde que se armó.
  let retraso = 0
  let anterior = performance.now() / 1000
  let cuadros = 0
  function cuadro() {
    if (!vivo) return
    requestAnimationFrame(cuadro)
    if (document.hidden) return
    // El panel se pliega y se despliega sin que cambie el tamaño del canvas: se revisa cada tanto.
    if (++cuadros % 20 === 0) {
      const ahora = margenes()
      if (ahora.izquierda !== tapado.izquierda || ahora.ficha !== tapado.ficha) {
        tapado = ahora
        encuadrar()
      }
    }
    const t = performance.now() / 1000 - retraso
    // Lo que sigue a la cámara avanza según el tiempo y no según los cuadros: llega igual con pocos cuadros por segundo.
    const paso = 1 - 0.94 ** (Math.min(t - anterior, 0.5) * 60)
    anterior = t
    for (const [i, nicho] of nichos.entries()) {
      const activo = nicho === sobre || nicho === enfocado
      nicho.alza += ((activo ? 0.07 : 0) - nicho.alza) * 0.08
      nicho.diorama.position.y = nicho.altura + nicho.alza
      if (nicho === enfocado) {
        nicho.giro += (reducirMovimiento ? 0 : 0.0025) + nicho.arrastre * 0.15
        nicho.arrastre *= 0.85
      } else if (reducirMovimiento) {
        nicho.giro += (0 - nicho.giro) * 0.02
      } else if (estilo.giro === 'continuo') {
        nicho.giro += 0.0015
      } else {
        nicho.giro += (Math.sin(t * 0.25 + i * 1.7) * 0.22 - nicho.giro) * 0.02
      }
      nicho.diorama.rotation.y = nicho.giro
      if (!reducirMovimiento) nicho.globo.rotation.y = t * 0.25
      nicho.actualizar(t, { activo, enfocado: nicho === enfocado, otroEnfocado: enfocado !== null && nicho !== enfocado })
    }
    estilo.cuadro(t)
    const paralaje = reducirMovimiento ? 0 : enfocado ? 0.08 : 0.35
    posicion.lerp(new THREE.Vector3(destinoPosicion.x + raton.x * paralaje, destinoPosicion.y - raton.y * paralaje * 0.6, destinoPosicion.z), paso)
    mira.lerp(destinoMira, paso)
    camara.position.copy(posicion)
    camara.lookAt(mira)
    renderer.render(escena, camara)
  }
  // Los shaders se compilan antes del primer cuadro y, si el navegador puede (KHR_parallel_shader_compile), fuera
  // del hilo de la página: la pestaña no se congela mientras tanto.
  renderer.compileAsync(escena, camara).catch(() => undefined).then(() => {
    if (!vivo) return
    retraso = performance.now() / 1000 - contexto.inicio
    anterior = contexto.inicio
    cuadro()
    opciones.alListo?.()
  })

  return {
    enfocar,
    destruir() {
      vivo = false
      observador.disconnect()
      canvas.removeEventListener('pointermove', alMover)
      canvas.removeEventListener('pointerdown', alApretar)
      window.removeEventListener('pointerup', alSoltar)
      canvas.removeEventListener('pointerleave', alSalir)
      canvas.removeEventListener('wheel', alRodar)
      escena.traverse((objeto) => {
        if (objeto instanceof THREE.Mesh || objeto instanceof THREE.LineSegments || objeto instanceof THREE.Points) {
          objeto.geometry.dispose()
          for (const m of [objeto.material].flat()) m.dispose()
        }
      })
      for (const textura of contexto.texturas) textura.dispose()
      estilo.destruir?.()
      renderer.dispose()
    },
  }
}
