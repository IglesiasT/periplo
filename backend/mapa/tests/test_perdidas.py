"""Lo que borra o pisa, con la fuente vacía, cortada o fallando a la mitad: nada escrito a mano se pierde."""
import io
import json
from unittest import mock

from django.core.management import CommandError, call_command
from django.db import transaction
from django.db.models import ProtectedError
from django.test import override_settings

from .. import wikidata
from ..management.commands import vincular_wikidata
from ..models import EntidadEpoca, EntidadPoliticaHistorica, Region, Viaje, Visita
from ..notion import Destino
from ..ubicacion import Localizador, Nominatim
from .diario import DiarioDePrueba

COMANDO_NOTION = 'mapa.management.commands.sincronizar_notion'


def cuadrado(codigo, x, **propiedades):
    lados = [[x, 0], [x + 1, 0], [x + 1, 1], [x, 1], [x, 0]]
    return {'type': 'Feature', 'properties': {'codigo': codigo, 'nombre': codigo, **propiedades},
            'geometry': {'type': 'Polygon', 'coordinates': [lados]}}


def pagina_destino(nombre, status):
    return {'id': 'lima', 'properties': {
        'Name': {'type': 'title', 'title': [{'plain_text': nombre}]},
        'Status': {'type': 'status', 'status': {'name': status}}, 'Lugares': {'relation': []}}}


def pagina_lugar(nombre, estado):
    return {'id': 'lugar', 'properties': {
        'Lugar': {'type': 'title', 'title': [{'plain_text': nombre}]},
        'Estado': {'type': 'select', 'select': {'name': estado}}, 'Viaje': {'relation': []}}}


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

    def sincronizar_paginas(self, paginas, lugares=(), **opciones):
        """Con el parseo y el Ubicador de verdad: solo se simulan las filas que manda Notion."""
        base = {'properties': {'Lugares': {'relation': {'database_id': 'lugares'}}}}
        salida = io.StringIO()
        with override_settings(NOTION_DATABASE_ID='d', NOTION_TOKEN='x'), \
                mock.patch('mapa.notion.ClienteNotion.base', return_value=base), \
                mock.patch('mapa.notion.ClienteNotion.filas', side_effect=lambda b: paginas if b == 'd' else lugares):
            call_command('sincronizar_notion', stdout=salida, **opciones)
        return salida.getvalue()

    def test_notion_vacio(self):
        antes = self.anotar()
        with self.assertRaisesMessage(CommandError, 'la base Lugares llegó vacía'):
            self.sincronizar([])
        self.assertNadaPerdido(antes)

    def test_notion_vacio_y_forzado(self):
        antes = self.anotar()
        self.sincronizar([], forzar=True)
        self.assertNadaPerdido(antes, salvo=['visita AR-38094 en None'])  # el lugar suelto: se confirmó que no está

    def test_el_sync_falla_a_la_mitad(self):
        antes = self.anotar()
        with mock.patch.object(Visita.objects, 'bulk_create', side_effect=OSError('disco lleno')), \
                self.assertRaisesMessage(OSError, 'disco lleno'):
            self.sincronizar([Destino('lima', 'Otro nombre', 'deseo', None)], forzar=True)
        self.assertNadaPerdido(antes)

    def test_sin_respaldo_el_sync_no_escribe(self):
        antes = self.anotar()
        with mock.patch(f'{COMANDO_NOTION}.respaldar_antes_de_notion', side_effect=OSError('disco lleno')), \
                self.assertRaisesMessage(OSError, 'disco lleno'):
            self.sincronizar([Destino('lima', 'Otro nombre', 'deseo', None)], forzar=True)
        self.assertNadaPerdido(antes)

    def test_un_estado_renombrado_en_notion_frena(self):
        antes = self.anotar()
        lugar = pagina_lugar('Perú', 'Fui')
        with self.assertRaisesMessage(CommandError, 'hay estados que no conozco: Fui, Hecho'):
            self.sincronizar_paginas([pagina_destino('Perú', 'Hecho')], [lugar], sin_nominatim=True)
        self.assertNadaPerdido(antes)

    def test_sin_nominatim_usa_lo_que_ya_contesto(self):
        Visita.objects.filter(viaje=None, desde_notion=True).delete()
        encontrado = {'lat': '-13', 'lon': '-72', 'addresstype': 'country', 'boundingbox': ['0', '1', '0', '1']}
        (self.carpeta / 'raw' / 'nominatim_cache.json').write_text(json.dumps({'Cusco': encontrado}), encoding='utf-8')
        with mock.patch.object(Localizador, 'region_en', return_value='AR-A'):
            self.sincronizar_paginas([pagina_destino('Cusco', 'Done!')], sin_nominatim=True)
        self.assertEqual(Viaje.objects.get(notion_id='lima').visitas.get().region.codigo, 'AR-A')

    def test_lo_que_no_se_ubica_conserva_lo_que_tenia(self):
        Visita.objects.filter(viaje=None, desde_notion=True).delete()
        antes = self.anotar()
        with mock.patch.object(Nominatim, 'buscar', return_value=None):
            salida = self.sincronizar_paginas([pagina_destino('Lima', 'Done!')])
        self.assertIn('Lima (conserva las visitas que tenía)', salida)
        self.assertNadaPerdido(antes)

    def test_borrar_una_region_con_fotos_no_deja(self):
        Visita.objects.filter(region__codigo='AR-38094').delete()  # que solo quede la foto
        with self.assertRaises(ProtectedError):
            Region.objects.get(codigo='AR-38094').delete()  # es lo que hace el botón Eliminar del admin

    def vincular(self, buscar, **opciones):
        for nombre in ('Aztec', 'Inca Empire', 'Zulu'):
            entidad = EntidadPoliticaHistorica.objects.create(nombre=nombre)
            EntidadEpoca.objects.create(anio=1500, entidad=entidad, lon=0, lat=0, area_km2=1, tono=0)
        with mock.patch.object(vincular_wikidata, 'POR_CONSULTA', 1), mock.patch.object(wikidata, 'buscar', buscar):
            call_command('vincular_wikidata', stdout=io.StringIO(), **opciones)

    def test_rehacer_wikidata_y_quedarse_sin_red(self):
        antes = self.anotar()
        with self.assertRaisesMessage(OSError, 'sin red'):
            self.vincular(mock.Mock(side_effect=[{}, OSError('sin red')]), rehacer=True)
        self.assertNadaPerdido(antes)

    def test_editar_el_json_mientras_se_vincula(self):
        def buscar(nombres, idioma='en'):
            wikidata.escribir(wikidata.leer() | {'Inca Empire': 'Q99'})  # guardo el archivo mientras espera
            return {}
        self.vincular(buscar)
        self.assertEqual(wikidata.leer()['Inca Empire'], 'Q99')
        self.assertIn('Aztec', wikidata.leer())

    def test_el_viaje_de_ejemplo_no_pisa_un_diario_en_uso(self):
        antes = self.anotar()
        with self.assertRaisesMessage(CommandError, 'los pisaría'):
            call_command('cargar_ejemplo', stdout=io.StringIO())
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
