/*
 * El gabinete de curiosidades (el Atlas): estantes de madera, un pedestal con placa de latón en cada nicho y
 * dioramas pintados. Lo que falta queda grabado en líneas; lo nuevo crece desde el suelo y, si completó el logro,
 * su pedestal pasa a latón y se estampa el lacre.
 *
 * Hay dos luces y nada más: cada luz de más entra en el shader de todos los materiales, y con una lámpara por nicho
 * la vitrina tardaba segundos en compilarlos. La lámpara de cada nicho va pintada (ver `focoPintado`).
 */
import * as THREE from 'three'
import type { VitrinaGabinete } from '../../tema/tipos'
import type { Logro } from '../../types'
import {
  ALTO, ANCHO, Banderas, type Contexto, demoras, ESCALA_DIORAMA, type Estilo, esNueva, type NichoEstilo, rebotar, suavizar,
  texturaBandera,
} from '../comun'
import { armarDiorama } from '../dioramas'
import { cilindro, construida, esfera, type Pieza } from '../piezas'

/** El pedestal de latón de un logro conseguido: más alto que el de madera (0.2), y el diorama sube con él. */
const ALTO_DORADO = 0.38

/**
 * Un degradé blanco cuya opacidad la da `alfa(u, v)`, con `u` y `v` de 0 a 1. Pinta la luz de cada nicho: el color
 * lo pone el material, que lo suma a lo que hay detrás.
 */
function degrade(alfa: (u: number, v: number) => number, lado = 128) {
  const datos = new Uint8Array(lado * lado * 4).fill(255)
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) datos[(y * lado + x) * 4 + 3] = Math.round(255 * Math.min(Math.max(alfa(x / (lado - 1), y / (lado - 1)), 0), 1))
  }
  const textura = new THREE.DataTexture(datos, lado, lado)
  textura.magFilter = textura.minFilter = THREE.LinearFilter
  textura.needsUpdate = true
  return textura
}

/** Lo que se anima en una pieza nueva: la pieza construida crece desde el suelo y el grabado se apaga. */
interface Construccion {
  pieza: THREE.Object3D
  grabado: THREE.Object3D
  linea: THREE.LineBasicMaterial
  inicio: number
}

export function gabinete(V: VitrinaGabinete, contexto: Contexto): Estilo {
  const { renderer, escena, medidas, reducirMovimiento, inicio } = contexto
  const { anchoTotal, altoTotal, filas, columnas } = medidas
  const D = V.diorama
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.9
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  escena.fog = new THREE.Fog(V.fondo, 22, 46)

  // Un cuarto chico con tres ventanas, para que el latón tenga qué reflejar.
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
  const latonPulido = new THREE.MeshStandardMaterial({ color: V.laton, metalness: 0.8, roughness: 0.22, envMapIntensity: 1.6 })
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
  for (let c = 0; c <= columnas; c++) {
    const borde = c === 0 || c === columnas
    const x = -anchoTotal / 2 + 0.15 + c * ANCHO + (c === 0 ? -0.07 : c === columnas ? 0.07 : 0)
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
  escena.add(new THREE.HemisphereLight(V.luz.cielo, V.maderaOscura, 0.4 * Math.PI))
  const clave = new THREE.DirectionalLight(V.luz.clave, 0.75 * Math.PI)
  clave.castShadow = true
  clave.shadow.bias = -0.0006
  clave.shadow.normalBias = 0.02
  // Apunta al centro del gabinete y su sombra lo cubre entero, aunque sea largo.
  const mitad = (filas * ALTO) / 2
  clave.position.set(-5, mitad + 8, 9)
  clave.target.position.set(0, mitad - 2, 0)
  Object.assign(clave.shadow.camera, { left: -anchoTotal / 2 - 1, right: anchoTotal / 2 + 1, top: mitad + 4, bottom: -mitad - 4, near: 1, far: 40 })
  clave.shadow.mapSize.setScalar(anchoTotal > 12 ? 4096 : 2048)
  escena.add(clave, clave.target)

  // ---------- la lámpara de cada nicho, pintada ----------
  // El charco de luz sobre el estante, más fuerte al pie del pedestal.
  const texturaCharco = degrade((u, v) => (1 - Math.min(1, Math.hypot(u * 2 - 1, v * 2 - 1))) ** 1.6)
  // El lavado de la pared: un cono que se abre desde la lámpara, arriba, y se apaga hacia el estante.
  const texturaPared = degrade((u, v) => {
    const ancho = 0.18 + 0.8 * v
    const lado = Math.max(0, 1 - Math.abs(u * 2 - 1) / ancho)
    return lado ** 1.5 * (1 - v) ** 0.8 * Math.min(1, v * 6)
  })
  // El halo detrás del diorama de un logro conseguido.
  const texturaHalo = degrade((u, v) => (1 - Math.min(1, Math.hypot(u * 2 - 1, v * 2 - 1))) ** 2.2, 64)
  contexto.texturas.push(texturaCharco, texturaPared, texturaHalo)
  const luzPintada = (textura: THREE.Texture, color: string) =>
    new THREE.MeshBasicMaterial({
      map: textura, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false,
    })

  /** El charco y el lavado de un nicho: su opacidad hace de intensidad de la lámpara. */
  function focoPintado(grupo: THREE.Group) {
    const charco = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO - 0.15, 2), luzPintada(texturaCharco, V.luz.foco))
    charco.rotation.x = -Math.PI / 2
    charco.position.set(0, 0.004, 0.05)
    charco.renderOrder = 1
    const pared = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO - 0.12, ALTO - 0.15), luzPintada(texturaPared, V.luz.foco))
    pared.position.set(0, (ALTO - 0.15) / 2, -1.03)
    pared.renderOrder = 1
    grupo.add(charco, pared)
    return [
      { material: charco.material, opacidad: 0.55 },
      { material: pared.material, opacidad: 0.4 },
    ]
  }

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
  const motas = Math.round(60 * anchoTotal)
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

      let dorado: { grupo: THREE.Group; inicio: number } | null = null
      let lacre: { malla: THREE.Mesh; inicio: number } | null = null
      if (logro.completo) {
        // Conseguido: el pedestal pasa a latón pulido, con un aro grabado a media altura. Va por encima del de
        // madera, apenas más ancho, y crece desde el estante: así se ve el brillo subir.
        const grupoDorado = new THREE.Group()
        const cuerpo = cilindro(0.875, 0.915, ALTO_DORADO, 48)
        cuerpo.translate(0, ALTO_DORADO / 2, 0)
        const capa = new THREE.Mesh(cuerpo, latonPulido)
        capa.castShadow = capa.receiveShadow = true
        const grabado = new THREE.Mesh(new THREE.TorusGeometry(0.897, 0.007, 6, 96), material(V.maderaOscura, { flatShading: false }))
        grabado.rotation.x = Math.PI / 2
        grabado.position.y = 0.13
        const filo = new THREE.Mesh(new THREE.TorusGeometry(0.877, 0.02, 8, 96), latonPulido)
        filo.rotation.x = Math.PI / 2
        filo.position.y = ALTO_DORADO
        grupoDorado.add(capa, grabado, filo)
        grupo.add(grupoDorado)
        const sello = new THREE.Mesh(cilindro(0.09, 0.095, 0.03, 20), material(D.acento, { roughness: 0.35, flatShading: false }))
        sello.rotation.x = Math.PI / 2 - 0.12
        sello.position.set(0.8, 0.1, 0.97)
        grupo.add(sello)
        // Un halo detrás del diorama, como si el latón devolviera la luz.
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: texturaHalo, color: V.luz.brillo, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false,
        }))
        halo.scale.set(1.9, 1.9, 1)
        halo.position.set(0, 1.05, -0.1)
        halo.renderOrder = 1
        grupo.add(halo)
        if (novedad?.sellado) {
          const ultima = Math.max(inicio + 0.9, ...construcciones.map((c) => c.inicio))
          dorado = { grupo: grupoDorado, inicio: ultima + 0.8 }
          lacre = { malla: sello, inicio: ultima + 1.9 }
          grupoDorado.scale.y = 0.001
          sello.scale.setScalar(0.001)
        }
      }

      const intensidad = logro.completo ? 1 : 0.55
      const foco = focoPintado(grupo)
      let encendido = reducirMovimiento ? 1 : 0

      const nicho: NichoEstilo = {
        diorama,
        globo,
        altura: logro.completo && !dorado ? ALTO_DORADO : 0.2,
        novedad: construcciones.length > 0 || dorado !== null,
        actualizar(t, { activo, enfocado, otroEnfocado }) {
          const construyendo = construcciones.some((c) => t < c.inicio + 1) || (dorado !== null && t < dorado.inicio + 1.4)
          const destinoLuz = activo || construyendo ? 1.5 : otroEnfocado ? 0.45 : 1
          encendido += (destinoLuz - encendido) * 0.08
          for (const { material: m, opacidad } of foco) m.opacity = opacidad * intensidad * encendido
          const opacidad = enfocado && !reducirMovimiento ? 0.65 + Math.sin(t * 2.4) * 0.3 : 0.75
          for (const linea of grabados) linea.opacity = opacidad
          for (const c of construcciones) {
            const avance = reducirMovimiento ? (t >= c.inicio ? 1 : 0) : (t - c.inicio) / 0.9
            c.pieza.scale.setScalar(Math.max(0.001, rebotar(avance)))
            c.linea.opacity = 0.8 * (1 - suavizar(avance))
            c.grabado.visible = avance < 1
          }
          if (dorado) {
            const avance = reducirMovimiento ? (t >= dorado.inicio ? 1 : 0) : suavizar((t - dorado.inicio) / 1.2)
            dorado.grupo.scale.y = Math.max(0.001, avance)
            nicho.altura = 0.2 + (ALTO_DORADO - 0.2) * avance
          }
          if (lacre) lacre.malla.scale.setScalar(Math.max(0.001, rebotar((t - lacre.inicio) / 0.5)))
        },
      }
      return nicho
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
      latonPulido.dispose()
      entorno.dispose()
      pmrem.dispose()
    },
  }
}
