"""
Los nombres de las provincias en castellano. Natural Earth trae uno por provincia (`name_es`), pero no se puede usar tal
cual: algunos llevan el tipo de división adelante ("Municipalidad de Cerknica") y otros son de otro lugar.

Lo que quede mal se corrige a mano en data/provincias_es.json, por código: gana sobre todo lo demás. Ahí también quedan
en inglés unas parroquias del Caribe: el sync de Notion ubica por nombre lo que no tiene coordenadas, y "San Andrés"
sería la de San Vicente.
"""
import json
import re
from pathlib import Path

import pandas as pd
from django.conf import settings

CORRECCIONES = Path(settings.BASE_DIR) / 'data' / 'provincias_es.json'

# En estos países el nombre de siempre ya está en castellano, y es mejor: `name_es` convierte a la Ciudad de Buenos
# Aires en "Buenos Aires", igual que la provincia. España no está: ahí trae "Bizkaia" y "Gipuzkoa".
HABLAN_CASTELLANO = {
    'ARG', 'BOL', 'CHL', 'COL', 'CRI', 'CUB', 'DOM', 'ECU', 'GNQ', 'GTM', 'HND', 'MEX', 'NIC', 'PAN', 'PER', 'PRI',
    'PRY', 'SLV', 'URY', 'VEN',
}

DIVISION = re.compile(
    r'^(?:Ayuntamiento|Estado|Krai|Minicipalidad|Municipalidade?|[Mm]unicipio(?: metropolitano)?|Parroquia|Periferia'
    r'|Voivodato|Zona) (?:de las|de los|de la|del|de) ')
ARTICULO = re.compile(r'^(?:los|las|la|del|de) ')


def limpiar(nombre: str) -> str:
    """'Voivodato de Mazovia' -> 'Mazovia', 'los Grisones' -> 'Grisones'."""
    nombre = ARTICULO.sub('', DIVISION.sub('', nombre.strip()))
    return nombre[:1].upper() + nombre[1:]


def leer_correcciones(ruta: Path = CORRECCIONES) -> dict[str, str]:
    return json.loads(ruta.read_text(encoding='utf-8'))


def en_castellano(provincias: pd.DataFrame, correcciones: dict[str, str]) -> pd.Series:
    """El nombre de cada provincia, de las columnas codigo, name, name_es y adm0_a3 de Natural Earth."""
    original = provincias['name']
    usa_castellano = provincias['name_es'].notna() & ~provincias['adm0_a3'].isin(HABLAN_CASTELLANO)
    nombre = original.where(~usa_castellano, provincias['name_es'].fillna('').map(limpiar))

    # Dos provincias de un país que se distinguían y en castellano se llaman igual: el nombre es de otra cosa (los
    # municipios de Letonia, todos "Valmiera"). Vuelven al original.
    def repetido(nombres: pd.Series) -> pd.Series:
        return pd.DataFrame({'pais': provincias['adm0_a3'], 'nombre': nombres}).duplicated(keep=False)

    nombre = nombre.where(~(repetido(nombre) & ~repetido(original)), original)
    return provincias['codigo'].map(correcciones).fillna(nombre)
