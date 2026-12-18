/*
 * El plano técnico (Matriz): sin luces ni sombras, como el tema. Todo es papel con el canto en tinta; lo cumplido
 * va relleno del color de lo visitado, la escenografía queda en papel con líneas tenues y lo que falta, en línea de
 * trazos. Un logro sin diorama es una caja con su cruz, como un hueco en un plano; uno completo pinta el canto de su
 * zócalo y lleva un sello.
 *
 * Sin luces, todos los materiales son básicos: compilan al instante y no dependen de cuántos nichos haya.
 */
import * as THREE from 'three'
import type { VitrinaPlano } from '../../tema/tipos'
import type { Logro } from '../../types'
import {
  ALTO, ANCHO, Banderas, type Contexto, demoras, ESCALA_DIORAMA, type Estilo, esNueva, type NichoEstilo, rebotar, suavizar,
  texturaBandera,
} from '../comun'
import { armarDiorama } from '../dioramas'
import { type Colores, construida, type Pieza } from '../piezas'

const ALTO_ZOCALO = 0.18

interface Construccion {
  pieza: THREE.Object3D
  trazos: THREE.Object3D
  inicio: number
}

/** Los dioramas se arman con los colores del gabinete; en el plano todo es papel, salvo el agua. */
function coloresDe(V: VitrinaPlano): Colores {
  const p = V.papel
  return {
    madera: p,
    diorama: {
      tierra: p, arena: p, roca: p, nieve: p, hielo: p, agua: V.agua, muro: p, muroSombra: p, techo: p, acento: p,
      vegetacion: p, cielo: p, ocre: p, salvia: p, malva: p, blanco: p,
    },
  }
}

export function plano(V: VitrinaPlano, contexto: Contexto): Estilo {
  const { renderer, escena, medidas, reducirMovimiento, inicio } = contexto
  const { anchoTotal, altoTotal, filas, columnas } = medidas
  renderer.toneMapping = THREE.NoToneMapping
  escena.fog = new THREE.Fog(V.fondo, 26, 50)

  // ---------- materiales ----------
  const materiales = new Map<string, THREE.Material>()
  const uno = <M extends THREE.Material>(clave: string, crear: () => M): M => {
    if (!materiales.has(clave)) materiales.set(clave, crear())
    return materiales.get(clave) as M
  }
  // El relleno se corre un poco hacia atrás, para que el canto se dibuje entero encima.
  const relleno = (color: string) => uno(`r${color}`, () => new THREE.MeshBasicMaterial({
    color, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  }))
  const linea = (color: string) => uno(`l${color}`, () => new THREE.LineBasicMaterial({ color }))
  const trazos = uno('trazos', () => new THREE.LineDashedMaterial({ color: V.falta, dashSize: 0.018, gapSize: 0.014 }))

  /** Un sólido con sus cantos. */
  function solido(g: THREE.BufferGeometry, color: string, canto: string, umbral = 30) {
    const malla = new THREE.Mesh(g, relleno(color))
    malla.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, umbral), linea(canto)))
    return malla
  }

  function hecha(pieza: Pieza): THREE.Object3D {
    if (pieza.bandera) {
      const m = new THREE.MeshBasicMaterial({ map: texturaBandera(pieza.bandera, contexto), side: THREE.DoubleSide })
      materiales.set(m.uuid, m)
      return new THREE.Mesh(pieza.g, m)
    }
    if (pieza.o !== 'escena') return solido(pieza.g, V.cumplido, V.tinta)
    return pieza.c === V.agua ? solido(pieza.g, V.agua, V.aguaLinea, 40) : solido(pieza.g, V.papel, V.escena, 40)
  }

  function falta(pieza: Pieza): THREE.Object3D {
    const lineas = new THREE.LineSegments(new THREE.EdgesGeometry(pieza.g, 30), trazos)
    lineas.computeLineDistances()
    return lineas
  }

  // ---------- la sala: la pared con la trama del mapa y estantes de papel con canto de tinta ----------
  const lienzoTrama = document.createElement('canvas')
  lienzoTrama.width = lienzoTrama.height = 16
  const g = lienzoTrama.getContext('2d')!
  g.fillStyle = V.pared
  g.fillRect(0, 0, 16, 16)
  g.fillStyle = V.trama
  g.beginPath()
  g.arc(8, 8, 1.6, 0, Math.PI * 2)
  g.fill()
  const trama = new THREE.CanvasTexture(lienzoTrama)
  trama.wrapS = trama.wrapT = THREE.RepeatWrapping
  trama.colorSpace = THREE.SRGBColorSpace
  trama.repeat.set((anchoTotal + 4) * 9, (altoTotal + 4) * 9)
  contexto.texturas.push(trama)
  const pared = new THREE.Mesh(new THREE.PlaneGeometry(anchoTotal + 4, altoTotal + 4), uno('pared', () => new THREE.MeshBasicMaterial({ map: trama })))
  pared.position.set(0, altoTotal / 2 - 0.15, -1.05)
  escena.add(pared)
  const tabla = (w: number, h: number, d: number, x: number, y: number) => {
    const s = solido(new THREE.BoxGeometry(w, h, d), V.papel, V.tinta)
    s.position.set(x, y, 0)
    escena.add(s)
  }
  for (let f = 0; f <= filas; f++) tabla(anchoTotal, 0.07, 2, 0, f * ALTO - 0.035)
  for (let c = 0; c <= columnas; c++) tabla(0.05, altoTotal, 2, -anchoTotal / 2 + 0.15 + c * ANCHO, altoTotal / 2 - 0.15)

  // ---------- la etiqueta: el nombre en tinta, una celda por objetivo y la cifra ----------
  function etiqueta(logro: Logro) {
    const { etiqueta: letra, cifra } = V.fuentes
    const lienzo = document.createElement('canvas')
    lienzo.width = 760
    lienzo.height = 200
    const c = lienzo.getContext('2d')!
    c.fillStyle = V.papel
    c.fillRect(0, 0, 760, 200)
    c.strokeStyle = V.tinta
    c.lineWidth = 5
    c.strokeRect(2.5, 2.5, 755, 195)
    c.fillStyle = V.tinta
    const nombre = logro.nombre.toUpperCase()
    let tamanio = 40
    c.font = `500 ${tamanio}px ${letra}`
    while (c.measureText(nombre).width > 680 && tamanio > 24) c.font = `500 ${(tamanio -= 2)}px ${letra}`
    c.fillText(nombre, 34, 70)
    c.fillStyle = V.cumplido
    if (logro.completo) {
      c.font = `900 64px ${cifra}`
      c.fillText(V.voz.sellado, 34, 160)
    } else {
      // Una celda por objetivo; si son más de 24, la proporción.
      const celdas = Math.min(24, logro.total), llenas = Math.round((logro.cumplidos / logro.total) * celdas)
      const ancho = Math.min(28, 440 / celdas)
      c.strokeStyle = V.tinta
      c.lineWidth = 2
      for (let i = 0; i < celdas; i++) {
        if (i < llenas) c.fillRect(34 + i * ancho, 112, ancho - 6, 34)
        else c.strokeRect(35 + i * ancho, 113, ancho - 8, 32)
      }
      c.font = `900 60px ${cifra}`
      c.textAlign = 'right'
      c.fillText(`${logro.cumplidos}/${logro.total}`, 726, 152)
    }
    const textura = new THREE.CanvasTexture(lienzo)
    textura.colorSpace = THREE.SRGBColorSpace
    textura.anisotropy = 8
    contexto.texturas.push(textura)
    const cara = new THREE.MeshBasicMaterial({ map: textura })
    materiales.set(cara.uuid, cara)
    const malla = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.3), cara)
    malla.position.set(0, 0.1, 1.03)
    malla.rotation.x = -0.18
    return malla
  }

  /** El zócalo cuadrado; completo, con el canto de arriba del color de lo visitado. */
  function zocalo(logro: Logro) {
    const grupo = new THREE.Group()
    const cuerpo = solido(new THREE.BoxGeometry(1.7, ALTO_ZOCALO, 1.5), V.papel, V.tinta)
    cuerpo.position.y = ALTO_ZOCALO / 2
    grupo.add(cuerpo)
    if (logro.completo) {
      const banda = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.035, 1.52), relleno(V.cumplido))
      banda.position.y = ALTO_ZOCALO - 0.015
      grupo.add(banda)
    }
    return grupo
  }

  /** Un hueco en el plano: la caja con su cruz. */
  function sinDiorama() {
    const g = new THREE.BoxGeometry(0.9, 0.75, 0.9)
    g.translate(0, 0.375, 0)
    const caja = solido(g, V.papel, V.tinta)
    const cruz = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.45, 0, 0.451), new THREE.Vector3(0.45, 0.75, 0.451),
      new THREE.Vector3(0.45, 0, 0.451), new THREE.Vector3(-0.45, 0.75, 0.451),
    ])
    caja.add(new THREE.LineSegments(cruz, linea(V.tinta)))
    return caja
  }

  // El sello de un logro completo: un cuadrado del color de lo visitado con la tilde en papel.
  const lienzoSello = document.createElement('canvas')
  lienzoSello.width = lienzoSello.height = 128
  const s = lienzoSello.getContext('2d')!
  s.fillStyle = V.cumplido
  s.fillRect(0, 0, 128, 128)
  s.strokeStyle = V.papel
  s.lineWidth = 14
  s.beginPath()
  s.moveTo(30, 66)
  s.lineTo(54, 90)
  s.lineTo(100, 40)
  s.stroke()
  const texturaSello = new THREE.CanvasTexture(lienzoSello)
  texturaSello.colorSpace = THREE.SRGBColorSpace
  contexto.texturas.push(texturaSello)
  const caraSello = uno('sello', () => new THREE.MeshBasicMaterial({ map: texturaSello }))
  const cuadroSello = new THREE.PlaneGeometry(0.2, 0.2)

  const banderas = new Banderas()
  const colores = coloresDe(V)

  return {
    giro: 'vaiven',

    nicho(logro, grupo, novedad) {
      grupo.add(zocalo(logro), etiqueta(logro))
      const diorama = new THREE.Group()
      diorama.position.y = ALTO_ZOCALO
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
          const pata = solido(new THREE.BoxGeometry(0.5, 0.6, 0.08), V.papel, V.tinta)
          pata.position.set(0, 0.3, -0.25)
          pata.rotation.x = 0.35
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
            ubicar(falta(pieza))
            continue
          }
          const objeto = ubicar(hecha(pieza))
          if (pieza.bandera) banderas.sumar(objeto as THREE.Mesh)
          if (esNueva(pieza.o, novedad)) {
            construcciones.push({ pieza: objeto, trazos: ubicar(falta(pieza)), inicio: cuando.de(pieza.o) })
            objeto.scale.setScalar(0.001)
          }
        }
      } else {
        diorama.add(sinDiorama())
      }

      let sellado: { malla: THREE.Mesh; inicio: number } | null = null
      if (logro.completo) {
        const sello = new THREE.Mesh(cuadroSello, caraSello)
        sello.position.set(0.68, 0.3, 1.04)
        sello.rotation.set(-0.18, 0, -0.12)
        grupo.add(sello)
        if (novedad?.sellado) {
          sellado = { malla: sello, inicio: Math.max(inicio + 0.9, ...construcciones.map((c) => c.inicio)) + 1 }
          sello.scale.setScalar(0.001)
        }
      }

      const nicho: NichoEstilo = {
        diorama,
        globo,
        altura: ALTO_ZOCALO,
        novedad: construcciones.length > 0 || sellado !== null,
        actualizar(t) {
          for (const c of construcciones) {
            const avance = reducirMovimiento ? (t >= c.inicio ? 1 : 0) : (t - c.inicio) / 0.9
            c.pieza.scale.setScalar(Math.max(0.001, rebotar(avance)))
            c.trazos.visible = suavizar(avance) < 1
          }
          if (sellado) {
            const avance = reducirMovimiento ? (t >= sellado.inicio ? 1 : 0) : rebotar((t - sellado.inicio) / 0.6)
            sellado.malla.scale.setScalar(Math.max(0.001, avance))
          }
        },
      }
      return nicho
    },

    cuadro(t) {
      if (!reducirMovimiento) banderas.mover(t)
    },

    destruir() {
      for (const m of materiales.values()) m.dispose()
      cuadroSello.dispose()
    },
  }
}
