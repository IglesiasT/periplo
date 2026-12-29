/* "Cristal": un mapa claro de app actual, con el panel esmerilado flotando encima. */
import '@fontsource/figtree/400.css'
import '@fontsource/figtree/400-italic.css'
import '@fontsource/figtree/500.css'
import '@fontsource/figtree/600.css'
import '@fontsource/figtree/700.css'
import fuenteRotulos from '@fontsource/figtree/files/figtree-latin-600-normal.woff2?url'
import fuenteAgua from '@fontsource/figtree/files/figtree-latin-400-italic.woff2?url'
import type { Tema } from './tipos'

const papel = '#f6f7f9'
const tinta = '#14171c'
const cobalto = '#2457f5'
const magenta = '#d6336c'
const mar = '#d6e3ee'
const tierra = '#f8f7f4'
const borde = '#d4d8df'
const sombra = '0 10px 36px rgba(30, 45, 80, 0.16)'
const figtree = "'Figtree', system-ui, sans-serif"

export const cristal: Tema = {
  id: 'cristal',
  nombre: 'Cristal',
  esquema: 'light',
  ui: {
    papel,
    panel: 'rgba(250, 251, 253, 0.8)',
    papelHondo: '#e9ecf1',
    papelClaro: '#ffffff',
    borde,
    linea: '#e3e6eb',
    marco: borde,
    tinta,
    tenue: '#596170',
    sepia: '#6b7280',
    carmin: cobalto,
    carminOscuro: '#1c45c9',
    indigo: magenta,
    activo: cobalto,
    activoTexto: '#ffffff',
    cifra: cobalto,
    aguada: mar,
    tierra,
    ok: '#1f7a56',
    campo: 'rgba(255, 255, 255, 0.6)',
    sombra,
    // Tres alturas: los chips apenas despegados, las tarjetas más, y el panel arriba de todo.
    sombraTarjeta: '0 2px 8px rgba(30, 45, 80, 0.1)',
    sombraPanel: '0 24px 64px rgba(30, 45, 80, 0.22), 0 2px 6px rgba(30, 45, 80, 0.08)',
    velo: 'rgba(250, 251, 253, 0.75)',
  },
  fuentes: {
    texto: figtree,
    titulo: figtree,
    cursiva: figtree,
    etiqueta: figtree,
    cifra: figtree,
    mapa: { versalitas: fuenteRotulos, cursiva: fuenteAgua },
  },
  forma: {
    tamBase: '14.5px',
    tamLogo: '24px',
    pesoCifra: '700',
    radio: '20px',
    radioControl: '11px',
    radioMarca: '50%',
    pesoTitulo: '700',
    casoTitulo: 'none',
    espaciadoTitulo: '0',
    espaciadoEtiqueta: '0',
    casoEtiqueta: 'none',
    escalaEtiqueta: '0.9',
    estiloCursiva: 'normal',
    desenfoque: 'blur(24px) saturate(1.5)',
    filtroIconos: 'none',
    filtroBandera: 'none',
  },
  textura: { tipo: 'ninguna', color: tinta, opacidadMapa: 0, opacidadPanel: 0, mezcla: 'normal', filete: null },
  rasgos: { pestanias: 'pastilla', sello: 'disco', rosa: false, lamina: 'cartela' },
  voz: {
    lema: 'Tu mapa del mundo',
    cargando: 'Cargando el mapa…',
    completos: 'completados',
    completo: 'Completado',
    tituloLamina: 'Mi mapa del mundo',
  },
  mapa: {
    mar,
    noVisitado: tierra,
    fronteraPais: '#aeb5bd',
    fronteraProvincia: '#e4e3dd',
    reticula: null,
    resaltado: tinta,
    halo: '#ffffff',
    foto: tinta,
    personaje: '#0f7a4d',
    rotuloPais: '#535b66',
    rotuloProvincia: '#2c3138',
    rotuloAgua: '#5e7f9b',
    haloRotulo: 'rgba(248, 247, 244, 0.85)',
    rotulos: { mayusculas: false, mayusculasAgua: false, espaciado: 0.3, escala: 1 },
  },
  globo: { mar, tierra: '#ffffff' },
  estados: {
    visitada: cobalto,
    // Hogar: verde agua.
    hogar: '#0f8f7e',
    deseo: magenta,
  },
  // Más suaves que el cobalto de lo visitado, y lejos del magenta del deseo.
  aguadas: [
    ['#bc644a', '#eac9bf'], // coral
    ['#d78355', '#fee1d2'], // naranja
    ['#b6a23f', '#ebe1b2'], // amarillo
    ['#8d8e42', '#eef0cd'], // oliva
    ['#5ab78c', '#d0efde'], // verde
    ['#3c9b85', '#c1e1d8'], // turquesa
    ['#549ec1', '#bad4e2'], // cielo
    ['#977dcd', '#d9d0ef'], // violeta
    ['#c19bd0', '#f5e4fc'], // lila
    ['#738195', '#dae1ec'], // pizarra
  ],
  // Una galería clara con maquetas: lo cumplido en vidrio cobalto, lo que falta esmerilado con el canto magenta.
  vitrina: {
    estilo: 'maqueta',
    fondo: '#e9edf2',
    texto: tinta,
    textoTenue: '#555d6b',
    pared: '#e4e8ee',
    estante: '#ffffff',
    piso: '#e3e7ed',
    maqueta: '#f7f6f3',
    agua: '#bad4e2',
    cumplido: cobalto,
    esmerilado: '#ffffff',
    canto: magenta,
    cromo: '#dfe3ea',
    urna: '#ffffff',
    luz: { cielo: '#ffffff', suelo: '#d9dee6', sol: '#ffffff' },
    tarjeta: { papel: '#ffffff', tinta, tenue: '#596170', barra: cobalto, riel: '#e3e6eb' },
    fuentes: { tarjeta: figtree },
    voz: { sellado: 'Completado' },
  },
}
