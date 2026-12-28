"""
Colecciones de hechos ubicados en el mapa: quién nació, vivió o escribió en cada lugar. Un archivo por tema en
data/colecciones/ (ver su LEEME.md): son la única fuente, no hay nada en la base ni la app pide nada a internet. Se
escriben a mano o con la skill investigar-personajes, que los controla con propuestas.py antes de sumarlos. Se leen en
cada pedido, así que editar un archivo alcanza con recargar la página.

Un archivo con errores se saltea entero, con el detalle en la consola: el resto sigue andando.
"""
import json
import logging
import math
from pathlib import Path
from urllib.parse import urlsplit

from django.conf import settings

from .arbol import ArbolRegiones
from .estados import ids_regiones_visitadas
from .models import Region

logger = logging.getLogger(__name__)

CARPETA = Path(settings.BASE_DIR) / 'data' / 'colecciones'

TIPOS = {'nacimiento', 'muerte', 'tumba', 'vivio', 'estudio', 'trabajo', 'obra', 'curiosidad'}
OBLIGATORIOS = {'tipo', 'desde', 'lugar', 'lat', 'lon', 'texto', 'fuente'}
# La región la completa revisar_colecciones a partir de las coordenadas.
OPCIONALES = {'persona', 'hasta', 'region'}


def _es_texto(valor) -> bool:
    return isinstance(valor, str) and bool(valor.strip())


def _es_anio(valor) -> bool:
    return isinstance(valor, int) and not isinstance(valor, bool)


def _es_coordenada(valor, limite: int) -> bool:
    return (isinstance(valor, (int, float)) and not isinstance(valor, bool)
            and math.isfinite(valor) and abs(valor) <= limite)


def es_de_wikipedia(url) -> bool:
    if not isinstance(url, str):
        return False
    try:
        partes = urlsplit(url)
        dominio = partes.hostname or ''
    except ValueError:
        return False
    return (partes.scheme == 'https' and dominio.endswith('.wikipedia.org')
            and partes.path.startswith('/wiki/') and len(partes.path) > len('/wiki/'))


def errores_de_hecho(hecho, personas) -> list[str]:
    if not isinstance(hecho, dict):
        return ['tiene que ser un objeto']
    errores = [f'falta "{campo}"' for campo in sorted(OBLIGATORIOS - hecho.keys())]
    errores += [f'"{campo}" no es un campo conocido' for campo in sorted(hecho.keys() - OBLIGATORIOS - OPCIONALES)]
    # Lo que falta ya está dicho: solo se revisa lo que está.
    reglas = {
        'tipo': (lambda v: isinstance(v, str) and v in TIPOS, f'tiene que ser uno de: {", ".join(sorted(TIPOS))}'),
        'persona': (lambda v: isinstance(v, str) and v in personas, 'no está en "personas"'),
        'desde': (_es_anio, 'tiene que ser un año'),
        'hasta': (_es_anio, 'tiene que ser un año'),
        'lugar': (_es_texto, 'tiene que ser un texto'),
        'texto': (_es_texto, 'tiene que ser un texto'),
        'region': (_es_texto, 'tiene que ser un código de región'),
        'lat': (lambda v: _es_coordenada(v, 90), 'tiene que ser un número entre -90 y 90'),
        'lon': (lambda v: _es_coordenada(v, 180), 'tiene que ser un número entre -180 y 180'),
        'fuente': (es_de_wikipedia, 'tiene que ser un enlace a un artículo de Wikipedia (https://…)'),
    }
    errores += [f'"{campo}" {mensaje}' for campo, (vale, mensaje) in reglas.items()
                if campo in hecho and not vale(hecho[campo])]
    if _es_anio(hecho.get('desde')) and _es_anio(hecho.get('hasta')) and hecho['hasta'] < hecho['desde']:
        errores.append('"hasta" es anterior a "desde"')
    return errores


def validar(datos) -> list[str]:
    """Qué está mal en una colección, en palabras. Vacía si está bien. Que falte la región no es un error de quien
    escribe: la completa el comando."""
    if not isinstance(datos, dict):
        return ['tiene que ser un objeto con "nombre", "personas" y "hechos"']
    errores = []
    if not _es_texto(datos.get('nombre')):
        errores.append('falta el "nombre" de la colección')
    personas = datos.get('personas', {})
    if not isinstance(personas, dict):
        errores.append('"personas" tiene que ser un objeto')
        personas = {}
    for clave, persona in personas.items():
        if not isinstance(persona, dict) or not _es_texto(persona.get('nombre')):
            errores.append(f'persona "{clave}": falta su "nombre"')
        elif 'corto' in persona and not _es_texto(persona['corto']):
            errores.append(f'persona "{clave}": "corto" tiene que ser un texto')
    hechos = datos.get('hechos')
    if not isinstance(hechos, list):
        return [*errores, '"hechos" tiene que ser una lista']
    for i, hecho in enumerate(hechos, start=1):
        lugar = hecho.get('lugar') if isinstance(hecho, dict) else None
        errores += [f'hecho {i} ({lugar or "sin lugar"}): {error}' for error in errores_de_hecho(hecho, personas)]
    return errores


def leer(ruta: Path) -> tuple[dict | None, list[str]]:
    """La colección del archivo y sus errores. Con errores puede no haber colección (un JSON mal escrito)."""
    try:
        datos = json.loads(ruta.read_text(encoding='utf-8'))
    except (OSError, ValueError) as e:
        return None, [f'no se puede leer: {e}']
    return datos, validar(datos)


def archivos(carpeta: Path = CARPETA) -> list[Path]:
    return sorted(carpeta.glob('*.json'))


def nombre_corto(persona: dict) -> str:
    """El que va junto a su punto en el mapa: el apellido, salvo que `corto` diga otra cosa ("García Márquez")."""
    return persona.get('corto') or persona['nombre'].split()[-1]


def calcular_colecciones(carpeta: Path = CARPETA) -> list[dict]:
    """
    [{id, nombre, hechos: [{persona, corto, tipo, desde, hasta, lugar, lat, lon, texto, fuente,
                            region, region_nombre, ancestros, visitada}]}]

    `persona` es su nombre y `corto` el del mapa, o None. `region_nombre` es el de su provincia, y `visitada` dice si
    estuve en ella: el mapa no sabe más que eso (Hannover y Gotinga son la misma), y haber ido al país no alcanza.
    Los hechos van del más viejo al más nuevo. Los que no tienen región en la base se ignoran.
    """
    validas = {}
    for ruta in archivos(carpeta):
        datos, errores = leer(ruta)
        if errores:
            logger.error('Se saltea la colección %s: %s', ruta.name, '; '.join(errores))
        else:
            validas[ruta.stem] = datos
    if not validas:
        return []

    arbol = ArbolRegiones()
    ids = {nodo.codigo: nodo.id for nodo in arbol.nodos.values()}

    def provincia(region_id):
        return arbol.subir_hasta(region_id, Region.Nivel.PROVINCIA)

    visitadas = {p.codigo for region_id in ids_regiones_visitadas() if (p := provincia(region_id)) is not None}

    def completar(hecho: dict, personas: dict) -> dict:
        propia, *ancestros = arbol.hacia_arriba(ids[hecho['region']])
        nodo = provincia(propia.id) or propia
        persona = personas[hecho['persona']] if 'persona' in hecho else None
        return {
            **{campo: hecho[campo] for campo in OBLIGATORIOS},
            'persona': persona and persona['nombre'],
            'corto': persona and nombre_corto(persona),
            'hasta': hecho.get('hasta'),
            'region': propia.codigo,
            'region_nombre': nodo.nombre,
            'ancestros': [a.codigo for a in ancestros],
            'visitada': nodo.codigo in visitadas,
        }

    return [
        {
            'id': clave,
            'nombre': datos['nombre'],
            'hechos': sorted(
                (completar(h, datos.get('personas', {})) for h in datos['hechos'] if h.get('region') in ids),
                key=lambda h: h['desde']),
        }
        for clave, datos in validas.items()
    ]
