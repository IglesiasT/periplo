import json
import tempfile
from io import StringIO
from pathlib import Path
from unittest import mock

from django.core.management import CommandError, call_command
from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from .. import colecciones
from ..geodatos import GEO_DIR
from ..models import Marca, Region, Visita
from ..ubicacion import Localizador, region_mas_chica

GOTINGA = {
    'persona': 'gauss', 'tipo': 'trabajo', 'desde': 1807, 'hasta': 1855, 'lugar': 'Gotinga', 'lat': 51.534,
    'lon': 9.936, 'region': 'DE-NI', 'texto': 'Dirigió el observatorio.',
    'fuente': 'https://es.wikipedia.org/wiki/Carl_Friedrich_Gauss',
}


def coleccion(*hechos: dict) -> dict:
    return {'nombre': 'Matemáticos', 'personas': {'gauss': {'nombre': 'Gauss'}}, 'hechos': list(hechos)}


class CarpetaTemporal:
    """Reemplaza data/colecciones/ por una carpeta propia del test."""

    def setUp(self):
        temporal = tempfile.TemporaryDirectory()
        self.addCleanup(temporal.cleanup)
        self.carpeta = Path(temporal.name)

    def escribir(self, nombre: str, datos) -> Path:
        ruta = self.carpeta / nombre
        ruta.write_text(datos if isinstance(datos, str) else json.dumps(datos), encoding='utf-8')
        return ruta


class ColeccionesDelRepoTests(SimpleTestCase):
    """Los archivos que están en el repo: se escriben a mano, así que un error de tipeo se frena acá."""

    def test_estan_bien_escritas_y_cada_hecho_cae_en_su_region(self):
        localizador = Localizador(GEO_DIR)
        rutas = colecciones.archivos()
        self.assertTrue(rutas)
        for ruta in rutas:
            datos, errores = colecciones.leer(ruta)
            self.assertEqual(errores, [], ruta.name)
            for hecho in datos['hechos']:
                with self.subTest(archivo=ruta.name, lugar=hecho['lugar'], desde=hecho['desde']):
                    self.assertEqual(hecho.get('region'), region_mas_chica(localizador, hecho['lat'], hecho['lon']))
            sin_hechos = datos['personas'].keys() - {h.get('persona') for h in datos['hechos']}
            self.assertEqual(sin_hechos, set(), ruta.name)


class ValidarTests(SimpleTestCase):
    def test_una_bien_escrita_no_tiene_errores(self):
        sin_persona = {k: v for k, v in GOTINGA.items() if k not in ('persona', 'hasta', 'region')}
        self.assertEqual(colecciones.validar(coleccion(GOTINGA, sin_persona)), [])

    def test_dice_que_hecho_esta_mal_y_por_que(self):
        casos = {
            'tipo': 'nacio', 'persona': 'euler', 'desde': '1807', 'hasta': 1800, 'lat': 151.5, 'lon': float('nan'),
            'lugar': ' ', 'texto': None, 'region': 3,
        }
        for campo, valor in casos.items():
            with self.subTest(campo=campo):
                [error] = colecciones.validar(coleccion(GOTINGA, {**GOTINGA, campo: valor}))
                self.assertIn('hecho 2', error)
                self.assertIn(f'"{campo}"', error)

    def test_campos_que_faltan_o_sobran(self):
        hecho = {k: v for k, v in GOTINGA.items() if k != 'fuente'}
        errores = colecciones.validar(coleccion({**hecho, 'fuentes': 'x'}))
        self.assertEqual(errores, ['hecho 1 (Gotinga): falta "fuente"',
                                   'hecho 1 (Gotinga): "fuentes" no es un campo conocido'])

    def test_la_fuente_es_un_articulo_de_wikipedia(self):
        self.assertTrue(colecciones.es_de_wikipedia('https://de.wikipedia.org/wiki/Breselenz'))
        for url in ('javascript:alert(1)', 'http://es.wikipedia.org/wiki/Gauss', 'https://es.wikipedia.org/wiki/',
                    'https://wikipedia.org.ejemplo.com/wiki/Gauss', 'https://[mal', 'Dunnington', None):
            with self.subTest(url=url):
                self.assertFalse(colecciones.es_de_wikipedia(url))

    def test_formas_que_no_son_una_coleccion(self):
        for datos in ([], {}, {'nombre': 'X', 'personas': [], 'hechos': []}, {'nombre': 'X', 'hechos': {}},
                      {'nombre': 'X', 'personas': {'a': 'Gauss'}, 'hechos': []}, {'nombre': 'X', 'hechos': ['a']}):
            with self.subTest(datos=datos):
                self.assertTrue(colecciones.validar(datos))


class NombreCortoTests(SimpleTestCase):
    def test_el_apellido_salvo_que_se_diga_otro(self):
        self.assertEqual(colecciones.nombre_corto({'nombre': 'Carl Friedrich Gauss'}), 'Gauss')
        self.assertEqual(colecciones.nombre_corto({'nombre': 'Euclides'}), 'Euclides')
        self.assertEqual(colecciones.nombre_corto({'nombre': 'Gabriel García Márquez', 'corto': 'García Márquez'}),
                         'García Márquez')

    def test_un_corto_vacio_es_un_error(self):
        datos = {**coleccion(GOTINGA), 'personas': {'gauss': {'nombre': 'Gauss', 'corto': ' '}}}
        self.assertEqual(colecciones.validar(datos), ['persona "gauss": "corto" tiene que ser un texto'])


class RevisarColeccionesTests(CarpetaTemporal, SimpleTestCase):
    def revisar(self) -> str:
        salida = StringIO()
        with mock.patch.object(colecciones, 'CARPETA', self.carpeta):
            call_command('revisar_colecciones', stdout=salida, stderr=salida)
        return salida.getvalue()

    def test_completa_la_region_y_corrige_la_que_no_coincide(self):
        sin_region = {k: v for k, v in GOTINGA.items() if k != 'region'}
        palermo = {**GOTINGA, 'lugar': 'Palermo', 'lat': -34.588, 'lon': -58.42, 'region': 'DE-NI'}
        ruta = self.escribir('prueba.json', coleccion(sin_region, palermo))
        self.revisar()
        gotinga, palermo = json.loads(ruta.read_text(encoding='utf-8'))['hechos']
        self.assertEqual(gotinga['region'], 'DE-NI')
        self.assertRegex(palermo['region'], r'^AR-02\d{3}$')  # baja hasta la comuna

    def test_un_archivo_con_errores_no_se_toca_y_los_demas_si(self):
        en_el_mar = coleccion({**GOTINGA, 'lat': 0, 'lon': -30, 'region': 'DE-NI'})
        roto = self.escribir('a.json', '{')
        mar = self.escribir('b.json', en_el_mar)
        bien = self.escribir('c.json', coleccion({**GOTINGA, 'region': 'XX'}))
        antes = roto.read_text(), mar.read_text()
        with self.assertRaisesMessage(CommandError, 'con errores: 2'):
            self.revisar()
        self.assertEqual((roto.read_text(), mar.read_text()), antes)
        self.assertEqual(json.loads(bien.read_text())['hechos'][0]['region'], 'DE-NI')


class ColeccionesApiTests(CarpetaTemporal, APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.alemania = Region.objects.create(nivel='pais', codigo='DEU', nombre='Alemania')
        cls.sajonia = Region.objects.create(nivel='provincia', codigo='DE-NI', nombre='Baja Sajonia',
                                            padre=cls.alemania)
        argentina = Region.objects.create(nivel='pais', codigo='ARG', nombre='Argentina')
        cls.caba = Region.objects.create(nivel='provincia', codigo='AR-C', nombre='Buenos Aires', padre=argentina)
        cls.comuna = Region.objects.create(nivel='departamento', codigo='AR-02014', nombre='Comuna 14',
                                           padre=cls.caba)

    def pedir(self):
        with mock.patch.object(colecciones.calcular_colecciones, '__defaults__', (self.carpeta,)):
            return self.client.get('/api/colecciones/').data

    def test_cada_hecho_con_su_persona_y_su_region_del_mas_viejo_al_mas_nuevo(self):
        palermo = {**GOTINGA, 'desde': 1700, 'hasta': 1701, 'lugar': 'Palermo', 'region': 'AR-02014'}
        del palermo['persona']
        self.escribir('matematicos.json', coleccion(GOTINGA, palermo, {**GOTINGA, 'region': 'XX-NADA'}))
        [datos] = self.pedir()
        self.assertEqual((datos['id'], datos['nombre']), ('matematicos', 'Matemáticos'))
        primero, segundo = datos['hechos']
        self.assertEqual((primero['persona'], primero['corto'], primero['ancestros'], primero['region_nombre']),
                         (None, None, ['AR-C', 'ARG'], 'Buenos Aires'))
        self.assertEqual(segundo['corto'], 'Gauss')
        self.assertEqual((segundo['persona'], segundo['region'], segundo['ancestros'], segundo['visitada']),
                         ('Gauss', 'DE-NI', ['DEU'], False))

    def test_estuve_cuenta_la_provincia_y_no_el_pais(self):
        self.escribir('m.json', coleccion(GOTINGA))

        def visitada():
            return self.pedir()[0]['hechos'][0]['visitada']

        Visita.objects.create(region=self.alemania)
        self.assertFalse(visitada())
        visita = Visita.objects.create(region=self.sajonia, realizada=False)
        self.assertFalse(visitada())
        visita.realizada = True
        visita.save()
        self.assertTrue(visitada())
        # La marca le gana a la visita, como en el mapa.
        Marca.objects.create(region=self.sajonia, estado='ninguno')
        self.assertFalse(visitada())

    def test_estuve_en_otro_departamento_de_la_misma_provincia(self):
        self.escribir('m.json', coleccion({**GOTINGA, 'region': 'AR-02014'}))
        otra = Region.objects.create(nivel='departamento', codigo='AR-02001', nombre='Comuna 1', padre=self.caba)
        Visita.objects.create(region=otra)
        self.assertTrue(self.pedir()[0]['hechos'][0]['visitada'])

    def test_una_coleccion_rota_no_se_lleva_a_las_demas(self):
        self.escribir('bien.json', coleccion(GOTINGA))
        self.escribir('mal.json', '{"nombre":')
        with self.assertLogs('mapa.colecciones', 'ERROR') as registro:
            self.assertEqual([c['id'] for c in self.pedir()], ['bien'])
        self.assertIn('mal.json', registro.output[0])

    def test_sin_colecciones(self):
        self.assertEqual(self.pedir(), [])
