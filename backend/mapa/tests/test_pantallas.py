"""Nunca se ve una página de error de Django: ni la amarilla de DEBUG, ni el "Not Found" pelado, ni la de DRF."""
from unittest import mock

from django.conf import settings
from django.contrib.staticfiles.handlers import StaticFilesHandler
from django.test import TestCase, override_settings
from django.urls import resolve

from ..management.commands.runserver import Command
from ..pantallas import DETALLES, PANTALLAS

NAVEGADOR = {'HTTP_ACCEPT': 'text/html,application/xhtml+xml,*/*;q=0.8'}
# Lo que solo aparece en las páginas de Django.
DE_DJANGO = ('Traceback', 'DEBUG', 'URLconf', 'Not Found', 'Server Error', 'matches the given', 'REST framework',
             'Forbidden', 'Exception', 'ALLOWED_HOSTS')


class PantallasDeErrorTests(TestCase):
    def setUp(self):
        # Un error que nadie espera, como lo ve quien usa la app: sin que el cliente de los tests lo vuelva a tirar.
        self.client.raise_request_exception = False
        # La app "compilada", esté o no: alcanza con una carpeta que tenga un index.html.
        ajustes = override_settings(APP_DIR=settings.BASE_DIR.parent / 'frontend')
        ajustes.enable()
        self.addCleanup(ajustes.disable)

    def abrir(self, url, metodo='get', **extra):
        return getattr(self.client, metodo)(url, **{**NAVEGADOR, **extra})

    def roto(self):
        return mock.patch('mapa.vistas.regiones.calcular_estados', side_effect=RuntimeError('secreto'))

    def comprobar(self, respuesta, status, pantalla):
        self.assertEqual(respuesta.status_code, status)
        texto = respuesta.content.decode()
        self.assertEqual(texto, PANTALLAS[pantalla])
        for frase in (*DE_DJANGO, 'secreto'):
            self.assertNotIn(frase, texto)

    def test_cada_codigo_tiene_su_pantalla(self):
        self.assertLessEqual({*map(str, DETALLES), 'sin-compilar', 'sin-servidor'}, set(PANTALLAS))

    def test_abierto_en_el_navegador_con_debug_y_sin_debug(self):
        for debug in (True, False):
            with self.subTest(debug=debug), override_settings(DEBUG=debug), \
                    self.assertLogs('django.request', 'WARNING'), self.assertLogs('django.security', 'ERROR'):
                for url in ('/nada', '/api/nada/', '/api/viajes/999/', '/api/regiones/NOPE/', '/media/nada.jpg',
                            '/banderas-historicas/nada.svg', '/static/nada.css', '/assets/nada.js'):
                    with self.subTest(url=url):
                        self.comprobar(self.abrir(url), 404, '404')
                with self.roto():
                    self.comprobar(self.abrir('/api/estados/'), 500, '500')
                self.comprobar(self.abrir('/', HTTP_HOST='malo.example'), 400, '400')
                self.comprobar(self.abrir('/api/estados/', 'post'), 405, '400')
                self.comprobar(self.abrir('/admin/', HTTP_X_FORWARDED_HOST='compu.ejemplo.ts.net'), 403, '403')

    def test_un_error_adentro_de_un_middleware_tambien(self):
        with mock.patch('mapa.middleware.viene_de_afuera', side_effect=RuntimeError('secreto')), \
                override_settings(DEBUG=True), self.assertLogs('django.request', 'ERROR'):
            self.comprobar(self.abrir('/api/estados/'), 500, '500')

    def test_a_la_app_le_contesta_en_json(self):
        with override_settings(DEBUG=True), self.roto(), self.assertLogs('django.request', 'ERROR'):
            respuesta = self.client.get('/api/estados/', HTTP_ACCEPT='*/*')
        self.assertEqual(respuesta.status_code, 500)
        self.assertEqual(respuesta.json(), {'detail': DETALLES[500]})

    def test_no_toca_lo_que_la_api_explica(self):
        respuesta = self.client.post('/api/viajes/', {}, content_type='application/json')
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('nombre', respuesta.json())

    def test_el_detalle_queda_en_la_consola(self):
        with self.roto(), self.assertLogs('django.request', 'ERROR') as consola:
            self.abrir('/api/estados/')
        self.assertIn('RuntimeError: secreto', '\n'.join(consola.output))

    def test_runserver_no_atiende_static_por_su_cuenta(self):
        # El manejador de Django va por fuera de los middlewares: un 404 suyo sería la pantalla amarilla.
        with override_settings(DEBUG=True):
            manejador = Command().get_handler(use_static_handler=True, insecure_serving=False)
        self.assertNotIsInstance(manejador, StaticFilesHandler)

    def test_los_archivos_se_sirven_tambien_sin_debug(self):
        # Los tests corren con DEBUG apagado, que es cuando static() no agrega ninguna URL.
        for ruta in ('/media/foto.jpg', '/banderas-historicas/roma.svg'):
            self.assertIn('document_root', resolve(ruta).kwargs)
        estilos = self.client.get('/static/admin/css/base.css')
        self.assertEqual(estilos.status_code, 200)
        estilos.close()
