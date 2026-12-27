"""
Control de las propuestas de la skill investigar-personajes: lo que un agente escribió sobre una persona, contra el
artículo que dice haber leído y contra lo que opinó un segundo agente. No usa internet ni la base: los artículos
tienen que estar bajados (leer_articulo). La app no usa nada de esto.

En data/raw/, un archivo por persona (con el mismo nombre) en cada carpeta:
    propuestas/       lo que escribe el investigador: una persona y sus hechos, cada uno con su `cita`
    para_verificar/   lo que recibe el verificador: los hechos sin la cita. Lo escribe revisar_propuesta
    verificaciones/   lo que escribe el verificador: por cada `id`, un veredicto con su propio pasaje
"""
import hashlib
import json
import os
import re
import unicodedata
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

from . import colecciones, wikipedia
from .geodatos import GEO_DIR
from .ubicacion import Localizador, normalizar, region_mas_chica

# Lo que escribe el investigador. Las coordenadas salen del artículo del lugar.
CAMPOS = {'tipo', 'desde', 'hasta', 'lugar', 'texto', 'fuente', 'cita', 'lugar_fuente'}
# Lo que no llega al archivo final, que rechaza campos desconocidos.
SOLO_PROPUESTA = {'cita', 'lugar_fuente'}
# Lo que no se puede hacer después de muerto.
EN_VIDA = {'vivio', 'estudio', 'trabajo'}
LARGO_MAXIMO = 130
DECIMALES = 3  # unos 100 metros, como los que ya están escritos

PASA, DUDOSO, RECHAZADO = 'pasa', 'dudoso', 'rechazado'
APROBADO, DESCARTADO, SIN_VERIFICAR = 'aprobado', 'descartado', 'sin verificar'
CONFIRMADO, REFUTADO = 'confirmado', 'refutado'
VEREDICTOS = {CONFIRMADO, DUDOSO, REFUTADO}

COMILLAS = dict.fromkeys(map(ord, '"\'`´«»‹›“”„‟‘’‚‛′″'), '"')
GUIONES = dict.fromkeys(map(ord, '-‐‑‒–—―−'), '-')
# No se ven, y Wikipedia los deja sueltos en el texto: espacios de ancho cero, guiones opcionales y marcas de dirección.
INVISIBLES = dict.fromkeys(map(ord, '\u200b\u200c\u200d\u200e\u200f\u2060\ufeff\u00ad'))


class ErrorPropuesta(Exception):
    """La propuesta entera no se puede revisar o sumar."""


@dataclass
class Revisado:
    """Un hecho de la propuesta con todo lo que se sabe de él."""
    numero: int
    hecho: dict                      # como lo escribió el investigador
    final: dict = field(default_factory=dict)  # como iría en la colección, con las coordenadas si las hay
    estado: str = PASA               # lo que dice el código
    motivos: list[str] = field(default_factory=list)
    region: str | None = None
    veredicto: dict | None = None    # lo que dijo el verificador
    resultado: str = SIN_VERIFICAR   # las dos cosas juntas

    @property
    def id(self) -> str:
        """Cambia si cambia el hecho: un veredicto sobre una versión anterior deja de valer solo."""
        contenido = json.dumps(self.hecho, sort_keys=True, ensure_ascii=False)
        return hashlib.sha256(contenido.encode()).hexdigest()[:8]


def aplanar(texto: str) -> str:
    """Para buscar una cita: sin distinguir espacios repetidos, comillas ni guiones, y con el Unicode normalizado."""
    # Las comillas van antes: NFKC separa el acento suelto (´) en un espacio y una tilde.
    texto = texto.translate(COMILLAS).translate(GUIONES).translate(INVISIBLES)
    return ' '.join(unicodedata.normalize('NFKC', texto).split())


def esta_en(cita: str, articulo: wikipedia.Articulo) -> bool:
    cita = aplanar(cita)
    return bool(cita) and cita in aplanar(articulo.texto)


def _menciona(texto: str, nombre: str) -> bool:
    """Si el texto dice ese nombre, entero, sin mirar tildes ni mayúsculas, y con los guiones y apóstrofos como
    espacios: 'Bad-Pyrmont' es 'Bad Pyrmont' y 'Lincoln’s Inn' es "Lincoln's Inn"."""
    texto, nombre = (normalizar(re.sub(r'["-]', ' ', aplanar(t))) for t in (texto, nombre))
    return bool(nombre) and re.search(rf'\b{re.escape(nombre)}\b', texto) is not None


def _menciona_anio(texto: str, anio: int) -> bool:
    return re.search(rf'(?<!\d){abs(anio)}(?!\d)', texto) is not None


def _nombres_del_lugar(hecho: dict, titulo: str) -> list[str]:
    """Cómo puede estar escrito el lugar en la cita: 'Königsberg, hoy Kaliningrado' es cualquiera de los dos, y de
    'Palermo, Buenos Aires' tiene que estar Palermo. Si el artículo no está en castellano, también vale el título del
    artículo del lugar: 'Londres' ahí es 'London'."""
    primero, *resto = hecho['lugar'].split(',')
    nombres = [primero, *(r.strip().removeprefix('hoy ') for r in resto if r.strip().startswith('hoy '))]
    if wikipedia.idioma_y_titulo(hecho['fuente'])[0] != 'es':
        nombres.append(re.split(r'[,(]', titulo)[0])
    return nombres


def _leer_json(ruta: Path):
    try:
        return json.loads(ruta.read_text(encoding='utf-8'))
    except (OSError, ValueError) as e:
        raise ErrorPropuesta(f'{ruta}: no se puede leer ({e})') from e


def leer(ruta: Path) -> dict:
    """La propuesta, con la forma general comprobada. Cada hecho se mira después, en `revisar`."""
    datos = _leer_json(ruta)
    if not isinstance(datos, dict) or not isinstance(datos.get('hechos'), list) or not datos['hechos']:
        raise ErrorPropuesta(f'{ruta.name}: tiene que ser un objeto con "clave", "persona" y una lista de "hechos"')
    clave, persona = datos.get('clave'), datos.get('persona')
    if not isinstance(clave, str) or not re.fullmatch(r'[a-z0-9-]+', clave):
        raise ErrorPropuesta(f'{ruta.name}: "clave" tiene que ser una palabra en minúsculas y sin tildes')
    errores = colecciones.validar({'nombre': 'propuesta', 'personas': {clave: persona}, 'hechos': []})
    if not errores and (sobran := persona.keys() - {'nombre', 'corto'}):
        errores = [f'persona "{clave}": "{campo}" no es un campo conocido' for campo in sorted(sobran)]
    if errores:
        raise ErrorPropuesta(f'{ruta.name}: {"; ".join(errores)}')
    return datos


def sin_bajar(propuesta: dict) -> list[str]:
    """Los artículos que cita la propuesta y todavía no se pidieron nunca."""
    urls = dict.fromkeys(hecho[campo] for hecho in propuesta['hechos'] if isinstance(hecho, dict)
                         for campo in ('fuente', 'lugar_fuente') if colecciones.es_de_wikipedia(hecho.get(campo)))
    faltan = []
    for url in urls:
        try:
            if wikipedia.guardado(url) is None:
                faltan.append(url)
        except wikipedia.ArticuloInservible:
            pass  # ya se pidió y no sirve: lo dice cada hecho que lo usa
    return faltan


def _errores_de_forma(hecho, clave: str) -> list[str]:
    if not isinstance(hecho, dict):
        return ['tiene que ser un objeto']
    errores = [f'"{campo}" no lo escribe el investigador' for campo in sorted(hecho.keys() - CAMPOS)]
    errores += [f'falta "{campo}"' for campo in sorted(SOLO_PROPUESTA)
                if not isinstance(hecho.get(campo), str) or not hecho[campo].strip()]
    # Las coordenadas todavía no están: se validan con unas cualquiera.
    propios = {campo: valor for campo, valor in hecho.items() if campo in CAMPOS - SOLO_PROPUESTA}
    return errores + colecciones.errores_de_hecho({**propios, 'persona': clave, 'lat': 0, 'lon': 0}, {clave})


def _revisar_hecho(r: Revisado, clave: str, localizador: Localizador) -> None:
    hecho = r.hecho
    if errores := _errores_de_forma(hecho, clave):
        r.estado, r.motivos = RECHAZADO, errores
        return
    rechazos, dudas, articulos = [], [], {}
    for campo in ('fuente', 'lugar_fuente'):
        try:
            articulos[campo] = wikipedia.guardado(hecho[campo])
        except wikipedia.ArticuloInservible as e:
            rechazos.append(f'"{campo}": {e}')
    fuente, lugar = articulos.get('fuente'), articulos.get('lugar_fuente')

    if fuente and not esta_en(hecho['cita'], fuente):
        rechazos.append('la cita no está en el artículo')
    elif fuente:
        dudas += [f'la cita no dice el año {hecho[campo]}' for campo in ('desde', 'hasta')
                  if campo in hecho and not _menciona_anio(hecho['cita'], hecho[campo])]
        if not any(_menciona(hecho['cita'], n) for n in _nombres_del_lugar(hecho, lugar.titulo if lugar else '')):
            dudas.append(f'la cita no nombra el lugar ({hecho["lugar"]})')
    if len(hecho['texto']) > LARGO_MAXIMO:
        dudas.append(f'el texto tiene {len(hecho["texto"])} caracteres (hasta {LARGO_MAXIMO})')

    coordenadas = {}
    if lugar and (lugar.lat is None or lugar.lon is None):
        dudas.append(f'el artículo del lugar ({lugar.titulo}) no trae coordenadas')
    elif lugar:
        coordenadas = {'lat': round(lugar.lat, DECIMALES), 'lon': round(lugar.lon, DECIMALES)}
        r.region = region_mas_chica(localizador, **coordenadas)
        if r.region is None:
            dudas.append('sus coordenadas no caen en ninguna región')
    # En el orden de los archivos que ya están.
    completo = {**hecho, **coordenadas, 'persona': clave}
    r.final = {campo: completo[campo] for campo in
               ('persona', 'tipo', 'desde', 'hasta', 'lugar', 'lat', 'lon', 'texto', 'fuente') if campo in completo}
    r.estado, r.motivos = RECHAZADO if rechazos else DUDOSO if dudas else PASA, rechazos + dudas


def _comparar_entre_si(revisados: list[Revisado]) -> None:
    """Lo que se ve recién con todos los hechos juntos: antes de nacer, después de morir, repetidos."""
    con_forma = [r for r in revisados if r.final]
    nacimiento = min((r.hecho['desde'] for r in con_forma if r.hecho['tipo'] == 'nacimiento'), default=None)
    muerte = max((r.hecho['desde'] for r in con_forma if r.hecho['tipo'] == 'muerte'), default=None)

    def cual(r: Revisado) -> tuple:
        return r.hecho['tipo'], r.hecho['desde'], normalizar(r.hecho['lugar'])

    veces = Counter(map(cual, con_forma))
    for r in con_forma:
        if nacimiento is not None and r.hecho['desde'] < nacimiento:
            r.estado = RECHAZADO
            r.motivos.append(f'es anterior al nacimiento ({nacimiento})')
        if muerte is not None and r.hecho['tipo'] in EN_VIDA and r.hecho.get('hasta', r.hecho['desde']) > muerte:
            r.estado = RECHAZADO
            r.motivos.append(f'es posterior a la muerte ({muerte})')
        if veces[cual(r)] > 1:
            r.estado = r.estado if r.estado == RECHAZADO else DUDOSO
            r.motivos.append('hay otro hecho con el mismo tipo, año y lugar')


def _juntar(r: Revisado, veredicto) -> None:
    """Lo que dice el código y lo que dice el verificador, en un solo resultado."""
    if r.estado == RECHAZADO:
        r.resultado = RECHAZADO
        return
    if veredicto is None:
        return
    r.veredicto = veredicto
    dicho, pasaje = veredicto['veredicto'], veredicto['pasaje']
    # Un veredicto que se apoya en algo que el artículo no dice no vale ni para aprobar ni para descartar.
    if pasaje.strip() and not esta_en(pasaje, wikipedia.guardado(r.hecho['fuente'])):
        r.motivos.append('el pasaje del verificador no está en el artículo')
        r.resultado = DUDOSO
    elif dicho == REFUTADO:
        r.resultado = DESCARTADO
    elif dicho == CONFIRMADO and not pasaje.strip():
        r.motivos.append('el verificador no dio un pasaje')
        r.resultado = DUDOSO
    else:
        r.resultado = APROBADO if dicho == CONFIRMADO and r.estado == PASA else DUDOSO


def leer_veredictos(ruta: Path) -> dict[str, dict]:
    """Los veredictos por id de hecho. Sin archivo, ninguno: todavía no pasó el verificador."""
    if not ruta.exists():
        return {}
    datos = _leer_json(ruta)
    veredictos = {}
    for v in datos if isinstance(datos, list) else [None]:
        campos_mal = not isinstance(v, dict) or any(
            not isinstance(v.get(campo), str) for campo in ('id', 'veredicto', 'pasaje', 'motivo'))
        if campos_mal or v['veredicto'] not in VEREDICTOS:
            raise ErrorPropuesta(f'{ruta}: tiene que ser una lista de veredictos con "id", "veredicto" '
                                 f'({", ".join(sorted(VEREDICTOS))}), "pasaje" y "motivo"')
        if v['id'] in veredictos:
            raise ErrorPropuesta(f'{ruta}: el hecho {v["id"]} tiene dos veredictos')
        veredictos[v['id']] = v
    return veredictos


def revisar(propuesta: dict, veredictos: dict[str, dict]) -> list[Revisado]:
    """Todos los hechos con su estado. Los artículos tienen que estar bajados: ver `sin_bajar`."""
    localizador = Localizador(GEO_DIR)
    revisados = [Revisado(i, hecho) for i, hecho in enumerate(propuesta['hechos'], start=1)]
    for r in revisados:
        _revisar_hecho(r, propuesta['clave'], localizador)
    _comparar_entre_si(revisados)
    for r in revisados:
        _juntar(r, veredictos.get(r.id))
    return revisados


def nombres_de_regiones() -> dict[str, str]:
    """{'DE-NI': 'Baja Sajonia, Alemania', 'AR-02014': 'Comuna 2, Ciudad de Buenos Aires, Argentina'}, de los mapas del
    repo. Es para ver de un vistazo un punto que cayó en la ciudad equivocada."""
    nombres: dict[str, str] = {}
    for capa in ('paises', 'provincias', 'departamentos'):
        for region in json.loads((GEO_DIR / f'{capa}.geojson').read_text(encoding='utf-8'))['features']:
            p = region['properties']
            nombres[p['codigo']] = ', '.join(filter(None, [p['nombre'], nombres.get(p.get('padre'))]))
    return nombres


def para_verificar(propuesta: dict, revisados: list[Revisado], nombres: dict[str, str]) -> list[dict]:
    """Lo que ve el verificador: sin la cita, el artículo del lugar ni las dudas del código, para que busque solo."""
    return [
        {
            'id': r.id, 'persona': propuesta['persona']['nombre'],
            **{campo: r.final[campo] for campo in ('tipo', 'desde', 'hasta', 'lugar') if campo in r.final},
            'cae_en': nombres.get(r.region), 'texto': r.final['texto'],
            'articulo': str(wikipedia.guardado(r.hecho['fuente']).ruta),
        }
        for r in revisados if r.estado != RECHAZADO
    ]


def escribir_json(ruta: Path, datos) -> None:
    """De una vez: si se corta a la mitad, queda lo que había."""
    ruta.parent.mkdir(parents=True, exist_ok=True)
    temporal = ruta.with_name(f'{ruta.name}.tmp')
    temporal.write_text(json.dumps(datos, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    os.replace(temporal, ruta)


def elegir(revisados: list[Revisado], numeros: list[int] | None) -> list[Revisado]:
    """Los hechos a sumar: los aprobados, o los que se pidan por número. Un dudoso entra solo si se lo pide."""
    if numeros is None:
        elegidos = [r for r in revisados if r.resultado == APROBADO]
        if not elegidos:
            raise ErrorPropuesta('No hay ningún hecho aprobado para sumar.')
        return elegidos
    por_numero = {r.numero: r for r in revisados}
    if ajenos := sorted(set(numeros) - por_numero.keys()):
        raise ErrorPropuesta(f'La propuesta no tiene los hechos {", ".join(map(str, ajenos))}.')
    elegidos = [por_numero[n] for n in sorted(set(numeros))]
    for r in elegidos:
        if r.resultado not in (APROBADO, DUDOSO):
            raise ErrorPropuesta(f'El hecho {r.numero} está {r.resultado}: no se puede sumar.')
        if r.region is None:
            raise ErrorPropuesta(f'El hecho {r.numero} no tiene un punto en el mapa: cambiá su "lugar_fuente" por un '
                                 'artículo con coordenadas y volvé a revisarlo.')
    return elegidos


def sumar(propuesta: dict, elegidos: list[Revisado], ruta: Path) -> None:
    """Agrega la persona y sus hechos al final de la colección. No escribe nada si algo no cierra."""
    datos, errores = colecciones.leer(ruta)
    if errores:
        raise ErrorPropuesta(f'{ruta.name} ya tiene errores, no se tocó: {"; ".join(errores)}')
    clave = propuesta['clave']
    if clave in datos.get('personas', {}):
        raise ErrorPropuesta(f'{ruta.name} ya tiene a "{clave}": no se tocó.')
    datos['personas'] = {**datos.get('personas', {}), clave: propuesta['persona']}
    datos['hechos'] = [*datos['hechos'], *(r.final for r in elegidos)]
    if errores := colecciones.validar(datos):
        raise ErrorPropuesta(f'{ruta.name} quedaría con errores, no se tocó: {"; ".join(errores)}')
    escribir_json(ruta, datos)
