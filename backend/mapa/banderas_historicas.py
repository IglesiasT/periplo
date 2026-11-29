"""
Banderas de las entidades históricas: de dónde salen, cómo se guardan y cuál va en cada año.

Dos fuentes, que descargar_banderas junta en BanderaHistorica y en BANDERAS_DIR:
- Wikidata: la propiedad bandera (P41) del ítem de cada entidad (data/entidades_wikidata.json), con
  sus fechas de inicio y fin. Las imágenes vienen de Wikimedia Commons, con su licencia y autor.
- A mano: data/banderas_manuales/, para las que Wikidata no tiene. Un archivo de imagen por bandera
  y banderas.json, que dice de qué entidad es cada una (ver LEEME.md en esa carpeta).
  En un año que cubre una bandera a mano, gana sobre las de Wikidata.

Cada bandera queda en el formato que menos pesa: un SVG chico se guarda tal cual; uno grande
(las que llevan escudo pesan 200 KB) o una imagen de mapa de bits se pasa a WebP de ALTO px de alto.
"""
import hashlib
import io
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, replace
from pathlib import Path

from django.conf import settings
from PIL import Image

from .geodatos import TIEMPO_MAXIMO_RED
from .wikidata import ANIO, QID, URL_SPARQL

MANUALES_DIR = Path(settings.BASE_DIR) / 'data' / 'banderas_manuales'
MANUALES = MANUALES_DIR / 'banderas.json'
URL_COMMONS = 'https://commons.wikimedia.org/w/api.php'
AGENTE = {'User-Agent': 'periplo/0.1'}

# Se muestran a unos 24–32 px de alto: el doble alcanza para pantallas de alta densidad.
ALTO = 64
# Un SVG hasta este tamaño pesa menos que su WebP y se ve nítido a cualquier escala.
SVG_MAXIMO = 8 * 1024
# Commons solo genera miniaturas en algunos anchos fijos; de esta se achica a ALTO.
ANCHO_MINIATURA = 250
CALIDAD_WEBP = 85
# Las que Wikidata marca como inventadas no se muestran: mejor ninguna que una falsa.
INVENTADA = re.compile(r'fictitious|fictional|imaginary', re.IGNORECASE)


@dataclass(frozen=True)
class Bandera:
    """Una bandera de una entidad, antes de guardarla."""
    desde: int | None
    hasta: int | None
    titulo: str = ''        # en Commons, sin "File:"; vacío en las cargadas a mano
    archivo: str = ''       # en BANDERAS_DIR
    origen: str = 'wikidata'
    fuente: str = ''
    licencia: str = ''
    autor: str = ''


# --- Cuál va en cada año ---

def cubre(desde: int | None, hasta: int | None, anio: int) -> bool:
    return (desde is None or desde <= anio) and (hasta is None or anio <= hasta)


def vigente(banderas, anio: int):
    """La bandera que se usaba en ese año, o None. Una cargada a mano gana sobre las de Wikidata; entre
    varias que lo cubren, la que empezó más tarde (es la más específica: España 1785–1931 dentro de otra
    más larga). Acepta Bandera o BanderaHistorica."""
    candidatas = [b for b in banderas if cubre(b.desde, b.hasta, anio)]
    if not candidatas:
        return None
    return max(candidatas, key=lambda b: (b.origen == 'manual', b.desde if b.desde is not None else -10**6))


def tramos(valor) -> list[tuple[str, int | None, int | None]]:
    """Valor del JSON de correspondencias -> [(qid, desde, hasta)]. Los dudosos y los null, ninguno."""
    if isinstance(valor, str) and QID.match(valor):
        return [(valor, None, None)]
    if isinstance(valor, list):
        return [(t['qid'], t.get('desde'), t.get('hasta')) for t in valor if QID.match(t.get('qid', ''))]
    return []


def recortar(bandera: Bandera, desde: int | None, hasta: int | None) -> Bandera | None:
    """La bandera limitada a un tramo (el Electorado de Baviera hasta 1805); None si no se superponen."""
    nuevo_desde = desde if bandera.desde is None else bandera.desde if desde is None else max(bandera.desde, desde)
    nuevo_hasta = hasta if bandera.hasta is None else bandera.hasta if hasta is None else min(bandera.hasta, hasta)
    if nuevo_desde is not None and nuevo_hasta is not None and nuevo_desde > nuevo_hasta:
        return None
    return replace(bandera, desde=nuevo_desde, hasta=nuevo_hasta)


def de_la_entidad(valor, por_qid: dict[str, list[Bandera]]) -> list[Bandera]:
    """Las banderas de Wikidata de una entidad, recortadas a sus tramos."""
    resultado = []
    for qid, desde, hasta in tramos(valor):
        for bandera in por_qid.get(qid, []):
            if (recortada := recortar(bandera, desde, hasta)) is not None:
                resultado.append(recortada)
    return resultado


# --- Wikidata ---

def consulta_banderas(qids: list[str]) -> str:
    valores = ' '.join(f'wd:{q}' for q in qids)
    return f"""SELECT ?item ?imagen ?desde ?hasta WHERE {{
  VALUES ?item {{ {valores} }}
  ?item p:P41 ?declaracion .
  ?declaracion ps:P41 ?imagen ; wikibase:rank ?rango .
  FILTER(?rango != wikibase:DeprecatedRank)
  OPTIONAL {{ ?declaracion pq:P580 ?desde }}
  OPTIONAL {{ ?declaracion pq:P582 ?hasta }}
}}"""


def anio(fecha: str) -> int | None:
    m = ANIO.match(fecha or '')
    return int(m[1]) if m else None


def titulo_de(url_imagen: str) -> str:
    """'http://commons.wikimedia.org/wiki/Special:FilePath/Flag%20of%20Spain.svg' -> 'Flag of Spain.svg'."""
    return urllib.parse.unquote(url_imagen.rsplit('/', 1)[-1])


def agrupar_banderas(filas: list[dict]) -> dict[str, list[Bandera]]:
    """Filas de SPARQL -> banderas por QID. Si un ítem tiene banderas con fecha, las que no tienen
    quedan afuera: suelen ser la actual repetida o una suelta (la de 1873 de España, sin fechas, se
    pintaría en 1530). Las inventadas, siempre afuera."""
    por_qid: dict[str, set[Bandera]] = {}
    for fila in filas:
        def valor(k, fila=fila):
            return fila.get(k, {}).get('value', '')
        qid = valor('item').rsplit('/', 1)[-1]
        titulo = titulo_de(valor('imagen'))
        if not QID.match(qid) or INVENTADA.search(titulo):
            continue
        por_qid.setdefault(qid, set()).add(Bandera(anio(valor('desde')), anio(valor('hasta')), titulo))

    resultado = {}
    for qid, banderas in por_qid.items():
        con_fecha = [b for b in banderas if b.desde is not None or b.hasta is not None]
        resultado[qid] = sorted(con_fecha or banderas, key=lambda b: (b.desde or -10**6, b.titulo))
    return resultado


def pedir(req: urllib.request.Request, intentos: int = 5) -> bytes:
    """Hace el pedido; si el servicio pide esperar (429), espera lo que dice Retry-After."""
    for intento in range(intentos):
        try:
            with urllib.request.urlopen(req, timeout=TIEMPO_MAXIMO_RED * 2) as resp:
                return resp.read()
        except urllib.error.HTTPError as error:
            if error.code != 429 or intento == intentos - 1:
                raise
            time.sleep(int(error.headers.get('Retry-After') or 60) + 1)
    raise AssertionError('inalcanzable')


def buscar_banderas(qids: list[str]) -> dict[str, list[Bandera]]:
    datos = urllib.parse.urlencode({'query': consulta_banderas(qids), 'format': 'json'}).encode()
    req = urllib.request.Request(URL_SPARQL, data=datos,
                                 headers={**AGENTE, 'Accept': 'application/sparql-results+json'})
    return agrupar_banderas(json.loads(pedir(req))['results']['bindings'])


# --- Commons ---

@dataclass(frozen=True)
class Imagen:
    url: str            # el original
    miniatura: str      # de ANCHO_MINIATURA px de ancho
    bytes: int
    licencia: str
    autor: str
    pagina: str         # la página del archivo en Commons


def sin_html(texto: str) -> str:
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', texto or '')).strip()


# Lo que Commons agrega al autor y no es el autor: plantillas sobre cómo se dibujó el archivo.
SOBRANTES_AUTOR = [
    (re.compile(r'No machine-readable author provided\. (.+?) assumed \(based on copyright claims\)\.?'), r'\1'),
    (re.compile(r'(The SVG code is valid\.\s*)?This (W3C-\w+ )?vector image was created with [^.]*\.'), ''),
]


def limpiar_autor(texto: str) -> str:
    texto = sin_html(texto)
    for patron, reemplazo in SOBRANTES_AUTOR:
        texto = patron.sub(reemplazo, texto)
    return texto.strip()


def leer_imagenes(respuesta: dict) -> dict[str, Imagen]:
    """Respuesta de la API de Commons -> datos de cada imagen, por título sin 'File:'. Commons normaliza
    los títulos (guiones bajos, mayúscula inicial): se devuelven con el título que se pidió."""
    consulta = respuesta.get('query', {})
    pedido = {n['to']: n['from'] for n in consulta.get('normalized', [])}
    resultado = {}
    for pagina in consulta.get('pages', {}).values():
        info = (pagina.get('imageinfo') or [None])[0]
        if info is None:
            continue
        titulo = pedido.get(pagina['title'], pagina['title']).removeprefix('File:')
        meta = info.get('extmetadata', {})
        resultado[titulo] = Imagen(
            url=info['url'], miniatura=info.get('thumburl', info['url']), bytes=info.get('size', 0),
            licencia=sin_html(meta.get('LicenseShortName', {}).get('value', '')),
            autor=limpiar_autor(meta.get('Artist', {}).get('value', ''))[:300],
            pagina=info.get('descriptionurl', ''))
    return resultado


def buscar_imagenes(titulos: list[str]) -> dict[str, Imagen]:
    """Datos de hasta 50 imágenes de Commons en un pedido."""
    parametros = urllib.parse.urlencode({
        'action': 'query', 'format': 'json', 'prop': 'imageinfo',
        'iiprop': 'url|size|extmetadata', 'iiurlwidth': ANCHO_MINIATURA,
        'iiextmetadatafilter': 'LicenseShortName|Artist',
        'titles': '|'.join(f'File:{t}' for t in titulos)})
    req = urllib.request.Request(f'{URL_COMMONS}?{parametros}', headers=AGENTE)
    return leer_imagenes(json.loads(pedir(req)))


# --- Archivos ---

def nombre_archivo(clave: str, extension: str) -> str:
    """Nombre estable y sin caracteres raros: hay entidades con '/' o '?' en el nombre."""
    return hashlib.sha1(clave.encode()).hexdigest()[:16] + extension


def a_webp(contenido: bytes, alto: int = ALTO) -> bytes:
    """Una imagen de mapa de bits -> WebP de `alto` px de alto, con su proporción."""
    with Image.open(io.BytesIO(contenido)) as imagen:
        imagen = imagen.convert('RGBA')
        ancho = max(1, round(imagen.width * alto / imagen.height))
        salida = io.BytesIO()
        imagen.resize((ancho, alto), Image.LANCZOS).save(salida, 'WEBP', quality=CALIDAD_WEBP, method=6)
        return salida.getvalue()


def guardar_de_commons(titulo: str, imagen: Imagen, carpeta: Path) -> str:
    """Baja la imagen en el formato que menos pesa y devuelve su nombre. Si ya está, no la baja."""
    es_svg_chico = titulo.lower().endswith('.svg') and imagen.bytes <= SVG_MAXIMO
    nombre = nombre_archivo(titulo, '.svg' if es_svg_chico else '.webp')
    destino = carpeta / nombre
    if not destino.exists():
        contenido = pedir(urllib.request.Request(imagen.url if es_svg_chico else imagen.miniatura, headers=AGENTE))
        destino.write_bytes(contenido if es_svg_chico else a_webp(contenido))
    return nombre


def guardar_manual(origen: Path, carpeta: Path) -> str:
    """Una bandera cargada a mano: un SVG se copia; otra imagen se pasa a WebP."""
    contenido = origen.read_bytes()
    es_svg = origen.suffix.lower() == '.svg'
    nombre = nombre_archivo('manual/' + hashlib.sha1(contenido).hexdigest(), '.svg' if es_svg else '.webp')
    destino = carpeta / nombre
    if not destino.exists():
        destino.write_bytes(contenido if es_svg else a_webp(contenido))
    return nombre


def leer_manuales(ruta: Path = MANUALES) -> dict[str, list[dict]]:
    """{entidad: [{archivo, desde?, hasta?, fuente?, licencia?, autor?}]}; vacío si no hay ninguna."""
    if not ruta.exists():
        return {}
    datos = json.loads(ruta.read_text(encoding='utf-8'))
    return {k: v for k, v in datos.items() if not k.startswith('_')}
