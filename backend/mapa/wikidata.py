"""
A qué ítem de Wikidata corresponde cada entidad de historical-basemaps, para traer sus banderas.

historical-basemaps no trae identificadores: solo el nombre. Se busca en Wikidata un ítem con
bandera (P41) cuyo nombre o alias sea ese, y entre los candidatos se queda con el que existía en
los años en que aparece la entidad y es claramente el más conocido (más artículos en Wikipedia).
Lo que no queda claro va al JSON para revisar a mano.

`data/entidades_wikidata.json` es la fuente de verdad y se edita a mano. Cada valor es:
    "Q29"                                   la entidad es ese ítem
    null                                    sin bandera (o no se encontró)
    [{"qid": "Q766543", "hasta": 1700},     un ítem distinto según el año; `desde` y `hasta`
     {"qid": "Q29", "desde": 1701}]         son opcionales e incluyen el año
    {"revisar": ["Q1 · nombre · 1500–1800 · 88", ...]}   dudoso: reemplazarlo por uno de los de arriba
"""
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path

from django.conf import settings

from .geodatos import TIEMPO_MAXIMO_RED

CORRESPONDENCIAS = Path(settings.BASE_DIR) / 'data' / 'entidades_wikidata.json'
URL_SPARQL = 'https://query.wikidata.org/sparql'

# historical-basemaps es aproximado y sus años están espaciados: un ítem que empieza 30 años
# después del primer snapshot de la entidad todavía puede ser ella.
MARGEN_ANIOS = 30
# El más conocido gana solo si tiene al menos el doble de artículos que el segundo.
VENTAJA_MINIMA = 2
# Un ítem con menos artículos que esto suele ser un duplicado o un período menor (Myanmar 2008–2021).
ENLACES_MINIMOS = 5
# Lo que tiene bandera y se llama como un estado, pero no lo es.
DESCARTADAS = [
    'wd:Q486972',    # asentamiento humano: Roma, Milán, Argel, Cali
    'wd:Q41710',     # grupo étnico: magiares
    'wd:Q847017',    # club deportivo: A.C. Milan
    'wd:Q12973014',  # equipo deportivo: las selecciones
]

QID = re.compile(r'^Q\d+$')
ANIO = re.compile(r'^(-?\d+)-')


@dataclass(frozen=True)
class Candidato:
    qid: str
    nombre: str
    inicio: int | None
    fin: int | None
    enlaces: int

    def describir(self) -> str:
        inicio = '?' if self.inicio is None else self.inicio
        fin = '' if self.fin is None else self.fin
        return f'{self.qid} · {self.nombre} · {inicio}–{fin} · {self.enlaces}'


def anio_de(fecha: str) -> int | None:
    """'1816-07-09T00:00:00Z' -> 1816, '-0027-01-16T00:00:00Z' -> -27. Fechas desconocidas -> None."""
    m = ANIO.match(fecha or '')
    return int(m[1]) if m else None


def coincide_en_el_tiempo(candidato: Candidato, desde: int, hasta: int, margen: int = MARGEN_ANIOS) -> bool:
    """Si el ítem existía en algún momento entre `desde` y `hasta` (los snapshots de la entidad).
    Un ítem sin ninguna fecha no es un estado: un equipo de fútbol, una bandera, un idioma."""
    if candidato.inicio is None and candidato.fin is None:
        return False
    if candidato.inicio is not None and candidato.inicio > hasta + margen:
        return False
    return candidato.fin is None or candidato.fin >= desde - margen


def elegir(candidatos: list[Candidato], desde: int, hasta: int) -> str | dict | None:
    """El valor del JSON para una entidad: el QID, None si no hay candidatos o {'revisar': [...]}."""
    validos = sorted((c for c in candidatos
                      if c.enlaces >= ENLACES_MINIMOS and coincide_en_el_tiempo(c, desde, hasta)),
                     key=lambda c: -c.enlaces)
    if not validos:
        return None
    if len(validos) == 1 or validos[0].enlaces >= VENTAJA_MINIMA * validos[1].enlaces:
        return validos[0].qid
    return {'revisar': [c.describir() for c in validos[:5]]}


def consulta(nombres: list[str], idioma: str) -> str:
    valores = ' '.join(f'{json.dumps(n, ensure_ascii=False)}@{idioma}' for n in nombres)
    return f"""SELECT ?nombre ?item ?itemLabel ?inicio ?fin ?enlaces WHERE {{
  VALUES ?nombre {{ {valores} }}
  ?item rdfs:label|skos:altLabel ?nombre ;
        wdt:P41 [] ;
        wikibase:sitelinks ?enlaces .
  MINUS {{ ?item wdt:P31/wdt:P279* ?descartada . VALUES ?descartada {{ {' '.join(DESCARTADAS)} }} }}
  OPTIONAL {{ ?item wdt:P571 ?inicio }}
  OPTIONAL {{ ?item wdt:P576 ?fin }}
  SERVICE wikibase:label {{ bd:serviceParam wikibase:language "es,en". }}
}}"""


def agrupar(filas: list[dict]) -> dict[str, list[Candidato]]:
    """Filas de SPARQL -> candidatos por nombre buscado. Un ítem con varias fechas de inicio o de
    fin (España tiene cinco) queda con la más temprana y la más tardía; sin fin si alguna falta."""
    juntos: dict[tuple[str, str], dict] = {}
    for fila in filas:
        def valor(k, fila=fila):
            return fila.get(k, {}).get('value', '')
        qid = valor('item').rsplit('/', 1)[-1]
        if not QID.match(qid):
            continue
        clave = (valor('nombre'), qid)
        item = juntos.setdefault(clave, {'nombre': valor('itemLabel'), 'inicios': set(), 'fines': set(),
                                         'enlaces': int(valor('enlaces') or 0)})
        item['inicios'].add(anio_de(valor('inicio')))
        item['fines'].add(anio_de(valor('fin')))

    por_nombre: dict[str, list[Candidato]] = {}
    for (nombre, qid), item in juntos.items():
        inicios = {a for a in item['inicios'] if a is not None}
        fines = item['fines']
        fin = None if None in fines else max(fines)
        por_nombre.setdefault(nombre, []).append(
            Candidato(qid, item['nombre'], min(inicios) if inicios else None, fin, item['enlaces']))
    return por_nombre


def buscar(nombres: list[str], idioma: str = 'en', intentos: int = 5) -> dict[str, list[Candidato]]:
    """Candidatos con bandera para cada nombre, en una sola consulta. Si el servicio pide esperar
    (429), espera lo que dice `Retry-After` y vuelve a probar."""
    datos = urllib.parse.urlencode({'query': consulta(nombres, idioma), 'format': 'json'}).encode()
    req = urllib.request.Request(URL_SPARQL, data=datos, headers={
        'User-Agent': 'periplo/0.1', 'Accept': 'application/sparql-results+json'})
    for intento in range(intentos):
        try:
            with urllib.request.urlopen(req, timeout=TIEMPO_MAXIMO_RED * 2) as resp:
                return agrupar(json.load(resp)['results']['bindings'])
        except urllib.error.HTTPError as error:
            if error.code != 429 or intento == intentos - 1:
                raise
            time.sleep(int(error.headers.get('Retry-After') or 60) + 1)
    raise AssertionError('inalcanzable')


def leer(ruta: Path = CORRESPONDENCIAS) -> dict:
    return json.loads(ruta.read_text(encoding='utf-8')) if ruta.exists() else {}


def escribir(correspondencias: dict, ruta: Path = CORRESPONDENCIAS) -> None:
    texto = json.dumps(dict(sorted(correspondencias.items())), ensure_ascii=False, indent=2)
    ruta.write_text(texto + '\n', encoding='utf-8')


def qid_en(valor, anio: int) -> str | None:
    """El ítem de Wikidata de una entidad en un año, según su valor en el JSON. Dudosos -> None."""
    if isinstance(valor, str):
        return valor if QID.match(valor) else None
    if isinstance(valor, list):
        for tramo in valor:
            if tramo.get('desde', anio) <= anio <= tramo.get('hasta', anio):
                return tramo['qid']
    return None
