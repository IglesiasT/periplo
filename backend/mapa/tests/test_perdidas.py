"""Lo que borra o pisa, con la fuente vacía, cortada o fallando a la mitad: nada escrito a mano se pierde."""
import io
import json
import zipfile
from unittest import mock

from django.core.management import CommandError, call_command
from django.db import transaction
from django.test import override_settings

from ..models import FichaRegion, Foto, Marca, Viaje, Visita
from ..notion import Destino
from .diario import DiarioDePrueba

COMANDO_NOTION = 'mapa.management.commands.sincronizar_notion'


def cuadrado(codigo, x, **propiedades):
    lados = [[x, 0], [x + 1, 0], [x + 1, 1], [x, 1], [x, 0]]
    return {'type': 'Feature', 'properties': {'codigo': codigo, 'nombre': codigo, **propiedades},
            'geometry': {'type': 'Polygon', 'coordinates': [lados]}}


class PerdidasTests(DiarioDePrueba):
    def sincronizar(self, destinos, **opciones):
        with override_settings(NOTION_DATABASE_ID='d', NOTION_TOKEN='x'), \
                mock.patch(f'{COMANDO_NOTION}.ClienteNotion') as cliente, \
                mock.patch(f'{COMANDO_NOTION}.Ubicador') as u, \
                mock.patch(f'{COMANDO_NOTION}.parsear_destino', side_effect=lambda d: d):
            u.return_value.por_nombre.return_value = None
            cliente.return_value.base.return_value = {
                'properties': {'Lugares': {'relation': {'database_id': 'lugares'}}}}
            cliente.return_value.filas.side_effect = lambda base: destinos if base == 'd' else []
            call_command('sincronizar_notion', stdout=io.StringIO(), **opciones)

    def cargar_regiones(self, paises, provincias, departamentos=()):
        capas = {'paises': paises, 'provincias': provincias, 'departamentos': departamentos}
        for nombre, features in capas.items():
            if not features:
                continue
            (self.carpeta / 'raw' / f'{nombre}.geojson').write_text(
                json.dumps({'type': 'FeatureCollection', 'features': features}), encoding='utf-8')
        call_command('cargar_regiones', stdout=io.StringIO())

    def respaldar(self):
        call_command('respaldar', stdout=io.StringIO())
        return next((self.carpeta / 'respaldos_dir').glob('*.zip'))

    def test_notion_vacio(self):
        antes = self.anotar()
        self.sincronizar([])
        self.assertNadaPerdido(antes)

    def test_notion_vacio_y_forzado(self):
        antes = self.anotar()
        self.sincronizar([], forzar=True)
        self.assertNadaPerdido(antes)

    def test_el_sync_falla_a_la_mitad(self):
        antes = self.anotar()
        with mock.patch.object(Visita.objects, 'bulk_create', side_effect=OSError('disco lleno')), \
                self.assertRaises(OSError):
            self.sincronizar([Destino('lima', 'Otro nombre', 'deseo', None)])
        self.assertNadaPerdido(antes)

    def test_sin_respaldo_el_sync_no_escribe(self):
        antes = self.anotar()
        with mock.patch(f'{COMANDO_NOTION}.respaldar_antes_de_notion', side_effect=OSError('disco lleno')), \
                self.assertRaises((OSError, CommandError)):
            self.sincronizar([Destino('lima', 'Otro nombre', 'deseo', None)])
        self.assertNadaPerdido(antes)

    def test_regiones_recortadas(self):
        antes = self.anotar()
        self.cargar_regiones([cuadrado('BRA', 0, continente='South America')], [cuadrado('BR-SP', 0, padre='BRA')])
        self.assertNadaPerdido(antes)

    def test_departamentos_recortados(self):
        # Tilcara no tiene visitas, pero sí una foto: borrarla la dejaría sin región.
        antes = self.anotar()
        self.cargar_regiones(
            [cuadrado('ARG', 0, continente='South America'), cuadrado('PER', 5, continente='South America')],
            [cuadrado('AR-Y', 0, padre='ARG'), cuadrado('AR-A', 1, padre='ARG')],
            [cuadrado('AR-66028', 1, padre='AR-A')])
        self.assertNadaPerdido(antes)

    def test_un_geojson_roto(self):
        antes = self.anotar()
        for nombre in ('paises', 'provincias'):
            (self.carpeta / 'raw' / f'{nombre}.geojson').write_text('{"type": "FeatureColl', encoding='utf-8')
        with self.assertRaises(Exception):  # noqa: B017  (cualquiera: lo que importa es que no se pierda nada)
            call_command('cargar_regiones', stdout=io.StringIO())
        self.assertNadaPerdido(antes)

    def test_el_respaldo_devuelve_todo(self):
        antes = self.anotar()
        zip_ = self.respaldar()
        for modelo in (Foto, Visita, Viaje, FichaRegion, Marca):
            modelo.objects.all().delete()
        with zipfile.ZipFile(zip_) as z:
            z.extractall(self.carpeta / 'vuelta')
        call_command('loaddata', self.carpeta / 'vuelta' / 'diario.json', stdout=io.StringIO())
        (self.carpeta / 'vuelta' / 'media').rename(self.carpeta / 'media_nueva')
        with override_settings(MEDIA_ROOT=self.carpeta / 'media_nueva'):
            self.assertNadaPerdido(antes)

    def test_un_borrado_que_se_deshace_no_se_lleva_los_archivos(self):
        antes = self.anotar()
        with self.assertRaises(RuntimeError), transaction.atomic():
            Viaje.objects.get(nombre='Norte').delete()
            raise RuntimeError('algo falló después')
        self.assertNadaPerdido(antes)

    def test_borrar_un_viaje_solo_se_lleva_lo_suyo(self):
        antes = self.anotar()
        viaje = Viaje.objects.get(nombre='Norte')
        self.assertEqual(self.client.delete(f'/api/viajes/{viaje.id}/').status_code, 204)
        self.assertNadaPerdido(antes, salvo=['viaje Norte', 'visita AR-Y en Norte', 'foto', 'archivo'])
