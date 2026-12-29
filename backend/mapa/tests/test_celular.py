"""Lo que pasa cuando se entra desde otro dispositivo (el celular, por Tailscale): se lee todo y no se escribe nada."""
import gzip
import tempfile
from pathlib import Path
from unittest import mock

from django.test import SimpleTestCase, TestCase, override_settings

from config.hosts import leer_hosts

from ..models import Region, Viaje

CELULAR = 'compu.ejemplo.ts.net'
# Lo que agrega `tailscale serve` a cada pedido.
PROXY = {'HTTP_X_FORWARDED_HOST': CELULAR, 'HTTP_X_FORWARDED_PROTO': 'https'}


@override_settings(HOSTS_LECTURA=[CELULAR], ALLOWED_HOSTS=['localhost', CELULAR])
class DesdeElCelularTests(TestCase):
    def setUp(self):
        Region.objects.create(nivel='pais', codigo='ARG', nombre='Argentina', encuadre=[-73, -55, -53, -21])
        self.viaje = Viaje.objects.create(nombre='Norte')

    def test_se_lee(self):
        respuesta = self.client.get('/api/viajes/', HTTP_HOST=CELULAR, **PROXY)
        self.assertEqual([v['nombre'] for v in respuesta.json()], ['Norte'])

    def test_no_se_escribe_ni_sin_decir_de_donde_viene(self):
        casos = (('post', '/api/viajes/'), ('patch', f'/api/viajes/{self.viaje.id}/'),
                 ('delete', f'/api/viajes/{self.viaje.id}/'), ('put', '/api/regiones/ARG/ficha/'),
                 ('put', '/api/regiones/ARG/marca/'), ('post', '/api/fotos/'))
        for metodo, url in casos:
            # Con Origin, sin Origin y haciéndose pasar por esta máquina.
            for extra in ({'HTTP_HOST': CELULAR, 'HTTP_ORIGIN': f'https://{CELULAR}'}, {'HTTP_HOST': CELULAR},
                          {'HTTP_HOST': 'localhost', 'HTTP_ORIGIN': 'http://localhost', **PROXY}):
                with self.subTest(metodo=metodo, url=url, extra=extra):
                    respuesta = getattr(self.client, metodo)(url, '{}', content_type='application/json', **extra)
                    self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(Viaje.objects.get().nombre, 'Norte')

    def test_el_encuadre_si_porque_no_guarda_nada(self):
        respuesta = self.client.post('/api/encuadre/', '{"codigos": ["ARG"]}', content_type='application/json',
                                     HTTP_HOST=CELULAR, HTTP_ORIGIN=f'https://{CELULAR}', **PROXY)
        self.assertEqual(respuesta.json(), {'limites': [-73, -55, -53, -21]})

    def test_no_se_entra_al_admin(self):
        self.assertEqual(self.client.get('/admin/', HTTP_HOST=CELULAR, **PROXY).status_code, 403)
        self.assertEqual(self.client.get('/admin/', HTTP_HOST='localhost').status_code, 302)

    def test_por_un_nombre_desconocido_no_se_entra(self):
        self.assertEqual(self.client.get('/api/viajes/', HTTP_HOST='malo.example').status_code, 400)

    def test_en_la_compu_se_sigue_escribiendo(self):
        respuesta = self.client.post('/api/viajes/', '{"nombre": "Sur"}', content_type='application/json',
                                     HTTP_HOST='localhost:8000', HTTP_ORIGIN='http://localhost:5173')
        self.assertEqual(respuesta.status_code, 201)


@override_settings(DEBUG=True, HOSTS_LECTURA=[CELULAR], ALLOWED_HOSTS=['localhost', CELULAR])
class ErroresTests(TestCase):
    """La página de error de desarrollo muestra los ajustes, con datos personales: no se ve nunca."""

    def fallar(self, **extra):
        self.client.raise_request_exception = False
        with mock.patch('mapa.vistas.numeros.calcular_logros', side_effect=RuntimeError('se rompió')), \
                self.assertLogs('django.request', 'ERROR') as self.consola:
            return self.client.get('/api/logros/', **extra)

    def test_desde_el_celular_no_se_ve_el_detalle(self):
        for extra in ({}, {'HTTP_ACCEPT': 'application/json'}):
            respuesta = self.fallar(HTTP_HOST=CELULAR, **PROXY, **extra)
            self.assertContains(respuesta, 'El detalle está en su consola', status_code=500)
            self.assertNotContains(respuesta, 'se rompió', status_code=500)
            self.assertLess(len(respuesta.content), 500)

    def test_en_la_compu_tampoco_y_queda_en_la_consola(self):
        self.assertNotContains(self.fallar(HTTP_HOST='localhost'), 'se rompió', status_code=500)
        self.assertIn('RuntimeError: se rompió', '\n'.join(self.consola.output))

    def test_si_falla_la_pantalla_el_celular_igual_no_ve_el_detalle(self):
        with mock.patch('mapa.pantallas.cual', side_effect=RuntimeError('se rompió')):
            for extra in ({}, {'HTTP_ACCEPT': 'text/html'}):
                respuesta = self.fallar(HTTP_HOST=CELULAR, **PROXY, **extra)
                self.assertContains(respuesta, 'El detalle está en su consola', status_code=500)
                self.assertNotContains(respuesta, 'se rompió', status_code=500)

    def test_un_nombre_que_falta_en_el_env_dice_que_hacer(self):
        with self.assertLogs('django.security.DisallowedHost', 'ERROR'):
            respuesta = self.client.get('/', HTTP_HOST='otra.ts.net', HTTP_X_FORWARDED_HOST='otra.ts.net')
        self.assertContains(respuesta, 'PERIPLO_HOSTS', status_code=400)
        self.assertNotContains(respuesta, 'NOTION', status_code=400)


class LeerHostsTests(SimpleTestCase):
    def test_acepta_la_direccion_entera(self):
        for texto in ('compu.algo.ts.net', 'https://compu.algo.ts.net/', ' Compu.Algo.ts.net ',
                      'compu.algo.ts.net:443'):
            self.assertEqual(leer_hosts(texto), ['compu.algo.ts.net'], texto)
        self.assertEqual(leer_hosts('a.ts.net, https://b.ts.net/,'), ['a.ts.net', 'b.ts.net'])
        self.assertEqual(leer_hosts(''), [])


class AppCompiladaTests(TestCase):
    def setUp(self):
        carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(carpeta.cleanup)
        self.dist = Path(carpeta.name) / 'dist'
        (self.dist / 'assets').mkdir(parents=True)
        (self.dist / 'assets' / 'index-abc.mjs').write_text('x' * 500)
        (self.dist / 'index.html').write_text('<title>Periplo</title>')
        (Path(carpeta.name) / 'secreto.txt').write_text('no')
        ajustes = override_settings(APP_DIR=self.dist)
        ajustes.enable()
        self.addCleanup(ajustes.disable)

    def test_sirve_la_app(self):
        inicio = self.client.get('/?region=AR-A')
        self.assertEqual(b''.join(inicio.streaming_content), b'<title>Periplo</title>')
        self.assertEqual(inicio['Cache-Control'], 'no-cache')
        codigo = self.client.get('/assets/index-abc.mjs', HTTP_ACCEPT_ENCODING='gzip')
        self.assertEqual(codigo['Content-Type'], 'text/javascript')
        self.assertEqual(codigo['Content-Encoding'], 'gzip')
        # Leerla entera también cierra el archivo: abierto, Windows no deja borrar la carpeta temporal.
        self.assertEqual(gzip.decompress(b''.join(codigo.streaming_content)), b'x' * 500)
        self.assertIn('immutable', codigo['Cache-Control'])

    def test_no_sirve_nada_de_afuera_de_dist(self):
        for ruta in ('/secreto.txt', '/assets/../../secreto.txt', '/assets/%2e%2e/%2e%2e/secreto.txt', '/assets/no.js'):
            self.assertIn(self.client.get(ruta).status_code, (400, 404), ruta)

    def test_sin_compilar_dice_que_falta(self):
        (self.dist / 'index.html').unlink()
        respuesta = self.client.get('/')
        self.assertContains(respuesta, 'npm run build', status_code=404)
