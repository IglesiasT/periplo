/*
 * El gabinete de curiosidades (el Atlas): estantes de madera, un pedestal con placa de latón en cada nicho y
 * dioramas pintados. Lo que falta queda grabado en líneas; lo nuevo crece desde el suelo y, si completó el logro,
 * baja la campana de vidrio y se estampa el lacre.
 */
import * as THREE from 'three'
import type { VitrinaGabinete } from '../../tema/tipos'
import type { Logro } from '../../types'
import {
  ALTO, Banderas, type Contexto, demoras, ESCALA_DIORAMA, type Estilo, esNueva, rebotar, suavizar, texturaBandera,
} from '../comun'
import { armarDiorama } from '../dioramas'
import { cilindro, construida, esfera, type Pieza } from '../piezas'

/** Lo que se anima en una pieza nueva: la pieza construida crece desde el suelo y el grabado se apaga. */
interface Construccion {
  pieza: THREE.Object3D
  grabado: THREE.Object3D
  linea: THREE.LineBasicMaterial
  inicio: number
}

export function gabinete(V: VitrinaGabinete, contexto: Contexto): Estilo {
  const { renderer, escena, medidas, reducirMovimiento, inicio } = contexto
  const { anchoTotal, altoTotal, filas } = medidas
  const D = V.diorama
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.9
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  escena.fog = new THREE.Fog(V.fondo, 16, 34)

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

  // ---------- el gabinete ----------
  const mueble = new THREE.Group()
  escena.add(mueble)
  const madera = material(V.madera, { roughness: 0.6, flatShading: false })
  const maderaOscura = material(V.maderaOscura, { roughness: 0.7, flatShading: false })
  const tabla = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
    const malla = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
    malla.position.set(x, y, z)
    malla.castShadow = malla.receiveShadow = true
    mueble.add(malla)
  }
  tabla(anchoTotal, altoTotal, 0.1, material(V.fondoNicho, { flatShading: false, roughness: 1 }), 0, altoTotal / 2 - 0.15, -1.05)
  for (let f = 0; f <= filas; f++) {
    tabla(anchoTotal + 0.2, 0.14, 2.2, madera, 0, f * ALTO - 0.07, 0)
    const filete = new THREE.Mesh(new THREE.BoxGeometry(anchoTotal + 0.2, 0.025, 0.02), laton)
    filete.position.set(0, f * ALTO - 0.02, 1.11)
    mueble.add(filete)
  }
  for (let c = 0; c <= 3; c++) {
    const borde = c === 0 || c === 3
    const x = -anchoTotal / 2 + 0.15 + c * 2.45 + (c === 0 ? -0.07 : c === 3 ? 0.07 : 0)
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
  clave.shadow.bias = -0.0006
  clave.shadow.normalBias = 0.02
  // Apunta al centro del gabinete y su sombra lo cubre entero, aunque tenga muchos estantes.
  const mitad = (filas * ALTO) / 2
  clave.position.set(-5, mitad + 8, 9)
  clave.target.position.set(0, mitad - 2, 0)
  Object.assign(clave.shadow.camera, { left: -6, right: 6, top: mitad + 4, bottom: -mitad - 4, near: 1, far: 40 })
  clave.shadow.mapSize.setScalar(mitad > 4 ? 4096 : 2048)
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
    contexto.texturas.push(textura)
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
      ? new THREE.MeshStandardMaterial({ map: texturaBandera(pieza.bandera, contexto), side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.25 })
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
  const banderas = new Banderas()

  return {
    giro: 'vaiven',

    nicho(logro, grupo, novedad) {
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

      const cuando = demoras(novedad, inicio)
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
          const ubicar = <T extends THREE.Object3D>(objeto: T) => {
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
          const malla = ubicar(mallaDe(pieza))
          if (pieza.bandera) banderas.sumar(malla)
          if (esNueva(pieza.o, novedad)) {
            construcciones.push({ pieza: malla, grabado: ubicar(grabadoDe(pieza, linea)), linea, inicio: cuando.de(pieza.o) })
            malla.scale.setScalar(0.001)
          }
        }
      } else {
        diorama.add(funda())
      }

      let campana: { grupo: THREE.Group; inicio: number } | null = null
      let lacre: { malla: THREE.Mesh; inicio: number } | null = null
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
        if (novedad?.sellado) {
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

      return {
        diorama,
        globo,
        altura: 0.2,
        novedad: construcciones.length > 0 || campana !== null,
        actualizar(t, { activo, enfocado, otroEnfocado }) {
          const construyendo = construcciones.some((c) => t < c.inicio + 1) || (campana !== null && t < campana.inicio + 1.4)
          const destinoLuz = activo || construyendo ? intensidad * 1.25 : otroEnfocado ? intensidad * 0.45 : intensidad
          foco.intensity += (destinoLuz - foco.intensity) * 0.08
          const opacidad = enfocado && !reducirMovimiento ? 0.65 + Math.sin(t * 2.4) * 0.3 : 0.75
          for (const linea of grabados) linea.opacity = opacidad
          for (const c of construcciones) {
            const avance = reducirMovimiento ? (t >= c.inicio ? 1 : 0) : (t - c.inicio) / 0.9
            c.pieza.scale.setScalar(Math.max(0.001, rebotar(avance)))
            c.linea.opacity = 0.8 * (1 - suavizar(avance))
            c.grabado.visible = avance < 1
          }
          if (campana) campana.grupo.position.y = 0.2 + 2 * (1 - suavizar((t - campana.inicio) / 1.4))
          if (lacre) lacre.malla.scale.setScalar(Math.max(0.001, rebotar((t - lacre.inicio) / 0.5)))
        },
      }
    },

    cuadro(t) {
      if (reducirMovimiento) return
      banderas.mover(t)
      const p = polvo.geometry.attributes.position
      for (let i = 0; i < motas; i++) {
        p.setY(i, (p.getY(i) + 0.0016) % altoTotal)
        p.setX(i, p.getX(i) + Math.sin(t * 0.5 + i) * 0.0006)
      }
      p.needsUpdate = true
    },

    destruir() {
      entorno.dispose()
      pmrem.dispose()
    },
  }
}
