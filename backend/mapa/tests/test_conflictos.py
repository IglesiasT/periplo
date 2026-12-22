from rest_framework.test import APITestCase

from ..models import FichaRegion, Region, Viaje


class CambioEnOtroLadoTests(APITestCase):
    """Dos pestañas, o un borrador viejo: quien guarda después no pisa lo que no vio."""

    @classmethod
    def setUpTestData(cls):
        cls.jujuy = Region.objects.create(nivel='provincia', codigo='AR-Y', nombre='Jujuy')
        cls.viaje = Viaje.objects.create(nombre='NOA', notas='Una página entera', fecha_inicio='2024-01-10')

    def guardar_ficha(self, **datos):
        return self.client.put('/api/regiones/AR-Y/ficha/', datos, format='json')

    def guardar_viaje(self, **datos):
        return self.client.patch(f'/api/viajes/{self.viaje.id}/', datos, format='json')

    def test_una_ficha_que_cambio_no_se_pisa(self):
        FichaRegion.objects.create(region=self.jujuy, texto='Lo nuevo')
        respuesta = self.guardar_ficha(texto='Lo mío', antes='Lo viejo')
        self.assertEqual(respuesta.status_code, 409)
        self.assertIn('la ficha (ahora: "Lo nuevo")', respuesta.data['detail'])
        self.assertEqual(FichaRegion.objects.get().texto, 'Lo nuevo')

    def test_vaciar_una_ficha_que_cambio_tampoco_la_borra(self):
        FichaRegion.objects.create(region=self.jujuy, texto='Lo nuevo')
        self.assertEqual(self.guardar_ficha(texto='', antes='Lo viejo').status_code, 409)
        self.assertTrue(FichaRegion.objects.exists())

    def test_una_ficha_que_no_cambio_se_guarda(self):
        self.assertEqual(self.guardar_ficha(texto='Uno', antes='').status_code, 200)
        self.assertEqual(self.guardar_ficha(texto='Dos', antes='Uno').status_code, 200)
        # Repetir lo que ya está guardado (un reintento) no pisa nada.
        self.assertEqual(self.guardar_ficha(texto='Dos', antes='Uno').status_code, 200)
        # Sin `antes`, después de confirmar en la app, pisa.
        self.assertEqual(self.guardar_ficha(texto='Tres').status_code, 200)

    def test_en_un_viaje_solo_choca_el_campo_que_se_guarda(self):
        # La fecha la vio bien; las notas no las manda, así que no importa que hayan cambiado.
        respuesta = self.guardar_viaje(fecha_inicio='2024-02-01', antes={'fecha_inicio': '2024-01-10'})
        self.assertEqual(respuesta.status_code, 200)
        respuesta = self.guardar_viaje(notas='Corta', antes={'notas': 'Llevar abrigo'})
        self.assertEqual(respuesta.status_code, 409)
        self.assertIn('las notas (ahora: "Una página entera")', respuesta.data['detail'])
        self.viaje.refresh_from_db()
        self.assertEqual((self.viaje.notas, str(self.viaje.fecha_inicio)), ('Una página entera', '2024-02-01'))

    def test_una_fecha_vacia_se_compara_como_vacia(self):
        self.assertEqual(self.guardar_viaje(fecha_fin='2024-01-20', antes={'fecha_fin': None}).status_code, 200)
        self.assertEqual(self.guardar_viaje(fecha_fin='2024-01-21', antes={'fecha_fin': None}).status_code, 409)

    def test_un_antes_que_no_se_entiende_se_ignora(self):
        self.assertEqual(self.guardar_viaje(notas='x', antes='nada').status_code, 200)
