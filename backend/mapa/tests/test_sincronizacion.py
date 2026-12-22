import io
import tempfile
import urllib.error
from pathlib import Path
from unittest import mock

from django.core.management import CommandError, call_command
from django.test import SimpleTestCase, TestCase, override_settings

from ..models import Marca, Region, Viaje, Visita
from ..notion import ClienteNotion, Destino, ErrorNotion, Lugar, Place, parsear_destino, parsear_lugar
from ..sincronizacion import planificar_visitas
from ..ubicacion import Ubicacion, area_bbox_km2, normalizar


def pagina(notion_id, **props):
    return {'id': notion_id, 'properties': props}


def titulo(texto):
    return {'type': 'title', 'title': [{'plain_text': texto}]}


def opcion(tipo, nombre):
    return {'type': tipo, tipo: {'name': nombre} if nombre else None}


def relacion(*ids):
    return {'type': 'relation', 'relation': [{'id': i} for i in ids]}


def place_prop(lat, lon, nombre=''):
    return {'type': 'place', 'place': {'lat': lat, 'lon': lon, 'name': nombre}}


class ParseoNotionTests(SimpleTestCase):
    def test_destino(self):
        destino = parsear_destino(pagina(
            'd1', Name=titulo('Salta - Jujuy'), Status=opcion('status', 'Done!'),
            Place={'type': 'place', 'place': None}, Lugares=relacion('l1', 'l2'),
        ))
        self.assertEqual(destino, Destino('d1', 'Salta - Jujuy', 'hecho', None, ['l1', 'l2']))

    def test_lugar_con_place_y_estado_vacio(self):
        lugar = parsear_lugar(pagina(
            'l1', Lugar=titulo('Tilcara'), Estado=opcion('select', None),
            Place=place_prop(-23.57, -65.39, 'Tilcara, Argentina'), Viaje=relacion(),
        ))
        self.assertIsNone(lugar.visitado)
        self.assertEqual(lugar.place, Place(-23.57, -65.39, 'Tilcara, Argentina'))

    def test_status_desconocido_cuenta_como_deseo(self):
        destino = parsear_destino(pagina('d1', Name=titulo('X'), Status=opcion('status', 'Nuevo'), Lugares=relacion()))
        self.assertEqual(destino.estado, 'deseo')


class ClienteNotionTests(SimpleTestCase):
    def test_lo_que_falla_en_la_red_es_un_error_de_notion(self):
        for falla in (urllib.error.HTTPError('u', 502, 'Bad Gateway', {}, io.BytesIO(b'<html>')),
                      urllib.error.URLError('sin red'), TimeoutError('tardó')):
            with mock.patch('urllib.request.urlopen', side_effect=falla), self.assertRaises(ErrorNotion):
                ClienteNotion('x').base('destinos')


class UbicadorFalso:
    """Coordenadas: lat < -30 es Buenos Aires, si no Jujuy (o su departamento Tilcara si se pide detalle).
    Nombres: un diccionario fijo."""

    nombres = {'Peru': 'PER', 'Tucuman': 'AR-T'}

    def por_coordenadas(self, lat, lon, detallar=False):
        if lat < -30:
            return Ubicacion('AR-B', 'place')
        return Ubicacion('AR-38084' if detallar else 'AR-Y', 'place')

    def por_nombre(self, nombre):
        codigo = self.nombres.get(nombre)
        return Ubicacion(codigo, 'nombre') if codigo else None


class PlanificarVisitasTests(SimpleTestCase):
    def planificar(self, destinos, lugares):
        visitas, sin_ubicar = planificar_visitas(destinos, lugares, UbicadorFalso())
        return {(v.viaje_notion_id, v.codigo): v.realizada for v in visitas}, sin_ubicar

    def test_lugares_del_mismo_viaje_y_region_se_unifican(self):
        destino = Destino('d1', 'NOA', 'hecho', None, ['l1', 'l2'])
        lugares = [
            Lugar('l1', 'Tilcara', True, Place(-23.5, -65.4, ''), ['d1']),
            Lugar('l2', 'Tilcara pueblo', False, Place(-23.6, -65.4, ''), ['d1']),
        ]
        self.assertEqual(self.planificar([destino], lugares), ({('d1', 'AR-38084'): True}, []))

    def test_los_lugares_bajan_a_departamento_y_los_destinos_no(self):
        con_lugar = Destino('d1', 'NOA', 'hecho', None, ['l1'])
        sin_lugar = Destino('d2', 'Jujuy', 'deseo', Place(-24.2, -65.3, 'Jujuy'))
        lugar = Lugar('l1', 'Tilcara', True, Place(-23.5, -65.4, ''), ['d1'])
        visitas, _ = self.planificar([con_lugar, sin_lugar], [lugar])
        self.assertEqual(visitas, {('d1', 'AR-38084'): True, ('d2', 'AR-Y'): False})

    def test_el_estado_del_lugar_manda_sobre_el_del_destino(self):
        # Destino "In progress" con su lugar "Planeado": es un deseo, no una visita.
        destino = Destino('d1', 'Tucuman', 'en_curso', None, ['l1'])
        lugar = Lugar('l1', 'Tucuman', False, None, ['d1'])
        self.assertEqual(self.planificar([destino], [lugar]), ({('d1', 'AR-T'): False}, []))

    def test_sin_lugares_usa_el_nombre_y_solo_done_es_visitado(self):
        destinos = [Destino('d1', 'Peru', 'deseo', None), Destino('d2', 'Migrate', 'en_curso', None)]
        self.assertEqual(self.planificar(destinos, []), ({('d1', 'PER'): False}, ['Migrate']))

    def test_un_lugar_que_la_api_corto_de_la_relacion_igual_va_a_su_viaje(self):
        # El destino solo nombra al primero; el segundo dice de qué viaje es.
        destino = Destino('d1', 'Argentina', 'hecho', None, ['l1'])
        lugares = [Lugar('l1', 'Tilcara', True, Place(-23.5, -65.4, ''), ['d1']),
                   Lugar('l2', 'Mar del Plata', True, Place(-38.0, -57.5, ''), ['d1'])]
        self.assertEqual(self.planificar([destino], lugares),
                         ({('d1', 'AR-38084'): True, ('d1', 'AR-B'): True}, []))

    def test_lugar_sin_viaje_es_visita_sin_viaje(self):
        lugar = Lugar('l1', 'Mar del Plata', True, Place(-38.0, -57.5, ''), [])
        self.assertEqual(self.planificar([], [lugar]), ({(None, 'AR-B'): True}, []))


class UtilidadesTests(SimpleTestCase):
    def test_normalizar(self):
        self.assertEqual(normalizar('  Perú '), 'peru')
        self.assertEqual(normalizar('Túnez'), normalizar('Tunez'))

    def test_area_bbox(self):
        # 1° x 1° en el ecuador: ~111 km x 111 km
        self.assertAlmostEqual(area_bbox_km2(['0', '1', '0', '1']), 12321, delta=5)


@override_settings(NOTION_DATABASE_ID='destinos', NOTION_TOKEN='x')
class SincronizarNotionTests(TestCase):
    """El comando entero contra una base real: borra y recrea visitas, así que no puede tocar las cargadas a mano."""

    @classmethod
    def setUpTestData(cls):
        cls.peru = Region.objects.create(nivel='pais', codigo='PER', nombre='Perú')
        cls.arg = Region.objects.create(nivel='pais', codigo='ARG', nombre='Argentina')
        cls.tucuman = Region.objects.create(nivel='provincia', codigo='AR-T', nombre='Tucumán', padre=cls.arg)
        cls.jujuy = Region.objects.create(nivel='provincia', codigo='AR-Y', nombre='Jujuy', padre=cls.arg)

    def setUp(self):
        carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(carpeta.cleanup)
        self.respaldos = Path(carpeta.name) / 'respaldos'
        ajustes = override_settings(RESPALDOS_DIR=self.respaldos, MEDIA_ROOT=Path(carpeta.name) / 'media')
        ajustes.enable()
        self.addCleanup(ajustes.disable)

    def sincronizar(self, destinos, **opciones):
        salida = io.StringIO()
        ruta = 'mapa.management.commands.sincronizar_notion'
        with mock.patch(f'{ruta}.ClienteNotion') as cliente, \
                mock.patch(f'{ruta}.Ubicador', return_value=UbicadorFalso()), \
                mock.patch(f'{ruta}.parsear_destino', side_effect=lambda d: d), \
                mock.patch(f'{ruta}.parsear_lugar', side_effect=lambda lugar: lugar):
            base = {'properties': {'Lugares': {'relation': {'database_id': 'lugares'}}}}
            cliente.return_value.base.return_value = base
            cliente.return_value.filas.side_effect = lambda base: destinos if base == 'destinos' else []
            call_command('sincronizar_notion', stdout=salida, **opciones)
        return salida.getvalue()

    def test_crea_los_viajes_y_sus_visitas(self):
        self.sincronizar([Destino('d1', 'Peru', 'hecho', None), Destino('d2', 'Tucuman', 'deseo', None)])
        peru = Visita.objects.get(viaje__notion_id='d1')
        self.assertEqual((peru.region.codigo, peru.realizada, peru.desde_notion), ('PER', True, True))
        tucuman = Visita.objects.get(viaje__notion_id='d2')
        self.assertEqual((tucuman.region.codigo, tucuman.realizada), ('AR-T', False))

    def test_regenera_sus_visitas_y_respeta_las_cargadas_a_mano(self):
        self.sincronizar([Destino('d1', 'Peru', 'hecho', None)])
        viaje = Viaje.objects.get(notion_id='d1')
        a_mano = Visita.objects.create(viaje=viaje, region=self.jujuy, realizada=False)
        sin_viaje = Visita.objects.create(region=self.tucuman)

        # El destino ahora cae en Jujuy: la visita a Perú se va y la de Jujuy sigue siendo la cargada a mano.
        self.sincronizar([Destino('d1', 'Peru', 'hecho', Place(-23.5, -65.4, 'Tilcara'))])

        self.assertFalse(Visita.objects.filter(region=self.peru).exists())
        a_mano.refresh_from_db()
        self.assertEqual((a_mano.realizada, a_mano.desde_notion), (False, False))
        self.assertEqual(Visita.objects.filter(viaje=viaje).count(), 1)
        self.assertTrue(Visita.objects.filter(id=sin_viaje.id).exists())

    def test_actualiza_nombre_y_estado_y_conserva_las_notas(self):
        self.sincronizar([Destino('d1', 'Peru', 'deseo', None)])
        Viaje.objects.filter(notion_id='d1').update(notas='Llevar abrigo')
        self.sincronizar([Destino('d1', 'Peru', 'hecho', None)])
        viaje = Viaje.objects.get(notion_id='d1')
        self.assertEqual((viaje.estado, viaje.notas), ('hecho', 'Llevar abrigo'))

    def test_un_destino_que_desaparece_de_notion_no_se_borra(self):
        self.sincronizar([Destino('d1', 'Peru', 'hecho', None)])
        salida = self.sincronizar([])
        self.assertTrue(Viaje.objects.filter(notion_id='d1').exists())
        self.assertIn('ya no está en Notion', salida)
        # Y sigue pintado: sus visitas no tienen con qué regenerarse.
        self.assertEqual(Visita.objects.get(viaje__notion_id='d1').region, self.peru)

    def test_si_notion_trae_mucho_menos_frena_sin_guardar(self):
        self.sincronizar([Destino(f'd{i}', 'Peru', 'hecho', None) for i in range(6)])
        with self.assertRaisesMessage(CommandError, 'faltan 5 de 6 viajes'):
            self.sincronizar([Destino('d0', 'Tucuman', 'hecho', None)])
        self.assertEqual(Viaje.objects.get(notion_id='d0').nombre, 'Peru')
        self.sincronizar([Destino('d0', 'Tucuman', 'hecho', None)], forzar=True)
        self.assertEqual(Viaje.objects.get(notion_id='d0').nombre, 'Tucuman')

    def test_un_destino_que_no_se_puede_ubicar_conserva_sus_visitas(self):
        self.sincronizar([Destino(f'd{i}', 'Peru', 'hecho', None) for i in range(6)])
        salida = self.sincronizar([Destino(f'd{i}', 'Migrate', 'hecho', None) for i in range(6)])
        self.assertEqual(Visita.objects.filter(region=self.peru, realizada=True).count(), 6)
        self.assertIn('Sin ubicar (6)', salida)

    def test_si_se_pierde_lo_visitado_frena(self):
        self.sincronizar([Destino(f'd{i}', 'Peru', 'hecho', None) for i in range(6)])
        with self.assertRaisesMessage(CommandError, 'quedarían 0 lugares visitados de 6'):
            self.sincronizar([Destino(f'd{i}', 'Peru', 'deseo', None) for i in range(6)])
        self.assertEqual(Visita.objects.filter(realizada=True).count(), 6)

    def test_hace_un_respaldo_antes_de_escribir(self):
        self.sincronizar([Destino('d1', 'Peru', 'hecho', None)])
        self.assertFalse(self.respaldos.exists())  # la primera vez no había nada que perder
        self.sincronizar([Destino('d1', 'Peru', 'hecho', None)], dry_run=True)
        self.assertFalse(self.respaldos.exists())
        self.sincronizar([Destino('d1', 'Peru', 'hecho', None)])
        self.assertEqual(len(list(self.respaldos.glob('periplo-notion-*.zip'))), 1)

    def test_no_toca_las_marcas_y_avisa_las_que_contradicen(self):
        Marca.objects.create(region=self.peru, estado=Marca.Estado.NINGUNO)
        Marca.objects.create(region=self.tucuman, estado=Marca.Estado.VISITADA)  # sobre un deseo: agrega, no avisa
        salida = self.sincronizar([Destino('d1', 'Peru', 'hecho', None), Destino('d2', 'Tucuman', 'deseo', None)])
        self.assertEqual(Marca.objects.count(), 2)
        self.assertIn('Marcas que contradicen a Notion (1)', salida)
        self.assertIn('Perú: Notion dice visitada, tu marca dice "No fui"', salida)

    def test_dry_run_no_guarda_nada(self):
        self.sincronizar([Destino('d1', 'Peru', 'hecho', None)], dry_run=True)
        self.assertFalse(Viaje.objects.exists())
        self.assertFalse(Visita.objects.exists())
