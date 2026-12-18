/*
 * La maqueta (Cristal): una galería clara con estantes laqueados y una maqueta de arquitectura por logro, dentro de
 * su urna de acrílico. La escenografía es blanca; lo cumplido es vidrio del color de lo visitado y lo que falta,
 * acrílico esmerilado con el canto del color del deseo. Un logro completo enciende un anillo en la base.
 *
 * Como en el gabinete, hay dos luces y nada más (ver gabinete.ts): una luz de más entra en todos los shaders.
 */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { VitrinaMaqueta } from '../../tema/tipos'
import type { Logro } from '../../types'
import {
  ALTO, ANCHO, Banderas, type Contexto, demoras, ESCALA_DIORAMA, type Estilo, esNueva, type NichoEstilo, rebotar, suavizar,
  texturaBandera,
} from '../comun'
import { armarDiorama } from '../dioramas'
import { type Colores, construida, type Pieza } from '../piezas'

/** Qué tan alto es el pedestal: el diorama se apoya encima. */
const ALTO_PEDESTAL = 0.18

/** Lo que se anima en una pieza nueva: crece desde el suelo y el acrílico de lo que faltaba se va. */
interface Construccion {
  pieza: THREE.Object3D
  esmerilado: THREE.Object3D
  inicio: number
}

/** Los dioramas se arman con los colores del gabinete; en la maqueta todo es blanco, salvo el agua. */
function coloresDe(V: VitrinaMaqueta): Colores {
  const m = V.maqueta
  return {
    madera: m,
    diorama: {
      tierra: m, arena: m, roca: m, nieve: m, hielo: m, agua: V.agua, muro: m, muroSombra: m, techo: m, acento: m,
      vegetacion: m, cielo: m, ocre: m, salvia: m, malva: m, blanco: m,
    },
  }
}

export function maqueta(V: VitrinaMaqueta, contexto: Contexto): Estilo {
  const { renderer, escena, medidas, reducirMovimiento, inicio } = contexto
  const { anchoTotal, altoTotal, filas, columnas } = medidas
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  escena.fog = new THREE.Fog(V.fondo, 24, 48)

  // Un estudio de fotografía, para que el vidrio y el laqueado tengan qué reflejar.
  const pmrem = new THREE.PMREMGenerator(renderer)
  const estudio = new RoomEnvironment()
  const entorno = pmrem.fromScene(estudio, 0.04)
  estudio.dispose()
  escena.environment = entorno.texture
  escena.environmentIntensity = 0.55

  // ---------- materiales ----------
  const materiales = new Map<string, THREE.Material>()
  const uno = <M extends THREE.Material>(clave: string, crear: () => M): M => {
    if (!materiales.has(clave)) materiales.set(clave, crear())
    return materiales.get(clave) as M
  }
  const mate = (color: string, suave = false) =>
    uno(`mate${color}${suave}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.75, flatShading: !suave }))
  const laca = new THREE.MeshPhysicalMaterial({ color: V.estante, roughness: 0.3, clearcoat: 0.5 })
  const vidrio = new THREE.MeshPhysicalMaterial({
    color: V.cumplido, roughness: 0.12, transparent: true, opacity: 0.92, clearcoat: 1, clearcoatRoughness: 0.05,
    flatShading: true, envMapIntensity: 1.4,
  })
  const agua = new THREE.MeshPhysicalMaterial({ color: V.agua, roughness: 0.2, transparent: true, opacity: 0.85, clearcoat: 1 })
  const esmerilado = new THREE.MeshStandardMaterial({
    color: V.esmerilado, roughness: 0.6, transparent: true, opacity: 0.28, depthWrite: false, flatShading: true,
  })
  const canto = new THREE.LineBasicMaterial({ color: V.canto, transparent: true, opacity: 0.5 })
  const cromo = new THREE.MeshStandardMaterial({ color: V.cromo, metalness: 1, roughness: 0.18 })
  for (const m of [laca, vidrio, agua, esmerilado, canto, cromo]) materiales.set(m.uuid, m)

  function mallaDe(pieza: Pieza): THREE.Mesh {
    const m = pieza.bandera
      ? new THREE.MeshStandardMaterial({ map: texturaBandera(pieza.bandera, contexto), side: THREE.DoubleSide, roughness: 0.7 })
      : pieza.metal ? cromo
        : pieza.o !== 'escena' ? vidrio
          : pieza.c === V.agua ? agua : mate(V.maqueta, pieza.suave)
    if (pieza.bandera) materiales.set(m.uuid, m)
    const malla = new THREE.Mesh(pieza.g, m)
    malla.castShadow = true
    malla.receiveShadow = !pieza.bandera
    return malla
  }

  function esmeriladoDe(pieza: Pieza) {
    const grupo = new THREE.Group()
    grupo.add(new THREE.Mesh(pieza.g, esmerilado), new THREE.LineSegments(new THREE.EdgesGeometry(pieza.g, 30), canto))
    return grupo
  }

  // ---------- la galería: estantes laqueados sobre una pared clara ----------
  const sala = new THREE.Group()
  escena.add(sala)
  const tabla = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const malla = new THREE.Mesh(g, m)
    malla.position.set(x, y, z)
    malla.castShadow = malla.receiveShadow = true
    sala.add(malla)
  }
  tabla(new THREE.BoxGeometry(anchoTotal + 2, altoTotal + 2, 0.1), mate(V.pared, true), 0, altoTotal / 2 - 0.15, -1.1)
  for (let f = 0; f <= filas; f++) tabla(new RoundedBoxGeometry(anchoTotal + 0.1, 0.09, 2, 3, 0.04), laca, 0, f * ALTO - 0.045, 0)
  for (let c = 0; c <= columnas; c++) {
    tabla(new RoundedBoxGeometry(0.06, altoTotal, 2, 3, 0.025), laca, -anchoTotal / 2 + 0.15 + c * ANCHO, altoTotal / 2 - 0.15, 0)
  }
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), mate(V.piso, true))
  piso.rotation.x = -Math.PI / 2
  piso.position.y = -0.4
  piso.receiveShadow = true
  escena.add(piso)

  // ---------- la luz: de día, pareja, con sombras suaves ----------
  // Three.js mide la luz en unidades físicas: las intensidades van multiplicadas por π.
  escena.add(new THREE.HemisphereLight(V.luz.cielo, V.luz.suelo, 0.85 * Math.PI))
  const sol = new THREE.DirectionalLight(V.luz.sol, 0.9 * Math.PI)
  sol.castShadow = true
  sol.shadow.bias = -0.0005
  sol.shadow.normalBias = 0.02
  sol.shadow.radius = 6
  const mitad = (filas * ALTO) / 2
  sol.position.set(-3, mitad + 9, 10)
  sol.target.position.set(0, mitad - 2, 0)
  Object.assign(sol.shadow.camera, { left: -anchoTotal / 2 - 1, right: anchoTotal / 2 + 1, top: mitad + 4, bottom: -mitad - 4, near: 1, far: 40 })
  sol.shadow.mapSize.setScalar(anchoTotal > 12 ? 4096 : 2048)
  escena.add(sol, sol.target)

  // ---------- la tarjeta con el nombre: blanca y redondeada, como las del panel ----------
  const tarjetaFondo = new THREE.MeshStandardMaterial({ color: V.tarjeta.papel, roughness: 0.6 })
  materiales.set(tarjetaFondo.uuid, tarjetaFondo)
  const cuerpoTarjeta = new RoundedBoxGeometry(1.1, 0.29, 0.02, 3, 0.06)

  function tarjeta(logro: Logro) {
    const T = V.tarjeta, letra = V.fuentes.tarjeta
    const lienzo = document.createElement('canvas')
    lienzo.width = 720
    lienzo.height = 190
    const g = lienzo.getContext('2d')!
    g.fillStyle = T.papel
    g.beginPath()
    g.roundRect(0, 0, 720, 190, 44)
    g.fill()
    g.fillStyle = T.tinta
    let tamanio = 50
    g.font = `700 ${tamanio}px ${letra}`
    while (g.measureText(logro.nombre).width > 640 && tamanio > 28) g.font = `700 ${(tamanio -= 2)}px ${letra}`
    g.fillText(logro.nombre, 40, 76)
    if (logro.completo) {
      // Una tilde en un círculo, y la palabra.
      g.fillStyle = T.barra
      g.beginPath()
      g.arc(58, 132, 18, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = T.papel
      g.lineWidth = 5
      g.beginPath()
      g.moveTo(49, 132)
      g.lineTo(56, 139)
      g.lineTo(68, 125)
      g.stroke()
      g.font = `600 34px ${letra}`
      g.fillText(V.voz.sellado, 90, 144)
    } else {
      g.fillStyle = T.riel
      g.beginPath()
      g.roundRect(40, 122, 470, 16, 8)
      g.fill()
      if (logro.cumplidos > 0) {
        g.fillStyle = T.barra
        g.beginPath()
        g.roundRect(40, 122, Math.max(16, (470 * logro.cumplidos) / logro.total), 16, 8)
        g.fill()
      }
      g.fillStyle = T.tenue
      g.font = `600 32px ${letra}`
      g.fillText(`${logro.cumplidos} de ${logro.total}`, 535, 142)
    }
    const textura = new THREE.CanvasTexture(lienzo)
    textura.colorSpace = THREE.SRGBColorSpace
    textura.anisotropy = 8
    contexto.texturas.push(textura)
    const cara = new THREE.MeshBasicMaterial({ map: textura, transparent: true, toneMapped: false })
    materiales.set(cara.uuid, cara)
    const frente = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.29), cara)
    frente.position.set(0, 0.1, 1.03)
    frente.rotation.x = -0.18
    // Detrás, el cuerpo de la tarjeta: hace la sombra sobre el estante.
    const cuerpo = new THREE.Mesh(cuerpoTarjeta, tarjetaFondo)
    cuerpo.position.z = -0.012
    cuerpo.castShadow = true
    frente.add(cuerpo)
    return frente
  }

  // ---------- la urna, lo que tapa a un logro sin diorama y el anillo de uno completo ----------
  const cuerpoUrna = new RoundedBoxGeometry(1.95, 1.62, 1.75, 2, 0.04)
  const cantosUrna = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.95, 1.62, 1.75))
  const carasUrna = new THREE.MeshPhysicalMaterial({
    color: V.urna, roughness: 0.05, transparent: true, opacity: 0.07, depthWrite: false, clearcoat: 1,
  })
  const lineaUrna = new THREE.LineBasicMaterial({ color: V.urna, transparent: true, opacity: 0.85 })
  const bloque = new THREE.MeshPhysicalMaterial({ color: V.maqueta, roughness: 0.55, transparent: true, opacity: 0.8, clearcoat: 0.4 })
  const anillo = new THREE.MeshBasicMaterial({ color: V.cumplido, toneMapped: false })
  for (const m of [carasUrna, lineaUrna, bloque, anillo]) materiales.set(m.uuid, m)

  function urna() {
    const grupo = new THREE.Group()
    const caras = new THREE.Mesh(cuerpoUrna, carasUrna)
    caras.renderOrder = 2
    grupo.add(caras, new THREE.LineSegments(cantosUrna, lineaUrna))
    grupo.position.y = ALTO_PEDESTAL + 0.81
    return grupo
  }

  function tapado() {
    const m = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.75, 0.9, 3, 0.06), bloque)
    m.position.y = 0.375
    m.castShadow = m.receiveShadow = true
    return m
  }

  /** El anillo de luz de un logro completo, con un brillo que respira sobre el estante. */
  function aro() {
    const grupo = new THREE.Group()
    const filo = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.018, 8, 128), anillo)
    filo.rotation.x = Math.PI / 2
    filo.position.y = 0.05
    const halo = new THREE.MeshBasicMaterial({ color: V.cumplido, transparent: true, opacity: 0.16, depthWrite: false })
    materiales.set(halo.uuid, halo)
    const brillo = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 96), halo)
    brillo.rotation.x = -Math.PI / 2
    brillo.position.y = 0.004
    grupo.add(filo, brillo)
    return { grupo, halo }
  }

  const banderas = new Banderas()
  const halos: THREE.MeshBasicMaterial[] = []
  const colores = coloresDe(V)

  return {
    giro: 'vaiven',

    nicho(logro, grupo, novedad) {
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.9, ALTO_PEDESTAL, 64), laca)
      pedestal.position.y = ALTO_PEDESTAL / 2
      pedestal.castShadow = pedestal.receiveShadow = true
      grupo.add(pedestal, tarjeta(logro), urna())

      const diorama = new THREE.Group()
      diorama.position.y = ALTO_PEDESTAL
      diorama.scale.setScalar(ESCALA_DIORAMA)
      const globo = new THREE.Group()
      diorama.add(globo)
      grupo.add(diorama)

      const cuando = demoras(novedad, inicio)
      const construcciones: Construccion[] = []
      const armado = armarDiorama(logro, colores)
      if (armado) {
        let base: THREE.Object3D = diorama
        if (armado.inclinar) {
          const atril = new THREE.Group()
          atril.rotation.x = armado.inclinar
          atril.position.set(0, 0.66, 0.05)
          const pata = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.08), mate(V.maqueta))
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
          if (!construida(pieza, logro)) {
            ubicar(esmeriladoDe(pieza))
            continue
          }
          const malla = ubicar(mallaDe(pieza))
          if (pieza.bandera) banderas.sumar(malla)
          if (esNueva(pieza.o, novedad)) {
            construcciones.push({ pieza: malla, esmerilado: ubicar(esmeriladoDe(pieza)), inicio: cuando.de(pieza.o) })
            malla.scale.setScalar(0.001)
          }
        }
      } else {
        diorama.add(tapado())
      }

      let encendido: { grupo: THREE.Group; inicio: number } | null = null
      if (logro.completo) {
        const { grupo: anilloLuz, halo } = aro()
        grupo.add(anilloLuz)
        halos.push(halo)
        if (novedad?.sellado) {
          encendido = { grupo: anilloLuz, inicio: Math.max(inicio + 0.9, ...construcciones.map((c) => c.inicio)) + 1 }
          anilloLuz.scale.setScalar(0.001)
        }
      }

      const nicho: NichoEstilo = {
        diorama,
        globo,
        altura: ALTO_PEDESTAL,
        novedad: construcciones.length > 0 || encendido !== null,
        actualizar(t) {
          for (const c of construcciones) {
            const avance = reducirMovimiento ? (t >= c.inicio ? 1 : 0) : (t - c.inicio) / 0.9
            c.pieza.scale.setScalar(Math.max(0.001, rebotar(avance)))
            c.esmerilado.visible = suavizar(avance) < 1
          }
          if (encendido) {
            const avance = reducirMovimiento ? (t >= encendido.inicio ? 1 : 0) : suavizar((t - encendido.inicio) / 0.8)
            encendido.grupo.scale.setScalar(Math.max(0.001, avance))
          }
        },
      }
      return nicho
    },

    cuadro(t) {
      if (reducirMovimiento) return
      banderas.mover(t)
      for (const halo of halos) halo.opacity = 0.14 + Math.sin(t * 2) * 0.05
    },

    destruir() {
      for (const m of materiales.values()) m.dispose()
      cuerpoTarjeta.dispose()
      cuerpoUrna.dispose()
      cantosUrna.dispose()
      entorno.dispose()
      pmrem.dispose()
    },
  }
}
