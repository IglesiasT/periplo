/*
 * La vitrina de logros: un gabinete con un nicho por logro, cada uno con su diorama sobre un pedestal y una placa.
 * Three.js pinta en un canvas, así que todo color y toda letra salen de `tema.vitrina` (ver tema/tipos.ts).
 * Lo nuevo desde la última visita (ver vistos.ts) se construye con una animación y, si completó el logro,
 * baja la campana de vidrio y se estampa el lacre.
 */
import * as THREE from 'three'
import type { Vitrina } from '../tema/tipos'
import type { Logro } from '../types'
import { armarDiorama } from './dioramas'
import { cilindro, construida, esfera, type Pieza } from './piezas'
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
}

export interface Escena {
  enfocar: (id: string | null) => void
  destruir: () => void
}

const COLUMNAS = 3
const ANCHO = 2.45
const ALTO = 2.2
/** Cuántos estantes entran de una vez en la vista general; el resto se ve con la rueda. */
const FILAS_A_LA_VISTA = 3
const DISTANCIA = 14.5
const ESCALA_DIORAMA = 1.3

const suavizar = (t: number) => 1 - (1 - Math.min(Math.max(t, 0), 1)) ** 3
const rebotar = (t: number) => {
  const x = Math.min(Math.max(t, 0), 1), c = 1.7
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2
}

/** Lo que se anima en una pieza nueva: la pieza construida crece desde el suelo y el grabado se apaga. */
interface Construccion {
  pieza: THREE.Object3D
  grabado: THREE.Object3D
  materialesGrabado: THREE.Material[]
  inicio: number
}

interface Nicho {
  logro: Logro
  grupo: THREE.Group
  diorama: THREE.Group
  globo: THREE.Group
  grabados: THREE.LineBasicMaterial[]
  foco: THREE.SpotLight
  intensidad: number
  objetivo: THREE.Mesh
  alza: number
  giro: number
  arrastre: number
  construcciones: Construccion[]
  campana: { grupo: THREE.Group; inicio: number } | null
  lacre: { malla: THREE.Mesh; inicio: number } | null
}

export function montarVitrina(canvas: HTMLCanvasElement, opciones: OpcionesVitrina): Escena {
  const { logros, vitrina: V, novedades, reducirMovimiento, alElegir } = opciones
  const D = V.diorama
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.9
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const escena = new THREE.Scene()
  escena.background = new THREE.Color(V.fondo)
  escena.fog = new THREE.Fog(V.fondo, 16, 34)
  const camara = new THREE.PerspectiveCamera(30, 1, 0.1, 100)

  // Un cuarto chico con tres ventanas, para que el latón y el vidrio tengan qué reflejar.
  const pmrem = new THREE.PMREMGenerator(renderer)
  const cuarto = new THREE.Scene()
  cuarto.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: V.maderaOscura, side: THREE.BackSide })))
  for (const [x, y, z, w, h] of [[0, 8, 4, 10, 2], [-7, 3, 6, 2, 6], [7, 4, 2, 2, 5]]) {
    const ventana = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: V.luz.reflejo, side: THREE.DoubleSide }))
    ventana.position.set(x, y, z)
    ventana.lookAt(0, 0, 0)
    cuarto.add(ventana)
  }
  const entorno = pmrem.fromScene(cuarto, 0.04)
  escena.environment = entorno.texture

  // ---------- materiales ----------
  const materiales = new Map<string, THREE.MeshStandardMaterial>()
  const material = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => {
    const clave = color + JSON.stringify(extra)
    if (!materiales.has(clave)) {
      materiales.set(clave, new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, flatShading: true, envMapIntensity: 0.25, ...extra }))
    }
    return materiales.get(clave)!
  }
  const laton = new THREE.MeshStandardMaterial({ color: V.laton, metalness: 0.85, roughness: 0.32, envMapIntensity: 0.8 })
  const relleno = new THREE.MeshBasicMaterial({ color: V.relleno, transparent: true, opacity: 0.05, depthWrite: false })
  const texturas: THREE.Texture[] = []

  function texturaBandera(url: string) {
    const lienzo = document.createElement('canvas')
    lienzo.width = 256
    lienzo.height = 192
    const textura = new THREE.CanvasTexture(lienzo)
    textura.colorSpace = THREE.SRGBColorSpace
    textura.anisotropy = 8
    const imagen = new Image()
    imagen.onload = () => {
      const g = lienzo.getContext('2d')!
      g.filter = opciones.filtroBandera
      g.drawImage(imagen, 0, 0, 256, 192)
      textura.needsUpdate = true
    }
    imagen.src = url
    texturas.push(textura)
    return textura
  }

  // ---------- el gabinete ----------
  const filas = Math.max(1, Math.ceil(logros.length / COLUMNAS))
  const anchoTotal = COLUMNAS * ANCHO + 0.3
  const altoTotal = filas * ALTO + 0.3
  const gabinete = new THREE.Group()
  escena.add(gabinete)
  const madera = material(V.madera, { roughness: 0.6, flatShading: false })
  const maderaOscura = material(V.maderaOscura, { roughness: 0.7, flatShading: false })
  const tabla = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
    const malla = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
    malla.position.set(x, y, z)
    malla.castShadow = malla.receiveShadow = true
    gabinete.add(malla)
  }
  tabla(anchoTotal, altoTotal, 0.1, material(V.fondoNicho, { flatShading: false, roughness: 1 }), 0, altoTotal / 2 - 0.15, -1.05)
  for (let f = 0; f <= filas; f++) {
    tabla(anchoTotal + 0.2, 0.14, 2.2, madera, 0, f * ALTO - 0.07, 0)
    const filete = new THREE.Mesh(new THREE.BoxGeometry(anchoTotal + 0.2, 0.025, 0.02), laton)
    filete.position.set(0, f * ALTO - 0.02, 1.11)
    gabinete.add(filete)
  }
  for (let c = 0; c <= COLUMNAS; c++) {
    const borde = c === 0 || c === COLUMNAS
    const x = -anchoTotal / 2 + 0.15 + c * ANCHO + (c === 0 ? -0.07 : c === COLUMNAS ? 0.07 : 0)
    tabla(borde ? 0.22 : 0.08, altoTotal, 2.2, borde ? madera : maderaOscura, x, altoTotal / 2 - 0.15, 0)
  }
  tabla(anchoTotal + 0.5, 0.3, 2.5, madera, 0, altoTotal - 0.05, 0.05)
  tabla(anchoTotal + 0.5, 0.35, 2.5, maderaOscura, 0, -0.3, 0.05)
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), material(V.maderaOscura, { flatShading: false, roughness: 0.9 }))
  piso.rotation.x = -Math.PI / 2
  piso.position.y = -0.48
  piso.receiveShadow = true
  escena.add(piso)

  // ---------- la luz ----------
  // Three.js mide la luz en unidades físicas: las intensidades van multiplicadas por π.
  escena.add(new THREE.HemisphereLight(V.luz.cielo, V.maderaOscura, 0.18 * Math.PI))
  const clave = new THREE.DirectionalLight(V.luz.clave, 0.75 * Math.PI)
  clave.castShadow = true
  clave.shadow.mapSize.set(2048, 2048)
  clave.shadow.bias = -0.0006
  clave.shadow.normalBias = 0.02
  // Apunta al centro del gabinete y su sombra lo cubre entero, aunque tenga muchos estantes.
  const mitad = (Math.max(1, Math.ceil(logros.length / COLUMNAS)) * ALTO) / 2
  clave.position.set(-5, mitad + 8, 9)
  clave.target.position.set(0, mitad - 2, 0)
  Object.assign(clave.shadow.camera, { left: -6, right: 6, top: mitad + 4, bottom: -mitad - 4, near: 1, far: 40 })
  if (mitad > 4) clave.shadow.mapSize.set(4096, 4096)
  escena.add(clave, clave.target)

  // ---------- la placa con el nombre ----------
  function placa(logro: Logro) {
    const lienzo = document.createElement('canvas')
    lienzo.width = 640
    lienzo.height = 150
    const g = lienzo.getContext('2d')!
    const degrade = g.createLinearGradient(0, 0, 0, 150)
    V.placa.metal.forEach((color, i) => degrade.addColorStop(i / 2, color))
    g.fillStyle = degrade
    g.fillRect(0, 0, 640, 150)
    g.strokeStyle = V.placa.filete
    g.lineWidth = 4
    g.strokeRect(10, 10, 620, 130)
    g.fillStyle = V.placa.tinta
    g.textAlign = 'center'
    let tamanio = 50
    g.font = `${tamanio}px ${V.fuentes.placa}`
    while (g.measureText(logro.nombre).width > 580 && tamanio > 26) g.font = `${(tamanio -= 2)}px ${V.fuentes.placa}`
    g.fillText(logro.nombre, 320, 72)
    g.font = `italic 34px ${V.fuentes.placaCursiva}`
    g.fillText(logro.completo ? V.voz.sellado : `${logro.cumplidos} de ${logro.total}`, 320, 118)
    const textura = new THREE.CanvasTexture(lienzo)
    textura.colorSpace = THREE.SRGBColorSpace
    textura.anisotropy = 8
    texturas.push(textura)
    const frente = new THREE.MeshStandardMaterial({ map: textura, metalness: 0.55, roughness: 0.38 })
    const malla = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.29, 0.03), [laton, laton, laton, laton, frente, laton])
    malla.position.set(0, 0.1, 0.95)
    malla.rotation.x = -0.12
    malla.scale.setScalar(1.1)
    return malla
  }

  /** La funda de tela de un logro sin diorama: un cilindro con pliegues que se abren hacia abajo. */
  function funda() {
    const cuerpo = new THREE.CylinderGeometry(0.6, 0.8, 0.75, 64, 8, true)
    const posiciones = cuerpo.attributes.position
    for (let i = 0; i < posiciones.count; i++) {
      const x = posiciones.getX(i), y = posiciones.getY(i), z = posiciones.getZ(i)
      const abajo = (0.375 - y) / 0.75
      const pliegue = 1 + Math.sin(Math.atan2(z, x) * 9) * 0.05 * abajo
      posiciones.setXYZ(i, x * pliegue, y, z * pliegue)
    }
    cuerpo.computeVertexNormals()
    const tela = material(V.funda, { flatShading: false, roughness: 0.95, side: THREE.DoubleSide })
    const grupo = new THREE.Group()
    const falda = new THREE.Mesh(cuerpo, tela)
    falda.position.y = 0.375
    const copa = new THREE.Mesh(esfera(0.6, 48, 12, 0, Math.PI * 2, 0, Math.PI / 2), tela)
    copa.scale.y = 0.4
    copa.position.y = 0.75
    for (const malla of [falda, copa]) malla.castShadow = malla.receiveShadow = true
    grupo.add(falda, copa)
    return grupo
  }

  function mallaDe(pieza: Pieza): THREE.Mesh {
    const m = pieza.bandera
      ? new THREE.MeshStandardMaterial({ map: texturaBandera(pieza.bandera), side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.25 })
      : pieza.metal ? laton : material(pieza.c, pieza.suave ? { flatShading: false, roughness: 0.6 } : {})
    const malla = new THREE.Mesh(pieza.g, m)
    malla.castShadow = true
    malla.receiveShadow = !pieza.bandera
    return malla
  }

  function grabadoDe(pieza: Pieza, linea: THREE.LineBasicMaterial) {
    const grupo = new THREE.Group()
    grupo.add(new THREE.Mesh(pieza.g, relleno), new THREE.LineSegments(new THREE.EdgesGeometry(pieza.g, 25), linea))
    return grupo
  }

  // ---------- un nicho por logro ----------
  const ondas: { malla: THREE.Mesh; x: Float32Array; fase: number }[] = []
  const inicio = performance.now() / 1000
  const nichos: Nicho[] = logros.map((logro, i) => {
    const columna = i % COLUMNAS, fila = filas - 1 - Math.floor(i / COLUMNAS)
    const grupo = new THREE.Group()
    grupo.position.set(-anchoTotal / 2 + 0.15 + ANCHO / 2 + columna * ANCHO, fila * ALTO, 0.05)
    gabinete.add(grupo)

    const pedestal = new THREE.Mesh(cilindro(0.86, 0.9, 0.2, 48), material(V.pedestal, { roughness: 0.45, flatShading: false }))
    pedestal.position.y = 0.1
    pedestal.castShadow = pedestal.receiveShadow = true
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.87, 0.018, 8, 64), laton)
    aro.rotation.x = Math.PI / 2
    aro.position.y = 0.2
    grupo.add(pedestal, aro, placa(logro))

    const diorama = new THREE.Group()
    diorama.position.y = 0.2
    diorama.scale.setScalar(ESCALA_DIORAMA)
    const globo = new THREE.Group()
    diorama.add(globo)
    grupo.add(diorama)

    const nuevo = novedades.get(logro.id)
    // Lo nuevo se construye en fila: primero un objetivo, después el siguiente.
    const orden = [...(nuevo?.objetivos ?? [])].sort((a, b) => a - b)
    const demora = (o: Pieza['o']) => 0.9 + (typeof o === 'number' ? orden.indexOf(o) : orden.length) * 0.45
    const grabados: THREE.LineBasicMaterial[] = []
    const construcciones: Construccion[] = []
    const armado = armarDiorama(logro, V)

    if (armado) {
      let base: THREE.Object3D = diorama
      if (armado.inclinar) {
        const atril = new THREE.Group()
        atril.rotation.x = armado.inclinar
        atril.position.set(0, 0.66, 0.05)
        const pata = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.08), material(V.madera))
        pata.position.set(0, 0.3, -0.25)
        pata.rotation.x = 0.35
        pata.castShadow = true
        diorama.add(atril, pata)
        base = atril
      }
      for (const pieza of armado.piezas) {
        const destino = pieza.gira ? globo : base
        const ubicar = (objeto: THREE.Object3D) => {
          objeto.position.set(...pieza.p)
          objeto.rotation.set(...pieza.r)
          destino.add(objeto)
          return objeto
        }
        const linea = new THREE.LineBasicMaterial({ color: V.grabado, transparent: true, opacity: 0.8 })
        if (!construida(pieza, logro)) {
          grabados.push(linea)
          ubicar(grabadoDe(pieza, linea))
          continue
        }
        const malla = ubicar(mallaDe(pieza)) as THREE.Mesh
        if (pieza.bandera) ondas.push({ malla, x: Float32Array.from(pieza.g.attributes.position.array.filter((_, k) => k % 3 === 0)), fase: ondas.length * 1.3 })
        const esNueva = typeof pieza.o === 'number' ? nuevo?.objetivos.has(pieza.o) : pieza.o === 'todos' && nuevo?.sellado
        if (esNueva) {
          const grabado = ubicar(grabadoDe(pieza, linea))
          construcciones.push({ pieza: malla, grabado, materialesGrabado: [linea], inicio: inicio + demora(pieza.o) })
          malla.scale.setScalar(0.001)
        }
      }
    } else {
      diorama.add(funda())
    }

    let campana: Nicho['campana'] = null, lacre: Nicho['lacre'] = null
    if (logro.completo) {
      const grupoCampana = new THREE.Group()
      const vidrio = new THREE.MeshPhysicalMaterial({
        color: V.vidrio, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.16, clearcoat: 1, envMapIntensity: 2.2,
        side: THREE.DoubleSide, depthWrite: false,
      })
      const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.85, 48, 1, true), vidrio)
      cuerpo.position.y = 0.425
      const cupula = new THREE.Mesh(esfera(0.78, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), vidrio)
      cupula.position.y = 0.85
      const pomo = new THREE.Mesh(esfera(0.06, 16, 10), laton)
      pomo.position.y = 1.67
      const borde = new THREE.Mesh(new THREE.TorusGeometry(0.79, 0.025, 8, 64), laton)
      borde.rotation.x = Math.PI / 2
      grupoCampana.add(cuerpo, cupula, pomo, borde)
      grupoCampana.position.y = 0.2
      grupo.add(grupoCampana)
      const sello = new THREE.Mesh(cilindro(0.09, 0.095, 0.03, 20), material(D.acento, { roughness: 0.35, flatShading: false }))
      sello.rotation.x = Math.PI / 2 - 0.12
      sello.position.set(0.8, 0.1, 0.97)
      grupo.add(sello)
      const brillo = new THREE.PointLight(V.luz.brillo, 0.6 * Math.PI, 2.2)
      brillo.position.set(0, 1.2, 0.3)
      grupo.add(brillo)
      if (nuevo?.sellado) {
        const ultima = Math.max(inicio + 0.9, ...construcciones.map((c) => c.inicio))
        campana = { grupo: grupoCampana, inicio: ultima + 0.8 }
        lacre = { malla: sello, inicio: ultima + 1.9 }
        grupoCampana.position.y = 2.2
        sello.scale.setScalar(0.001)
      }
    }

    const intensidad = (logro.completo ? 1.7 : 0.85) * Math.PI
    const foco = new THREE.SpotLight(V.luz.foco, intensidad, 4.5, 0.62, 0.7, 1.4)
    foco.position.set(0, ALTO - 0.25, 0.7)
    foco.target.position.set(0, 0.2, 0)
    grupo.add(foco, foco.target)

    const objetivo = new THREE.Mesh(new THREE.BoxGeometry(ANCHO - 0.1, ALTO - 0.15, 2), new THREE.MeshBasicMaterial({ visible: false }))
    objetivo.position.y = ALTO / 2
    objetivo.userData.indice = i
    grupo.add(objetivo)
    return {
      logro, grupo, diorama, globo, grabados, foco, intensidad, objetivo, alza: 0, giro: 0, arrastre: 0, construcciones, campana, lacre,
    }
  })

  // ---------- polvo en la luz ----------
  const motas = 420
  const posicionesPolvo = new Float32Array(motas * 3)
  for (let i = 0; i < motas; i++) {
    posicionesPolvo.set([(Math.random() - 0.5) * anchoTotal, Math.random() * altoTotal, Math.random() * 2 - 0.6], i * 3)
  }
  const polvo = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(posicionesPolvo, 3)),
    new THREE.PointsMaterial({ color: V.polvo, size: 0.018, transparent: true, opacity: 0.55, depthWrite: false }),
  )
  if (!reducirMovimiento) escena.add(polvo)

  // ---------- cámara ----------
  const altoVisible = Math.min(filas, FILAS_A_LA_VISTA) * ALTO
  const yMin = altoVisible / 2 - 0.2, yMax = Math.max(yMin, altoTotal - altoVisible / 2 - 0.2)
  // Arranca arriba, en los trofeos; si hay algo nuevo, en el estante donde está.
  const primeraNovedad = nichos.findIndex((n) => n.construcciones.length || n.campana)
  let yGeneral = primeraNovedad >= 0 ? nichos[primeraNovedad].grupo.position.y + ALTO / 2 : yMax
  const posicion = new THREE.Vector3(), mira = new THREE.Vector3()
  const destinoPosicion = new THREE.Vector3(), destinoMira = new THREE.Vector3()
  let enfocado: Nicho | null = null, sobre: Nicho | null = null
  const raton = { x: 0, y: 0 }
  let arrastrando: number | null = null

  function encuadrar() {
    if (enfocado) {
      const donde = enfocado.grupo.getWorldPosition(new THREE.Vector3())
      destinoPosicion.set(donde.x, donde.y + 1.45, donde.z + 6.2)
      destinoMira.set(donde.x, donde.y + 0.8, donde.z)
      return
    }
    yGeneral = Math.min(Math.max(yGeneral, yMin), yMax)
    // Que entren las tres columnas a lo ancho y los estantes a la vista a lo alto.
    const tangente = Math.tan((camara.fov * Math.PI) / 360)
    const distancia = Math.max(DISTANCIA, (anchoTotal + 1.6) / (2 * tangente * camara.aspect), (altoVisible + 0.9) / (2 * tangente))
    destinoPosicion.set(0, yGeneral + 0.4, distancia)
    destinoMira.set(0, yGeneral, 0)
  }

  function enfocar(id: string | null) {
    enfocado = nichos.find((n) => n.logro.id === id) ?? null
    if (enfocado) yGeneral = enfocado.grupo.position.y + ALTO / 2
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
  const alRodar = (evento: WheelEvent) => {
    if (enfocado || yMin === yMax) return
    evento.preventDefault()
    yGeneral -= evento.deltaY * 0.004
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
    encuadrar()
  }
  const observador = new ResizeObserver(medir)
  observador.observe(canvas)
  medir()
  posicion.copy(destinoPosicion).add(new THREE.Vector3(0, -0.6, 3))
  mira.copy(destinoMira)

  // ---------- cada cuadro ----------
  let vivo = true
  let anterior = performance.now() / 1000
  function cuadro() {
    if (!vivo) return
    requestAnimationFrame(cuadro)
    if (document.hidden) return
    const t = performance.now() / 1000
    // Lo que sigue a la cámara avanza según el tiempo y no según los cuadros: llega igual con pocos cuadros por segundo.
    const paso = 1 - 0.94 ** (Math.min(t - anterior, 0.5) * 60)
    anterior = t
    for (const [i, nicho] of nichos.entries()) {
      const activo = nicho === sobre || nicho === enfocado
      nicho.alza += ((activo ? 0.07 : 0) - nicho.alza) * 0.08
      nicho.diorama.position.y = 0.2 + nicho.alza
      if (nicho === enfocado) {
        nicho.giro += (reducirMovimiento ? 0 : 0.0025) + nicho.arrastre * 0.15
        nicho.arrastre *= 0.85
      } else {
        nicho.giro += ((reducirMovimiento ? 0 : Math.sin(t * 0.25 + i * 1.7) * 0.22) - nicho.giro) * 0.02
      }
      nicho.diorama.rotation.y = nicho.giro
      if (!reducirMovimiento) nicho.globo.rotation.y = t * 0.25
      const construyendo = nicho.construcciones.some((c) => t < c.inicio + 1) || (nicho.campana && t < nicho.campana.inicio + 1.4)
      const destinoLuz = activo || construyendo ? nicho.intensidad * 1.25 : enfocado ? nicho.intensidad * 0.45 : nicho.intensidad
      nicho.foco.intensity += (destinoLuz - nicho.foco.intensity) * 0.08
      const opacidad = nicho === enfocado && !reducirMovimiento ? 0.65 + Math.sin(t * 2.4) * 0.3 : 0.75
      for (const linea of nicho.grabados) linea.opacity = opacidad

      for (const c of nicho.construcciones) {
        const avance = reducirMovimiento ? (t >= c.inicio ? 1 : 0) : (t - c.inicio) / 0.9
        c.pieza.scale.setScalar(Math.max(0.001, rebotar(avance)))
        for (const m of c.materialesGrabado) (m as THREE.LineBasicMaterial).opacity = 0.8 * (1 - suavizar(avance))
        c.grabado.visible = avance < 1
      }
      if (nicho.campana) nicho.campana.grupo.position.y = 0.2 + 2 * (1 - suavizar((t - nicho.campana.inicio) / 1.4))
      if (nicho.lacre) nicho.lacre.malla.scale.setScalar(Math.max(0.001, rebotar((t - nicho.lacre.inicio) / 0.5)))
    }
    if (!reducirMovimiento) {
      for (const onda of ondas) {
        const p = onda.malla.geometry.attributes.position
        for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(onda.x[k] * 26 - t * 3.2 + onda.fase) * 0.11 * onda.x[k])
        p.needsUpdate = true
        onda.malla.geometry.computeVertexNormals()
      }
      const p = polvo.geometry.attributes.position
      for (let i = 0; i < motas; i++) {
        p.setY(i, (p.getY(i) + 0.0016) % altoTotal)
        p.setX(i, p.getX(i) + Math.sin(t * 0.5 + i) * 0.0006)
      }
      p.needsUpdate = true
    }
    const paralaje = reducirMovimiento ? 0 : enfocado ? 0.08 : 0.35
    posicion.lerp(new THREE.Vector3(destinoPosicion.x + raton.x * paralaje, destinoPosicion.y - raton.y * paralaje * 0.6, destinoPosicion.z), paso)
    mira.lerp(destinoMira, paso)
    camara.position.copy(posicion)
    camara.lookAt(mira)
    renderer.render(escena, camara)
  }
  cuadro()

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
      for (const textura of texturas) textura.dispose()
      entorno.dispose()
      pmrem.dispose()
      renderer.dispose()
    },
  }
}
