import type { EstadoRegion } from '../types'

/**
 * Un tema visual completo: todo color y toda fuente de la app sale de acá, y también la forma de la interfaz.
 * El panel los lee como variables CSS (ver `variablesCss`); el mapa, que MapLibre pinta en un canvas
 * y no entiende de variables CSS, los recibe en `crearEstilo`.
 */
/** Cómo es la superficie de un tema (ver `Tema.textura`). */
export interface Textura {
  /** `grano`: papel; `vineta`: bordes oscurecidos; `reticula`: una grilla fina; `trama`: puntos; `ninguna`. */
  tipo: 'grano' | 'vineta' | 'reticula' | 'trama' | 'ninguna'
  /** El color de la textura, `#rrggbb`, sacado del tema. */
  color: string
  /** Cuánto se ve sobre el mapa y sobre el panel, de 0 a 1. 0 en el panel: el panel queda liso. */
  opacidadMapa: number
  opacidadPanel: number
  /** Cómo se mezcla con el mapa: `multiply` tiñe como tinta sobre papel. */
  mezcla: 'multiply' | 'screen' | 'normal'
  /** Color de un filete doble alrededor del mapa, como el marco de una lámina; null, sin filete. */
  filete: string | null
}

export interface Tema {
  id: string
  nombre: string
  /** `color-scheme` del documento: los controles nativos (barras de scroll, selects) claros u oscuros. */
  esquema: 'light' | 'dark'
  /** Colores del panel y los controles. Cada uno es una variable CSS: `papelHondo` → `--papel-hondo`. */
  ui: {
    papel: string
    /** Fondo del panel y las tarjetas sobre el mapa: el papel, o el papel translúcido si hay desenfoque. */
    panel: string
    papelHondo: string
    /** El marco de las fotos, un poco más claro que el papel. */
    papelClaro: string
    borde: string
    linea: string
    /** Los bordes marcados: botones, tarjetas, subrayado de los campos. */
    marco: string
    tinta: string
    tenue: string
    sepia: string
    /** El acento: lo visitado, el avance de los logros, el slider. */
    carmin: string
    /** El acento cuando es texto: tiene que leerse sobre el papel. */
    carminOscuro: string
    indigo: string
    /** Fondo de un botón activo y texto sobre él. */
    activo: string
    activoTexto: string
    /** Las cifras grandes del panel. */
    cifra: string
    aguada: string
    tierra: string
    ok: string
    /** Fondo de los campos de texto. */
    campo: string
    /** Sombra de los popups (un `box-shadow` entero). */
    sombra: string
    /** Sombra de los chips y de lo que flota bajo (un `box-shadow` entero, o `none`). Las tarjetas que se despliegan
     *  usan `sombra` y el panel `sombraPanel`: tres alturas, de la más baja a la más alta. */
    sombraTarjeta: string
    /** Sombra del panel, la pieza más alta sobre el mapa. */
    sombraPanel: string
    /** Papel semitransparente detrás de la escala y los créditos del mapa. */
    velo: string
  }
  fuentes: {
    /** Familias CSS: `--texto`, `--titulo`, `--cursiva`, `--etiqueta` y `--cifra`. */
    texto: string
    titulo: string
    cursiva: string
    /** Botones, pestañas, encabezados de sección y rótulos de los campos. */
    etiqueta: string
    /** Las cifras grandes del panel. */
    cifra: string
    /** Archivos que MapLibre rasteriza para los rótulos del mapa (sin servidor de glyphs). */
    mapa: { versalitas: string; cursiva: string }
  }
  /** Valores CSS de la forma de la interfaz. Como `ui`, cada uno es una variable: `radioControl` → `--radio-control`. */
  forma: {
    /** Tamaño del `rem`: los tamaños de letra de index.css son relativos a él. */
    tamBase: string
    /** "Periplo", arriba del panel. */
    tamLogo: string
    /** El peso de las cifras: la grande de Números y la de la cartela. */
    pesoCifra: string
    radio: string
    radioControl: string
    radioMarca: string
    pesoTitulo: string
    casoTitulo: string
    /** Multiplica el espaciado de letras de los títulos y las etiquetas. */
    espaciadoTitulo: string
    espaciadoEtiqueta: string
    casoEtiqueta: string
    /** Multiplica el tamaño de las etiquetas: una versalita y una mayúscula monoespaciada no ocupan lo mismo. */
    escalaEtiqueta: string
    /** `italic` o `normal`: las aclaraciones del panel. */
    estiloCursiva: string
    /** `backdrop-filter` del panel y las tarjetas. */
    desenfoque: string
    /** `filter` de los íconos de MapLibre, que son oscuros: `invert(1)` en un tema oscuro. */
    filtroIconos: string
    /** `filter` de las banderas, que traen sus propios colores: envejecidas en un atlas, en gris en una consola. */
    filtroBandera: string
  }
  /** La superficie del tema, además de sus colores: lo que tiene encima el mapa (y, si se quiere, el panel). La arma
   *  `texturaCss` (tema/textura.ts) con estos valores; es una imagen quieta, así que no le cuesta nada al mapa. */
  textura: Textura
  /** Lo que no es un valor CSS: cambia el layout o qué se dibuja. */
  rasgos: {
    pestanias: 'filete' | 'pastilla' | 'caja'
    /** Cómo se ve un logro completo: lacre con rosa de los vientos, o disco con tilde. */
    sello: 'lacre' | 'disco'
    /** Rosa de los vientos sobre el mapa. */
    rosa: boolean
    /** Cómo se enmarca la imagen que se exporta: cartela de atlas (marco doble) o recuadro de pantalla (esquinas). */
    lamina: 'cartela' | 'hud'
  }
  /** Los textos que dependen de la personalidad del tema. */
  voz: {
    lema: string
    cargando: string
    /** "1 de 13 conseguidos". */
    completos: string
    /** Un logro completo. */
    completo: string
    /** Título de la imagen exportada cuando no hay nada elegido. */
    tituloLamina: string
  }
  mapa: {
    mar: string
    /** Tierra sin visitar ni desear. */
    noVisitado: string
    fronteraPais: string
    fronteraProvincia: string
    /** Meridianos y paralelos sobre el mar; null, sin retícula. */
    reticula: string | null
    /** Trazo del resaltado de lo elegido. */
    resaltado: string
    /** Claro alrededor de lo que va encima de todo: debajo del resaltado y en el borde de las fotos. */
    halo: string
    foto: string
    /** Los rombos de los personajes: lleno con el borde en `halo`, o al revés. */
    personaje: string
    rotuloPais: string
    rotuloProvincia: string
    rotuloAgua: string
    /** Contorno de las letras de los rótulos, para que se lean sobre cualquier relleno. */
    haloRotulo: string
    rotulos: {
      /** Países, provincias y entidades en mayúsculas. */
      mayusculas: boolean
      /** Océanos y mares en mayúsculas. */
      mayusculasAgua: boolean
      /** Multiplican el espaciado entre letras y el tamaño. */
      espaciado: number
      escala: number
    }
  }
  /** El globo terráqueo que aparece cuando algo falla (src/globo/). La cara va en tinta, encima de los dos. */
  globo: { mar: string; tierra: string }
  /** El relleno de lo visitado y del hogar; el deseo es el color de su contorno. */
  estados: Record<EstadoRegion, string>
  /** Paleta de las épocas: [entintada, diluida]. Cada entidad toma una según su nombre (ver historia.ts). */
  aguadas: [string, string][]
  /** La vitrina de logros en 3D (`src/vitrina/`). Un tema sin vitrina propia usa la del Atlas. */
  vitrina: Vitrina
}

/**
 * Los colores y las letras de la vitrina de logros. Three.js pinta en un canvas, como MapLibre:
 * no lee variables CSS, así que todo lo que dibuja sale de acá. Hay cuatro estilos: el gabinete, los hologramas, la
 * maqueta y el plano.
 */
export type Vitrina = VitrinaGabinete | VitrinaHolograma | VitrinaMaqueta | VitrinaPlano

interface VitrinaComun {
  /** Detrás de todo y la niebla del fondo. */
  fondo: string
  /** Los rótulos encima del canvas ("Vitrina", la ayuda): tienen que leerse sobre el fondo. */
  texto: string
  textoTenue: string
  voz: { sellado: string }
}

/** El gabinete de curiosidades: madera, latón y dioramas pintados; lo que falta queda grabado en líneas. */
export interface VitrinaGabinete extends VitrinaComun {
  estilo: 'gabinete'
  /** El fondo de cada nicho, detrás de los dioramas. */
  fondoNicho: string
  madera: string
  maderaOscura: string
  laton: string
  /** Lo que falta de un diorama: el contorno grabado de la pieza y su relleno, casi transparente. */
  grabado: string
  relleno: string
  /** La funda de los pedestales de los logros que todavía no tienen diorama. */
  funda: string
  /** El pedestal de cada diorama. */
  pedestal: string
  polvo: string
  luz: {
    /** La luz principal, que hace las sombras. */
    clave: string
    cielo: string
    /** La lámpara de cada nicho. */
    foco: string
    /** El halo detrás del diorama de un logro conseguido. */
    brillo: string
    /** Lo que refleja el latón. */
    reflejo: string
  }
  /** La placa con el nombre: el degradé del metal (de arriba hacia abajo), su filete y la tinta grabada. */
  placa: { metal: [string, string, string]; filete: string; tinta: string }
  /** Los materiales de los dioramas. */
  diorama: {
    tierra: string
    arena: string
    roca: string
    nieve: string
    hielo: string
    agua: string
    muro: string
    muroSombra: string
    techo: string
    acento: string
    vegetacion: string
    cielo: string
    ocre: string
    salvia: string
    malva: string
    /** El color neutro debajo de una textura (las banderas). */
    blanco: string
  }
  fuentes: { placa: string; placaCursiva: string }
}

/**
 * Una sala de proyección: cada logro es un holograma sobre un emisor. Lo cumplido se proyecta entero y lo que
 * falta es una señal débil, punteada. Los colores de un holograma se suman a lo que hay detrás (mezcla aditiva).
 */
export interface VitrinaHolograma extends VitrinaComun {
  estilo: 'holograma'
  /** Los estantes y los emisores, de metal oscuro. */
  estante: string
  /** La línea de luz en el canto de cada estante. */
  filete: string
  /** La retícula del fondo y del piso. */
  reticula: string
  /** Lo cumplido: el color de lo visitado. */
  cumplido: string
  /** Lo que falta: una señal débil con el color del deseo. */
  senial: string
  /** La escenografía (suelos, agua), tenue para que no se confunda con lo cumplido ni con lo que falta. */
  escena: string
  /** La estática de los logros que todavía no tienen diorama. */
  ruido: string
  /** El centro de los brillos (motas, filo de lo que se materializa). */
  brillo: string
  /** La letra del rótulo flotante y si va en mayúsculas. */
  fuentes: { rotulo: string }
  mayusculas: boolean
}

/**
 * Una galería clara con maquetas de arquitectura: la escenografía en blanco, lo cumplido en vidrio del color de lo
 * visitado y lo que falta en acrílico esmerilado, con el canto del color del deseo. Cada logro va en una urna.
 */
export interface VitrinaMaqueta extends VitrinaComun {
  estilo: 'maqueta'
  /** La pared del fondo, los estantes laqueados y el piso. */
  pared: string
  estante: string
  piso: string
  /** La maqueta: la escenografía, los pedestales y el bloque de los logros sin diorama. */
  maqueta: string
  /** El agua de la escenografía, en acrílico de color. */
  agua: string
  /** Lo cumplido: vidrio con el color de lo visitado. */
  cumplido: string
  /** Lo que falta: acrílico esmerilado, con el canto del color del deseo. */
  esmerilado: string
  canto: string
  /** Lo metálico de los dioramas (la linterna del faro, los mástiles). */
  cromo: string
  /** Los cantos de la urna de acrílico. */
  urna: string
  luz: { cielo: string; suelo: string; sol: string }
  /** La tarjeta con el nombre: su papel, la tinta, el texto tenue, la barra de avance y su riel. */
  tarjeta: { papel: string; tinta: string; tenue: string; barra: string; riel: string }
  fuentes: { tarjeta: string }
}

/**
 * Un plano técnico: sin luces ni sombras, todo en papel con el canto en tinta. Lo cumplido va relleno del color de
 * lo visitado, la escenografía en papel con líneas tenues y lo que falta en línea de trazos, del color del deseo.
 */
export interface VitrinaPlano extends VitrinaComun {
  estilo: 'plano'
  /** El papel de los estantes, los zócalos y la escenografía. */
  papel: string
  /** La pared del fondo, con su trama de puntos. */
  pared: string
  trama: string
  /** Los cantos de todo lo que está hecho. */
  tinta: string
  /** Lo cumplido: relleno del color de lo visitado. */
  cumplido: string
  /** Las líneas de la escenografía, más tenues que la tinta. */
  escena: string
  /** El agua de la escenografía y sus líneas. */
  agua: string
  aguaLinea: string
  /** Lo que falta: línea de trazos del color del deseo. */
  falta: string
  /** La etiqueta: el nombre en una letra y la cifra en otra (la de los títulos del tema). */
  fuentes: { etiqueta: string; cifra: string }
}
