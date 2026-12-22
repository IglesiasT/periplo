import io
import tempfile
from email.message import Message
from pathlib import Path
from unittest import mock

from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from ..geodatos import ErrorGeodatos, descargar
from ..models import Region, Visita


class PedidosMalArmadosTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.jujuy = Region.objects.create(nivel='provincia', codigo='AR-Y', nombre='Jujuy')

    def test_un_cuerpo_que_no_es_un_objeto_es_un_400(self):
        for cuerpo in ([], 'texto', 5):
            for metodo, url in (('put', '/api/regiones/AR-Y/ficha/'), ('put', '/api/regiones/AR-Y/marca/'),
                                ('post', '/api/encuadre/'), ('post', '/api/viajes/')):
                with self.subTest(url=url, cuerpo=cuerpo):
                    respuesta = getattr(self.client, metodo)(url, cuerpo, format='json')
                    self.assertEqual(respuesta.status_code, 400, respuesta.data)

    def test_un_viaje_con_un_numero_enorme_es_un_400(self):
        for url in ('/api/visitas/?viaje=', '/api/fotos/?viaje='):
            self.assertEqual(self.client.get(url + '9' * 30).status_code, 400)

    def test_un_lugar_suelto_no_se_repite(self):
        def sumar():
            return self.client.post('/api/visitas/', {'viaje': None, 'region': 'AR-Y'}, format='json')
        primera = sumar()
        self.assertEqual(primera.status_code, 201)
        self.assertEqual(sumar().status_code, 400)
        self.assertEqual(Visita.objects.count(), 1)
        # Cambiar la que ya está no choca consigo misma.
        url = f'/api/visitas/{primera.data["id"]}/'
        self.assertEqual(self.client.patch(url, {'realizada': False}, format='json').status_code, 200)


class DescargarTests(SimpleTestCase):
    def bajar(self, destino, contenido, largo):
        respuesta = io.BytesIO(contenido)
        respuesta.headers = Message()
        respuesta.headers['Content-Length'] = str(largo)
        with mock.patch('urllib.request.urlopen', return_value=respuesta):
            return descargar('https://ejemplo/x.zip', destino)

    def test_una_descarga_cortada_no_queda_como_buena(self):
        with tempfile.TemporaryDirectory() as carpeta:
            destino = Path(carpeta) / 'x.zip'
            with self.assertRaisesMessage(ErrorGeodatos, 'se cortó'):
                self.bajar(destino, b'la mitad', 100)
            self.assertEqual(list(Path(carpeta).iterdir()), [])
            self.assertTrue(self.bajar(destino, b'entero', 6))
            self.assertFalse(self.bajar(destino, b'otro', 4))  # ya está
            self.assertEqual(destino.read_bytes(), b'entero')
