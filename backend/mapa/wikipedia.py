"""
Artículos de Wikipedia bajados a data/raw/wikipedia/, para que los agentes de la skill investigar-personajes los lean
sin usar internet. La app no usa nada de esto: lo piden los comandos leer_articulo y revisar_propuesta.

Cada artículo son dos archivos en la carpeta de su idioma: el .txt, para leer, y el .json con su título final (después
de las redirecciones), su número de revisión y sus coordenadas. De uno que no sirve (no existe, o es una
desambiguación) queda solo el .json, con el problema: así tampoco se vuelve a pedir.
"""
import http.client
import json
import re
import textwrap
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path

from .banderas_historicas import pedir
from .colecciones import es_de_wikipedia
from .geodatos import RAW_DIR

CARPETA = RAW_DIR / 'wikipedia'

# Con 0,6 segundos entre pedidos, Wikipedia corta a los 10 (429). Con 4 aparece alguno aislado.
PAUSA = 4
# Los párrafos larguísimos se cortan en renglones: quien los lee con una herramienta puede ver solo el principio.
ANCHO_RENGLON = 1000

DOMINIO = re.compile(r'^([a-z][a-z-]*)\.wikipedia\.org$')
# Lo que Windows no acepta en el nombre de un archivo, y el % para no confundirlo con lo ya escapado.
PROHIBIDOS = re.compile(r'[<>:"/\\|?*%\x00-\x1f]')

_ultimo_pedido: float | None = None


class ErrorWikipedia(Exception):
    """No se pudo pedir el artículo: sin internet, el servicio cortó o contestó cualquier cosa."""


class ArticuloInservible(ErrorWikipedia):
    """El artículo no existe o es una desambiguación: volver a pedirlo no cambia nada."""


@dataclass(frozen=True)
class Articulo:
    titulo: str
    revision: int
    texto: str
    lat: float | None
    lon: float | None
    ruta: Path


def idioma_y_titulo(url: str) -> tuple[str, str]:
    """'https://es.wikipedia.org/wiki/George_Green_(matem%C3%A1tico)' -> ('es', 'George Green (matemático)')."""
    dominio = DOMINIO.match(urllib.parse.urlsplit(url).hostname or '') if es_de_wikipedia(url) else None
    if dominio is None:
        raise ArticuloInservible(f'{url}: no es un enlace a un artículo de Wikipedia (https://es.wikipedia.org/wiki/…)')
    titulo = urllib.parse.unquote(urllib.parse.urlsplit(url).path.removeprefix('/wiki/'))
    return dominio[1], unicodedata.normalize('NFC', titulo).replace('_', ' ').strip()


def _ruta(url: str) -> Path:
    """Dónde va el .txt del artículo. El .json va al lado."""
    idioma, titulo = idioma_y_titulo(url)
    nombre = PROHIBIDOS.sub(lambda m: f'%{ord(m[0]):02X}', titulo.replace(' ', '_'))
    return CARPETA / idioma / f'{nombre}.txt'


def guardado(url: str) -> Articulo | None:
    """El artículo ya bajado, o None si nunca se pidió. Si se pidió y no sirve, lanza ArticuloInservible."""
    ruta = _ruta(url)
    try:
        datos = json.loads(ruta.with_name(f'{ruta.stem}.json').read_text(encoding='utf-8'))
        if 'problema' in datos:
            raise ArticuloInservible(f'{url}: {datos["problema"]}')
        return Articulo(texto=ruta.read_text(encoding='utf-8'), ruta=ruta, **datos)
    except FileNotFoundError:
        return None


def _guardar(ruta: Path, datos: dict, texto: str | None) -> None:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    if texto is not None:
        ruta.write_text(texto, encoding='utf-8')
    # El .json va último: si se corta antes, el artículo cuenta como no bajado.
    ruta.with_name(f'{ruta.stem}.json').write_text(
        json.dumps(datos, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def _pedir(idioma: str, titulo: str) -> dict:
    """La página que contesta la API, esperando la pausa desde el pedido anterior."""
    global _ultimo_pedido
    if _ultimo_pedido is not None:
        time.sleep(max(0.0, PAUSA - (time.monotonic() - _ultimo_pedido)))
    parametros = urllib.parse.urlencode({
        'action': 'query', 'format': 'json', 'formatversion': 2, 'titles': titulo, 'redirects': 1,
        'prop': 'extracts|pageprops|revisions|coordinates', 'explaintext': 1, 'ppprop': 'disambiguation',
        'rvprop': 'ids',
    })
    req = urllib.request.Request(f'https://{idioma}.wikipedia.org/w/api.php?{parametros}',
                                 headers={'User-Agent': 'periplo/0.1'})
    try:
        return json.loads(pedir(req))['query']['pages'][0]
    except urllib.error.HTTPError as e:
        if e.code == 429:
            raise ErrorWikipedia(f'{titulo}: Wikipedia está cortando los pedidos (429). Probá en un rato.') from e
        raise ErrorWikipedia(f'{titulo}: Wikipedia respondió {e.code}.') from e
    except (OSError, http.client.HTTPException) as e:
        raise ErrorWikipedia(f'{titulo}: no se pudo hablar con Wikipedia ({e}). ¿Hay internet?') from e
    except (ValueError, KeyError, IndexError, TypeError) as e:
        raise ErrorWikipedia(f'{titulo}: Wikipedia contestó algo que no se entiende.') from e
    finally:
        _ultimo_pedido = time.monotonic()


def _en_renglones(texto: str) -> str:
    return '\n'.join(
        textwrap.fill(linea, ANCHO_RENGLON, break_long_words=False, break_on_hyphens=False)
        if len(linea) > ANCHO_RENGLON else linea
        for linea in texto.splitlines())


def leer(url: str, forzar: bool = False) -> Articulo:
    """El artículo de esa URL. Si ya se bajó no se vuelve a pedir, salvo con `forzar`."""
    if not forzar and (articulo := guardado(url)):
        return articulo
    ruta = _ruta(url)
    pagina = _pedir(*idioma_y_titulo(url))
    problema = None
    if pagina.get('missing') or pagina.get('invalid'):
        problema = 'el artículo no existe'
    elif 'disambiguation' in pagina.get('pageprops', {}):
        problema = 'es una desambiguación, no un artículo: buscá el título completo'
    if problema:
        _guardar(ruta, {'problema': problema}, None)
        raise ArticuloInservible(f'{url}: {problema}')
    if not pagina.get('extract') or not pagina.get('revisions'):
        raise ErrorWikipedia(f'{url}: Wikipedia no mandó el texto del artículo.')
    punto = (pagina.get('coordinates') or [{}])[0]
    _guardar(ruta, {
        'titulo': pagina['title'], 'revision': pagina['revisions'][0]['revid'],
        'lat': punto.get('lat'), 'lon': punto.get('lon'),
    }, _en_renglones(pagina['extract']))
    return guardado(url)
