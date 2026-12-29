import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Escena } from '../globo/Globo'
import { TEMA_POR_DEFECTO, TEMAS, variablesCss, type Tema } from '../tema'
import Pantalla from './Pantalla'
import css from './pantalla.css?raw'

/**
 * Las pantallas de error que tienen que verse aunque la app no esté: las que contesta Django, la de Vite cuando Django
 * está apagado y la que trae index.html por si la app no arranca. Son HTML quieto, armado con los mismos componentes y
 * los mismos temas, que `npm run pantallas` deja escrito (ver scripts/pantallas.mjs). La app no importa este archivo.
 */

interface Suelta {
  escena: Escena
  titulo: string
  texto: ReactNode
  acciones: ReactNode
}

const IR_AL_MAPA = <a href="/">Ir al mapa</a>
const recargar = (texto: string) => <button type="button" data-recargar="">{texto}</button>

/** Por el nombre de su archivo. Las que son un número son el código con el que contesta Django (ver mapa/pantallas.py). */
const PAGINAS: Record<string, Suelta> = {
  400: {
    escena: 'perdido', titulo: 'No se entendió el pedido', acciones: IR_AL_MAPA,
    texto: 'Django no lo aceptó. Si entraste desde otro dispositivo, fijate que la dirección esté en PERIPLO_HOSTS, en backend/.env, y volvé a prender Django.',
  },
  403: {
    escena: 'perdido', titulo: 'Por acá no se pasa', acciones: IR_AL_MAPA,
    texto: 'El admin se usa solo desde la compu. Si ya estás ahí, volvé atrás y probá de nuevo.',
  },
  404: {
    escena: 'perdido', titulo: 'Acá termina el mapa', acciones: IR_AL_MAPA,
    texto: 'Esta dirección no lleva a ningún lado.',
  },
  500: {
    escena: 'enfermo', titulo: 'El servidor se descompuso', acciones: <>{recargar('Reintentar')}{IR_AL_MAPA}</>,
    texto: 'Falló al responder. El detalle está en la consola de Django.',
  },
  'sin-compilar': {
    escena: 'caja', titulo: 'Falta desembalar la app', acciones: recargar('Reintentar'),
    texto: <>Para verla desde acá, corré <code>npm run build</code> en frontend/. En la compu se usa la de Vite, en localhost:5173.</>,
  },
  'sin-servidor': {
    escena: 'dormido', titulo: 'Periplo está durmiendo', acciones: recargar('Reintentar'),
    texto: 'El servidor no responde. Fijate que Django esté prendido.',
  },
}

const familia = (pila: string) => pila.split(',')[0].replaceAll("'", '').trim()

/** Las letras de un tema que usa pantalla.css, con el nombre de su archivo en @fontsource y en public/letras/. */
function letrasDe({ fuentes, forma }: Tema) {
  const letra = (pila: string, peso: string, estilo: string) => {
    const nombre = familia(pila)
    const paquete = nombre.toLowerCase().replaceAll(' ', '-')
    return { nombre, peso, estilo, paquete, archivo: `${paquete}-latin-${peso}-${estilo}.woff2` }
  }
  return [
    letra(fuentes.titulo, forma.pesoTitulo, 'normal'),
    letra(fuentes.texto, '400', 'normal'),
    letra(fuentes.cursiva, '400', forma.estiloCursiva),
  ]
}

/** Las que hay que copiar a public/letras/: { paquete, archivo }, sin repetir. */
export const letras = () =>
  [...new Map(Object.values(TEMAS).flatMap(letrasDe).map((letra) => [letra.archivo, letra])).values()]

// Con nombre propio: la de arranque vive en la misma página que la app, y si se llamaran igual que las de @fontsource la
// app bajaría también estas.
const propia = (nombre: string) => `'Pantalla ${nombre}'`

// Lo que no trae letra propia (no se pudo bajar, falta compilar) cae en la del sistema, que está en la misma pila.
const caras = () => letras().map(({ nombre, peso, estilo, archivo }) =>
  `@font-face{font-family:${propia(nombre)};font-weight:${peso};font-style:${estilo};font-display:swap;src:url(/letras/${archivo}) format('woff2')}`)

/** Las variables de cada tema, solo las que usa la pantalla y puestas en ella: no tocan las que escribe la app. */
function estilos(): string {
  const usadas = new Set([...(css + Object.values(PAGINAS).map((suelta) => renderToStaticMarkup(dibujar(suelta))).join(''))
    .matchAll(/var\((--[a-z-]+)\)/g)].map(([, variable]) => variable))
  const conPropias = (valor: string) => letras().reduce((v, { nombre }) => v.replaceAll(`'${nombre}'`, propia(nombre)), valor)
  const temas = Object.values(TEMAS).map((tema) => {
    const variables = Object.entries(variablesCss(tema)).filter(([variable]) => usadas.has(variable))
    return `[data-pantalla='${tema.id}']{color-scheme:${tema.esquema};${variables.map(([v, valor]) => `${v}:${conPropias(valor)}`).join(';')}}`
  })
  const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim()
  return [...caras(), ...temas, sinComentarios].join('\n')
}

function dibujar({ escena, titulo, texto, acciones }: Suelta, detalle?: ReactNode) {
  return <Pantalla escena={escena} titulo={titulo} acciones={acciones} detalle={detalle}>{texto}</Pantalla>
}

// El tema elegido lo guarda la app en el navegador (tema/ProveedorTema.tsx). Va después de la pantalla, antes de que se pinte.
const elegirTema = `
  var pantalla = document.querySelector('[data-pantalla]')
  try {
    var tema = localStorage.getItem('periplo.tema')
    if (${JSON.stringify(Object.keys(TEMAS))}.indexOf(tema) >= 0) pantalla.dataset.pantalla = tema
  } catch (e) { /* sin almacenamiento queda el tema por defecto */ }
  pantalla.addEventListener('click', function (evento) {
    if (evento.target.closest('[data-recargar]')) location.reload()
  })`

const pagina = (suelta: Suelta) => `<!doctype html>
<!-- Generado por \`npm run pantallas\` desde frontend/src/pantallas/generar.tsx: no editar a mano. -->
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${suelta.titulo} · Periplo</title>
<style>
body{margin:0}
${estilos()}
</style>
</head>
<body>
<div data-pantalla="${TEMA_POR_DEFECTO.id}">${renderToStaticMarkup(dibujar(suelta))}</div>
<script>${elegirTema}
</script>
</body>
</html>
`

/** Cuánto se espera a que la app aparezca antes de dar por hecho que no va a arrancar. */
const ESPERA_ARRANQUE = 20_000

/**
 * El pedazo que Vite suma a index.html, después de #root. Se ve solo si #root está vacío y algo falló: un archivo que no
 * bajó, un error antes de React o uno que se llevó puesta la app entera. Si la app aparece después, se esconde solo.
 * Va fija: según cuánto CSS haya bajado, #root vacío ocupa toda la ventana o el body trae su margen.
 */
function arranque(): string {
  const suelta: Suelta = {
    escena: 'caja', titulo: 'No terminamos de desembalar',
    texto: 'La app no llegó a abrirse. Tus viajes y tus fichas están a salvo.',
    // La dirección pelada: si lo que falla es lo elegido en la URL, recargar volvería a romperse.
    acciones: <>{recargar('Recargar')}{IR_AL_MAPA}</>,
  }
  const detalle = <details><summary>Detalle técnico</summary><p data-detalle="">Tardó demasiado en abrirse.</p></details>
  return `<!-- Generado por \`npm run pantallas\` desde src/pantallas/generar.tsx: no editar a mano. -->
<style>
${estilos()}
#no-arranca{display:none;position:fixed;inset:0;overflow:auto}
[data-no-arranca] #root:empty~#no-arranca{display:block}
</style>
<div id="no-arranca" data-pantalla="${TEMA_POR_DEFECTO.id}">${renderToStaticMarkup(dibujar(suelta, detalle))}</div>
<script>
(function () {${elegirTema}
  function fallo(que) {
    if (document.documentElement.hasAttribute('data-no-arranca')) return
    if (que) pantalla.querySelector('[data-detalle]').textContent = que
    document.documentElement.setAttribute('data-no-arranca', '')
  }
  // Con captura: un archivo que no baja avisa en su etiqueta y no sube hasta window.
  addEventListener('error', function (evento) {
    var etiqueta = evento.target
    if (etiqueta === window) fallo(evento.message)
    else if (etiqueta.tagName === 'SCRIPT') fallo('No se pudo bajar ' + etiqueta.src)
  }, true)
  addEventListener('unhandledrejection', function (evento) { fallo(String(evento.reason && evento.reason.message || evento.reason)) })
  setTimeout(fallo, ${ESPERA_ARRANQUE})
})()
</script>
`
}

/** Todo lo que hay que escribir, por nombre de archivo. */
export const generar = () => ({
  paginas: Object.fromEntries(Object.entries(PAGINAS).map(([nombre, suelta]) => [`${nombre}.html`, pagina(suelta)])),
  arranque: arranque(),
})
