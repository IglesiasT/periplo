/** Estado de una región en el mapa: visitada, hogar (viví ahí) o en la lista de deseos. */
export type EstadoRegion = 'visitada' | 'hogar' | 'deseo'

/** Respuesta de /api/estados/: código de región → estado. Las regiones sin estado no aparecen. */
export type EstadosRegiones = Record<string, EstadoRegion>

/** Estado de un viaje; refleja el Status de Notion. */
export type EstadoViaje = 'deseo' | 'investigando' | 'en_curso' | 'hecho'

export type NivelRegion = 'pais' | 'provincia' | 'departamento'

export interface Visita {
  id: number
  viaje: number | null
  /** Código de la región: el mismo id que tiene el feature en el GeoJSON. */
  region: string
  region_nombre: string
  region_nivel: NivelRegion
  /** Códigos de las regiones que la contienen, de la más chica a la más grande. */
  region_ancestros: string[]
  /** Falso = todavía no fui: se pinta como deseo. */
  realizada: boolean
  /** La creó el sync de Notion: es de solo lectura. */
  desde_notion: boolean
}

export interface Viaje {
  id: number
  nombre: string
  estado: EstadoViaje
  fecha_inicio: string | null
  fecha_fin: string | null
  notion_id: string | null
  notas: string
  visitas: Visita[]
}

/** Campos de un viaje que se pueden mandar a la API. */
export type DatosViaje = Pick<Viaje, 'nombre' | 'estado' | 'fecha_inicio' | 'fecha_fin' | 'notas'>

export type DatosVisita = Pick<Visita, 'viaje' | 'region'> & Partial<Pick<Visita, 'realizada'>>

/** Respuesta de /api/estadisticas/. */
export interface Estadisticas {
  paises_visitados: number
  paises_total: number
  provincias_argentinas_visitadas: number
  provincias_argentinas_total: number
  /** Sin contar las islas en mar abierto, que Natural Earth agrupa como un continente más. */
  continentes_visitados: number
  continentes_total: number
  /** Entidades distintas pisadas en algún año, con la misma regla que el panel de la época. */
  entidades_historicas_pisadas: number
  continentes: { continente: string; visitados: number; total: number }[]
  /** De los que más provincias tienen recorridas (en proporción) a los que menos. */
  paises: {
    codigo: string
    nombre: string
    provincias_visitadas: number
    provincias_total: number
  }[]
}

/** Un logro de /api/logros/: se completa cumpliendo todos sus objetivos. */
export interface Logro {
  id: string
  nombre: string
  descripcion: string
  cumplidos: number
  total: number
  completo: boolean
  objetivos: {
    nombre: string
    /** Se cumple con una visita realizada a cualquiera de estas regiones (o a algo que esté adentro). */
    regiones: string[]
    /** Las que contienen a esas regiones (sus países): de lejos se resaltan ellas. */
    contenedoras: string[]
    cumplido: boolean
  }[]
}

/** Lo que digo yo de una región, marcado a mano. Le gana a las visitas a esa región sin borrarlas;
 *  `ninguno` es "no fui": anula lo que digan. */
export type EstadoMarca = 'visitada' | 'hogar' | 'deseo' | 'ninguno'

export interface Marca {
  estado: EstadoMarca
  actualizada: string
}

/** Un elemento de /api/marcas/. */
export interface MarcaResumen {
  codigo: string
  nombre: string
  nivel: NivelRegion
  estado: EstadoMarca
}

/** Texto en markdown escrito a mano sobre una región. */
export interface Ficha {
  texto: string
  actualizada: string
}

/** Respuesta de /api/regiones/<codigo>/: todo lo de una región para su ficha. */
export interface RegionDetalle {
  codigo: string
  nombre: string
  nivel: NivelRegion
  /** De la más chica a la más grande: provincia, país. */
  ancestros: { codigo: string; nombre: string }[]
  ficha: Ficha | null
  marca: Marca | null
  /** Visitas a la región o a algo que está adentro (sus departamentos). */
  visitas: {
    id: number
    viaje: number | null
    viaje_nombre: string | null
    viaje_inicio: string | null
    viaje_fin: string | null
    region: string
    region_nombre: string
    realizada: boolean
    desde_notion: boolean
  }[]
  /** Entidad principal en cada tramo de snapshots consecutivos. `nombre` ya viene en castellano si está traducido.
   *  `tono` es la aguada con que se pinta en el último año del tramo; null si no se sabe. */
  historia: { desde: number; hasta: number; entidad: string; nombre: string; tono: number | null }[]
}

/** Un elemento de /api/fichas/. */
export interface FichaResumen {
  codigo: string
  nombre: string
  actualizada: string
}

/** Respuesta de /api/historia/<anio>/: el mapa en un año histórico. */
export interface Epoca {
  /** Los a. C. van en negativo. */
  anio: number
  /** Código de región → entidad que ocupaba la mayor parte. Las regiones sin entidad no aparecen. */
  regiones: Record<string, string>
  /** Nombre en castellano, solo de las entidades traducidas. Las claves de todo lo demás son el nombre original. */
  nombres: Record<string, string>
  /** Entidades cuyo territorio pisé en alguna visita realizada, de la que más regiones tiene a la que menos. */
  pisadas: { entidad: string; regiones: { codigo: string; nombre: string }[] }[]
  /** Dónde va el nombre de cada entidad del año en el mapa, de la más grande a la más chica. */
  rotulos: { entidad: string; lon: number; lat: number; area_km2: number }[]
  /** Qué aguada del tema le toca a cada entidad: distinta de la de sus vecinas (lo calcula el backend). */
  tonos: Record<string, number>
  /** La bandera que usaba cada entidad ese año, si se conoce. La sirve Django (ver descargar_banderas). */
  banderas: Record<string, BanderaHistorica>
}

export interface BanderaHistorica {
  url: string
  /** De dónde salió la imagen (su página en Commons), para el crédito. */
  fuente: string
  licencia: string
  autor: string
}

export interface Foto {
  id: number
  viaje: number | null
  /** URLs relativas (/media/...): las sirve Django a través del proxy de Vite. */
  archivo: string
  miniatura: string | null
  lat: number | null
  lon: number | null
  tomada_en: string | null
  /** Región donde se sacó (si tenía GPS) y si el viaje ya la tiene. */
  region: string | null
  region_nombre: string | null
  region_en_viaje: boolean | null
  descripcion: string
}

/** Lo que se pinta en un momento de la repetición: solo lo nuevo, ya subido hasta el país, y lo pintado hasta ahí. */
export interface MomentoRepeticion {
  regiones: EstadosRegiones
  paises: number
  provincias: number
}

/** Respuesta de /api/repeticion/: cómo se fue pintando el mapa. `inicio` es lo que no tiene fecha (hogares, visitas
 *  sueltas, viajes sin fecha); después, cada viaje con fecha y visitas realizadas, del más viejo al más nuevo. */
export interface Repeticion {
  inicio: MomentoRepeticion
  pasos: (MomentoRepeticion & {
    viaje: number
    nombre: string
    fecha_inicio: string
    fecha_fin: string | null
  })[]
}

export type TipoHecho =
  'nacimiento' | 'muerte' | 'tumba' | 'vivio' | 'estudio' | 'trabajo' | 'obra' | 'curiosidad'

/** Algo que pasó en un lugar, casi siempre a alguien. */
export interface Hecho {
  persona: string | null
  /** Cómo se la nombra en el mapa: casi siempre, su apellido. */
  corto: string | null
  tipo: TipoHecho
  /** Los a. C. van en negativo. */
  desde: number
  hasta: number | null
  lugar: string
  lat: number
  lon: number
  texto: string
  /** Su artículo de Wikipedia. */
  fuente: string
  region: string
  /** El nombre de su provincia. */
  region_nombre: string
  /** Códigos de las regiones que la contienen, de la más chica a la más grande. */
  ancestros: string[]
  /** Si estuve en su provincia: el mapa no sabe si fue en la misma ciudad. */
  visitada: boolean
}

/** Un elemento de /api/colecciones/: los hechos de un tema, del más viejo al más nuevo. */
export interface Coleccion {
  id: string
  nombre: string
  hechos: Hecho[]
}
