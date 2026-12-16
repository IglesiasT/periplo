/*
 * La sala de proyección (Órbita): cada logro es un holograma sobre un emisor. Lo cumplido se proyecta entero, con
 * el color de lo visitado; lo que falta es una señal débil, el contorno punteado con el color del deseo; la
 * escenografía queda tenue. Lo nuevo se materializa de abajo hacia arriba. Un logro completo tiene dos anillos que
 * giran y un escudo de malla; uno sin diorama, estática.
 */
import * as THREE from 'three'
import type { VitrinaHolograma } from '../../tema/tipos'
import type { Logro } from '../../types'
import {
  ALTO, ANCHO, Banderas, type Contexto, demoras, ESCALA_DIORAMA, type Estilo, esNueva, posicionDe, suavizar,
  texturaBandera,
} from '../comun'
import { armarDiorama } from '../dioramas'
import { construida } from '../piezas'

const VERTICE = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vVista;
  varying float vAltura;
  varying vec3 vMundo;
  void main() {
    vAltura = position.y;
    vec4 mundo = modelMatrix * vec4(position, 1.0);
    vMundo = mundo.xyz;
    vec4 vista = viewMatrix * mundo;
    vNormal = normalize(normalMatrix * normal);
    vVista = normalize(-vista.xyz);
    gl_Position = projectionMatrix * vista;
  }`

// El holograma: más brillante en los bordes (Fresnel), con líneas de barrido que suben y un parpadeo leve.
// Mientras se materializa, lo que está arriba del corte no se dibuja y el corte brilla.
const FRAGMENTO = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTiempo;
  uniform float uAparicion;
  uniform float uMin;
  uniform float uMax;
  uniform float uOpacidad;
  uniform float uLinea;
  varying vec3 vNormal;
  varying vec3 vVista;
  varying float vAltura;
  varying vec3 vMundo;
  void main() {
    float corte = mix(uMin - 0.01, uMax + 0.01, uAparicion);
    if (vAltura > corte) discard;
    float borde = uLinea > 0.5 ? 1.0 : pow(1.0 - abs(dot(normalize(vNormal), normalize(vVista))), 2.0);
    float barrido = 0.6 + 0.4 * step(0.45, fract(vMundo.y * 55.0 - uTiempo * 1.6));
    float parpadeo = 0.93 + 0.07 * sin(uTiempo * 31.0 + vMundo.x * 4.0);
    float filo = (1.0 - step(0.999, uAparicion)) * smoothstep(0.035, 0.0, corte - vAltura);
    float luz = uLinea > 0.5 ? 1.0 : 0.22 + 1.5 * borde;
    vec3 color = uColor * luz * barrido * parpadeo + uColor * filo * 2.5;
    float alfa = (uLinea > 0.5 ? 0.9 : 0.12 + 0.75 * borde) * barrido * uOpacidad + filo;
    gl_FragColor = vec4(color, alfa);
  }`

const HAZ_VERTICE = 'varying float vAltura; void main() { vAltura = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
const HAZ_FRAGMENTO = `
  uniform vec3 uColor;
  uniform float uFuerza;
  varying float vAltura;
  void main() { float a = pow(1.0 - (vAltura + 0.9) / 1.8, 2.5) * uFuerza; gl_FragColor = vec4(uColor * a * 2.0, a); }`

type MaterialHolo = THREE.ShaderMaterial & { uniforms: { uAparicion: { value: number }; uOpacidad: { value: number } } }

export function holograma(V: VitrinaHolograma, contexto: Contexto): Estilo {
  const { renderer, escena, medidas, reducirMovimiento, inicio } = contexto
  const { anchoTotal, altoTotal, filas, columnas } = medidas
  renderer.toneMapping = THREE.NoToneMapping
  escena.fog = new THREE.Fog(V.fondo, 20, 42)
  const tiempo = { value: 0 }

  function holo(color: string, linea: boolean, geometria: THREE.BufferGeometry): MaterialHolo {
    geometria.computeBoundingBox()
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(color) }, uTiempo: tiempo, uAparicion: { value: 1 }, uOpacidad: { value: 1 },
        uMin: { value: geometria.boundingBox!.min.y }, uMax: { value: geometria.boundingBox!.max.y }, uLinea: { value: linea ? 1 : 0 },
      },
      vertexShader: VERTICE, fragmentShader: FRAGMENTO,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }) as MaterialHolo
  }
  const aditivo = (color: string, opacity: number) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })

  // Un brillo redondo para las motas y la estática: el color del brillo, que se apaga hacia el borde.
  const brillo = (() => {
    const lado = 64, c = new THREE.Color(V.brillo)
    const lienzo = document.createElement('canvas')
    lienzo.width = lienzo.height = lado
    const g = lienzo.getContext('2d')!
    const imagen = g.createImageData(lado, lado)
    for (let y = 0; y < lado; y++) {
      for (let x = 0; x < lado; x++) {
        const d = Math.hypot(x - lado / 2, y - lado / 2) / (lado / 2)
        imagen.data.set([c.r * 255, c.g * 255, c.b * 255, Math.max(0, 1 - d) ** 2 * 255], (y * lado + x) * 4)
      }
    }
    g.putImageData(imagen, 0, 0)
    const textura = new THREE.CanvasTexture(lienzo)
    contexto.texturas.push(textura)
    return textura
  })()

  // ---------- la sala ----------
  escena.add(new THREE.HemisphereLight(V.texto, V.fondo, 0.8))
  const metal = new THREE.MeshStandardMaterial({ color: V.estante, metalness: 0.7, roughness: 0.45 })
  const sala = new THREE.Group()
  escena.add(sala)
  const losa = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const malla = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), metal)
    malla.position.set(x, y, z)
    sala.add(malla)
  }
  // Estantes de metal oscuro con una línea de luz en el canto.
  for (let f = 0; f <= filas; f++) {
    losa(anchoTotal + 0.2, 0.08, 2.2, 0, f * ALTO - 0.04, 0)
    const filete = new THREE.Mesh(new THREE.BoxGeometry(anchoTotal + 0.2, 0.012, 0.012), aditivo(V.filete, 0.55))
    filete.position.set(0, f * ALTO, 1.11)
    sala.add(filete)
  }
  for (let c = 0; c <= columnas; c++) losa(0.06, altoTotal, 2.2, -anchoTotal / 2 + 0.15 + c * ANCHO, altoTotal / 2 - 0.15, 0)
  // El fondo, una retícula tenue como una pantalla apagada; abajo, un piso de grilla que se pierde en la niebla.
  const reticula = (() => {
    const lienzo = document.createElement('canvas')
    lienzo.width = lienzo.height = 128
    const g = lienzo.getContext('2d')!
    g.strokeStyle = V.reticula
    for (let i = 0; i <= 128; i += 16) {
      g.beginPath()
      g.moveTo(i + 0.5, 0)
      g.lineTo(i + 0.5, 128)
      g.moveTo(0, i + 0.5)
      g.lineTo(128, i + 0.5)
      g.stroke()
    }
    const textura = new THREE.CanvasTexture(lienzo)
    textura.wrapS = textura.wrapT = THREE.RepeatWrapping
    textura.repeat.set(anchoTotal * 2, altoTotal * 2)
    contexto.texturas.push(textura)
    return textura
  })()
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(anchoTotal, altoTotal), new THREE.MeshBasicMaterial({ map: reticula, transparent: true, opacity: 0.5 }))
  fondo.position.set(0, altoTotal / 2 - 0.15, -1.05)
  sala.add(fondo)
  const piso = new THREE.GridHelper(80, 80, V.reticula, V.reticula)
  piso.position.y = -0.6
  const lineasPiso = piso.material as THREE.LineBasicMaterial
  lineasPiso.transparent = true
  lineasPiso.opacity = 0.35
  escena.add(piso)

  // ---------- el rótulo flotante: esquinas de visor, el nombre y el avance en segmentos ----------
  function rotulo(logro: Logro) {
    const lienzo = document.createElement('canvas')
    lienzo.width = 720
    lienzo.height = 150
    const g = lienzo.getContext('2d')!
    const marco = logro.completo ? V.cumplido : V.senial
    g.strokeStyle = marco
    g.lineWidth = 3
    for (const [x, y, sx, sy] of [[8, 8, 1, 1], [712, 8, -1, 1], [8, 142, 1, -1], [712, 142, -1, -1]]) {
      g.beginPath()
      g.moveTo(x, y + 26 * sy)
      g.lineTo(x, y)
      g.lineTo(x + 26 * sx, y)
      g.stroke()
    }
    const nombre = V.mayusculas ? logro.nombre.toLocaleUpperCase('es') : logro.nombre
    let tamanio = 40
    g.font = `500 ${tamanio}px ${V.fuentes.rotulo}`
    while (g.measureText(nombre).width > 660 && tamanio > 22) g.font = `500 ${(tamanio -= 2)}px ${V.fuentes.rotulo}`
    g.fillStyle = V.texto
    g.fillText(nombre, 30, 62)
    const segmentos = Math.min(logro.total, 24), ancho = 470 / segmentos
    const llenos = Math.round((logro.cumplidos / logro.total) * segmentos)
    g.lineWidth = 2
    for (let i = 0; i < segmentos; i++) {
      g.strokeStyle = i < llenos ? V.cumplido : V.senial
      g.strokeRect(30 + i * ancho, 92, ancho - 5, 22)
      if (i < llenos) {
        g.fillStyle = V.cumplido
        g.fillRect(30 + i * ancho, 92, ancho - 5, 22)
      }
    }
    g.fillStyle = logro.completo ? V.cumplido : V.texto
    g.font = `400 30px ${V.fuentes.rotulo}`
    const avance = logro.completo ? V.voz.sellado : `${logro.cumplidos}/${logro.total}`
    g.fillText(V.mayusculas ? avance.toLocaleUpperCase('es') : avance, 520, 113)
    const textura = new THREE.CanvasTexture(lienzo)
    textura.colorSpace = THREE.SRGBColorSpace
    textura.anisotropy = 8
    contexto.texturas.push(textura)
    const malla = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.31), new THREE.MeshBasicMaterial({
      map: textura, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    malla.position.set(0, 0.17, 1.1)
    malla.rotation.x = -0.1
    return malla
  }

  // ---------- lo que se mueve en cada cuadro ----------
  const banderas = new Banderas()
  let siguiente = 0
  const estaticas: THREE.Points[] = []
  const motas = (() => {
    const cantidad = 500, posiciones = new Float32Array(cantidad * 3)
    for (let i = 0; i < cantidad; i++) {
      const [x, y, z] = posicionDe(i % medidas.nichos, medidas)
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.7
      posiciones.set([x + Math.cos(a) * r, y + Math.random() * 1.9, z + Math.sin(a) * r], i * 3)
    }
    const puntos = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(posiciones, 3)),
      new THREE.PointsMaterial({ color: V.senial, size: 0.03, map: brillo, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }),
    )
    sala.add(puntos)
    return puntos
  })()

  return {
    giro: 'continuo',

    nicho(logro, grupo, novedad) {
      const indice = siguiente++
      const color = logro.completo ? V.cumplido : V.senial
      // El emisor: un disco oscuro con un aro de luz y el haz que sube.
      const disco = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.86, 0.12, 48), metal)
      disco.position.y = 0.06
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.012, 6, 96), aditivo(color, 0.9))
      aro.rotation.x = Math.PI / 2
      aro.position.y = 0.125
      const fuerza = logro.completo ? 0.22 : 0.1
      const haz = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 1.8, 64, 1, true), new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uFuerza: { value: fuerza } },
        vertexShader: HAZ_VERTICE, fragmentShader: HAZ_FRAGMENTO,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      }))
      haz.position.y = 1.03
      grupo.add(disco, aro, haz, rotulo(logro))

      const diorama = new THREE.Group()
      diorama.position.y = 0.14
      diorama.scale.setScalar(ESCALA_DIORAMA)
      const globo = new THREE.Group()
      diorama.add(globo)
      grupo.add(diorama)

      const cuando = demoras(novedad, inicio, 0.6, 0.5)
      const punteados: THREE.LineDashedMaterial[] = []
      const aparecen: { materiales: MaterialHolo[]; inicio: number }[] = []
      // Una bandera nueva no se puede cortar como el holograma: aparece entera cuando termina de materializarse su mástil.
      const banderasNuevas: { malla: THREE.Mesh; inicio: number }[] = []
      // Los hologramas pintan con un color según el objetivo: los colores de los dioramas no se usan.
      const neutro = Object.fromEntries(Object.keys(V).map((k) => [k, V.escena])) as Record<string, string>
      const armado = armarDiorama(logro, { diorama: neutro as never, madera: V.escena })

      if (armado) {
        let base: THREE.Object3D = diorama
        if (armado.inclinar) {
          base = new THREE.Group()
          base.rotation.x = armado.inclinar
          base.position.set(0, 0.66, 0.05)
          diorama.add(base)
        }
        for (const pieza of armado.piezas) {
          const parte = new THREE.Group()
          parte.position.set(...pieza.p)
          parte.rotation.set(...pieza.r)
          ;(pieza.gira ? globo : base).add(parte)
          if (!construida(pieza, logro)) {
            // Señal débil: el contorno punteado, que titila.
            const linea = new THREE.LineDashedMaterial({
              color: V.senial, dashSize: 0.025, gapSize: 0.03, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false,
            })
            const contorno = new THREE.LineSegments(new THREE.EdgesGeometry(pieza.g, 25), linea)
            contorno.computeLineDistances()
            parte.add(contorno)
            punteados.push(linea)
            continue
          }
          const deEscena = pieza.o === 'escena'
          const tono = deEscena ? V.escena : V.cumplido
          const borde = holo(tono, true, pieza.g)
          const materiales = [borde]
          let relleno: THREE.Material
          if (pieza.bandera) {
            relleno = new THREE.MeshBasicMaterial({ map: texturaBandera(pieza.bandera, contexto), transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })
          } else {
            relleno = holo(tono, false, pieza.g)
            materiales.push(relleno as MaterialHolo)
          }
          if (deEscena) for (const m of materiales) m.uniforms.uOpacidad.value = 0.32
          const malla = new THREE.Mesh(pieza.g, relleno)
          parte.add(malla, new THREE.LineSegments(new THREE.EdgesGeometry(pieza.g, 25), borde))
          if (pieza.bandera) banderas.sumar(malla)
          if (esNueva(pieza.o, novedad)) {
            for (const m of materiales) m.uniforms.uAparicion.value = 0
            aparecen.push({ materiales, inicio: cuando.de(pieza.o) })
            if (pieza.bandera) {
              malla.visible = false
              banderasNuevas.push({ malla, inicio: cuando.de(pieza.o) + 1.1 })
            }
          }
        }
      } else {
        // Sin diorama todavía: estática, sin señal.
        const posiciones = new Float32Array(500 * 3)
        const estatica = new THREE.Points(
          new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(posiciones, 3)),
          new THREE.PointsMaterial({ color: V.ruido, size: 0.03, map: brillo, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }),
        )
        sacudir(estatica)
        diorama.add(estatica)
        estaticas.push(estatica)
      }

      // Un logro completo: dos anillos que giran y un escudo de malla.
      let sello: { grupo: THREE.Group; anillos: THREE.Mesh[]; escudo: THREE.LineSegments; inicio: number | null } | null = null
      if (logro.completo) {
        const grupoSello = new THREE.Group()
        const anillos = [[0.92, 0.35], [0.8, 1.35]].map(([radio, y]) => {
          const anillo = new THREE.Mesh(new THREE.TorusGeometry(radio, 0.008, 6, 96), aditivo(V.cumplido, 0.9))
          anillo.position.y = y
          return anillo
        })
        const escudo = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1, 1)),
          new THREE.LineBasicMaterial({ color: V.cumplido, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }),
        )
        escudo.position.y = 0.85
        escudo.scale.y = 0.9
        grupoSello.add(...anillos, escudo)
        grupo.add(grupoSello)
        sello = { grupo: grupoSello, anillos, escudo, inicio: novedad?.sellado ? cuando.fin + 0.3 : null }
        if (sello.inicio !== null) grupoSello.scale.setScalar(0.001)
      }

      return {
        diorama,
        globo,
        altura: 0.14,
        novedad: aparecen.length > 0 || sello?.inicio != null,
        actualizar(t, { activo, otroEnfocado }) {
          ;(aro.material as THREE.MeshBasicMaterial).opacity = (activo ? 1 : 0.65) + (reducirMovimiento ? 0 : Math.sin(t * 3 + indice) * 0.15)
          const u = (haz.material as THREE.ShaderMaterial).uniforms.uFuerza
          u.value += (fuerza * (activo ? 1.8 : otroEnfocado ? 0.5 : 1) - u.value) * 0.08
          const titileo = reducirMovimiento ? 0 : 0.25 * Math.max(0, Math.sin(t * 2.2 + indice * 0.7))
          for (const linea of punteados) linea.opacity = 0.35 + titileo
          for (const a of aparecen) {
            const avance = reducirMovimiento ? (t >= a.inicio ? 1 : 0) : Math.min(Math.max((t - a.inicio) / 1.1, 0), 1)
            for (const m of a.materiales) m.uniforms.uAparicion.value = avance
          }
          for (const b of banderasNuevas) b.malla.visible = t >= b.inicio
          if (sello) {
            const s = sello.inicio === null ? 1 : reducirMovimiento ? Number(t >= sello.inicio) : suavizar((t - sello.inicio) / 0.8)
            sello.grupo.scale.setScalar(Math.max(0.001, s))
            if (!reducirMovimiento) {
              sello.anillos[0].rotation.set(Math.PI / 2 + Math.sin(t * 0.7) * 0.15, 0, t * 0.6)
              sello.anillos[1].rotation.set(Math.PI / 2 + Math.cos(t * 0.5) * 0.2, 0, -t * 0.8)
              sello.escudo.rotation.y = t * 0.15
            } else {
              for (const anillo of sello.anillos) anillo.rotation.x = Math.PI / 2
            }
          }
        },
      }
    },

    cuadro(t) {
      if (reducirMovimiento) return
      tiempo.value = t
      banderas.mover(t)
      for (const estatica of estaticas) sacudir(estatica)
      const p = motas.geometry.attributes.position
      for (let k = 0; k < p.count; k++) {
        const [, y0] = posicionDe(k % medidas.nichos, medidas)
        let y = p.getY(k) + 0.004
        if (y > y0 + 1.9) y = y0 + 0.15
        p.setY(k, y)
      }
      p.needsUpdate = true
    },
  }
}

/** La estática: puntos al azar dentro de un cilindro, que cambian en cada cuadro. */
function sacudir(estatica: THREE.Points) {
  const p = estatica.geometry.attributes.position
  for (let k = 0; k < p.count; k++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.55
    p.setXYZ(k, Math.cos(a) * r, Math.random() * 0.95, Math.sin(a) * r)
  }
  p.needsUpdate = true
  ;(estatica.material as THREE.PointsMaterial).opacity = 0.5 + Math.random() * 0.4
}

