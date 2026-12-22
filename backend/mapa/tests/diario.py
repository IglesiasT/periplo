"""
Un diario de prueba completo, para comprobar que una operación no pierde nada que no se pueda volver a generar.
Lo usan test_perdidas.py y el agente guardian-de-datos (.claude/agents/).

    class MisEscenarios(DiarioDePrueba):
        def test_algo_que_borra(self):
            antes = self.anotar()
            ...                                   # la operación, con la fuente vacía, cortada o fallando a la mitad
            self.assertNadaPerdido(antes)         # o salvo=['foto'] si perder eso es lo esperado

Corre siempre contra la base de prueba de Django, y todo lo que se escribe en disco va a una carpeta temporal: nunca
toca db.sqlite3, media/, respaldos/ ni data/. La red está cortada: lo que venga de afuera se simula con mock.
"""
import importlib
import pkgutil
import sys
import tempfile
from pathlib import Path
from unittest import mock

from django.conf import settings
from django.core.files.base import ContentFile
from django.test import TransactionTestCase, override_settings

from mapa import wikidata
from mapa.management import commands
from mapa.models import FichaRegion, Foto, Marca, Region, Viaje, Visita

# Las carpetas y archivos fijos donde escriben los comandos, con su nombre en la carpeta temporal.
RUTAS_FIJAS = {
    'RAW_DIR': 'raw', 'GEO_DIR': 'geo', 'HISTORIA_DIR': 'raw/historia', 'NOMINATIM_CACHE': 'raw/nominatim_cache.json',
    'CORRESPONDENCIAS': 'entidades_wikidata.json',
}


class DiarioDePrueba(TransactionTestCase):
    """TransactionTestCase y no TestCase: así un rollback o un on_commit pasan de verdad."""

    reset_sequences = True  # los ids arrancan en 1, como en la base de verdad: si no, un choque de ids pasa en falso

    def setUp(self):
        carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(carpeta.cleanup)
        self.carpeta = Path(carpeta.name)
        self._usar(override_settings(**{
            nombre: self.carpeta / nombre.lower() for nombre in ('MEDIA_ROOT', 'RESPALDOS_DIR', 'BANDERAS_DIR')}))
        for modulo in pkgutil.iter_modules(commands.__path__):
            importlib.import_module(f'{commands.__name__}.{modulo.name}')
        for nombre, modulo in list(sys.modules.items()):
            if nombre.startswith('mapa.') and '.tests' not in nombre:
                for constante, destino in RUTAS_FIJAS.items():
                    if hasattr(modulo, constante):
                        self._usar(mock.patch.object(modulo, constante, self.carpeta / destino))
        # Estas dos toman la ruta como valor por defecto, que queda fijo al definirlas.
        for funcion in (wikidata.leer, wikidata.escribir):
            self._usar(mock.patch.object(funcion, '__defaults__', (self.carpeta / RUTAS_FIJAS['CORRESPONDENCIAS'],)))
        self._usar(mock.patch('urllib.request.urlopen', side_effect=AssertionError('La red está cortada: simulala.')))
        (self.carpeta / 'raw').mkdir()
        self.armar()

    def _usar(self, parche):
        parche.__enter__()
        self.addCleanup(parche.__exit__, None, None, None)

    def armar(self):
        """Al menos uno de cada cosa que se escribe a mano, y un viaje que viene de Notion."""
        argentina = Region.objects.create(nivel='pais', codigo='ARG', nombre='Argentina')
        jujuy = Region.objects.create(nivel='provincia', codigo='AR-Y', nombre='Jujuy', padre=argentina)
        salta = Region.objects.create(nivel='provincia', codigo='AR-A', nombre='Salta', padre=argentina)
        tilcara = Region.objects.create(nivel='departamento', codigo='AR-38094', nombre='Tilcara', padre=jujuy)
        peru = Region.objects.create(nivel='pais', codigo='PER', nombre='Perú')

        norte = Viaje.objects.create(nombre='Norte', notas='Llevar abrigo', fecha_inicio='2024-01-10')
        Visita.objects.create(viaje=norte, region=jujuy)
        Visita.objects.create(region=salta)  # sin viaje
        Visita.objects.create(region=tilcara, desde_notion=True)  # un Lugar de Notion sin destino
        foto = Foto(viaje=norte, region=tilcara, lat=-23.57, lon=-65.39, descripcion='La garganta')
        foto.miniatura.save('tilcara.jpg', ContentFile(b'miniatura'), save=False)
        foto.archivo.save('tilcara.jpg', ContentFile(b'la foto'))
        FichaRegion.objects.create(region=jujuy, texto='Humahuaca')
        Marca.objects.create(region=salta, estado=Marca.Estado.HOGAR)
        Marca.objects.create(region=argentina, estado=Marca.Estado.NINGUNO)
        wikidata.escribir({'Inca Empire': 'Q28573', 'Zulu': [{'qid': 'Q1', 'desde': 1500}]})

        de_notion = Viaje.objects.create(nombre='Lima', notion_id='lima', notas='El ceviche', fecha_inicio='2023-05-01')
        Visita.objects.create(viaje=de_notion, region=peru, desde_notion=True)

    def anotar(self) -> dict[str, tuple]:
        """Todo lo que no se puede regenerar, por cómo lo reconoce una persona y no por id."""
        diario = {}
        for v in Viaje.objects.all():
            diario[f'viaje {v.nombre}'] = (v.estado, str(v.fecha_inicio), str(v.fecha_fin), v.notas, v.notion_id)
        for v in Visita.objects.select_related('viaje', 'region'):
            diario[f'visita {v.region.codigo} en {v.viaje}'] = (v.realizada, v.desde_notion)
        for f in FichaRegion.objects.select_related('region'):
            diario[f'ficha {f.region.codigo}'] = (f.texto,)
        for m in Marca.objects.select_related('region'):
            diario[f'marca {m.region.codigo}'] = (m.estado,)
        for f in Foto.objects.select_related('viaje', 'region'):
            diario[f'foto {f.archivo.name}'] = (
                str(f.viaje), f.region and f.region.codigo, f.lat, f.lon, str(f.tomada_en), f.descripcion)
        for entidad, valor in wikidata.leer().items():  # se edita a mano, aunque la primera vez la busque un comando
            diario[f'wikidata {entidad}'] = (valor,)
        media = Path(settings.MEDIA_ROOT)
        for archivo in media.rglob('*'):
            if archivo.is_file():
                diario[f'archivo {archivo.relative_to(media).as_posix()}'] = (archivo.read_bytes(),)
        return diario

    def perdidas(self, antes: dict[str, tuple]) -> list[str]:
        """Lo que ya no está o cambió. Lo nuevo no cuenta."""
        ahora = self.anotar()
        return [f'{que}: ' + ('desapareció' if que not in ahora else f'era {valor}, quedó {ahora[que]}')
                for que, valor in antes.items() if ahora.get(que) != valor]

    def assertNadaPerdido(self, antes: dict[str, tuple], salvo: tuple[str, ...] | list[str] = ()):
        """`salvo`: comienzos de lo que se espera perder ('foto', 'viaje Norte')."""
        perdidas = [p for p in self.perdidas(antes) if not p.startswith(tuple(salvo))]
        self.assertEqual(perdidas, [], 'Se perdió algo que no se puede regenerar.')
