import io
import json
import os
import zipfile
from datetime import datetime, timedelta
from unittest import mock

from django.core.management import CommandError, call_command
from django.db import connection

from .. import respaldos
from ..models import FichaRegion, Foto, Marca, Viaje, Visita
from .diario import DiarioDePrueba


class RestaurarTests(DiarioDePrueba):
    def respaldar(self):
        return respaldos.crear_respaldo(self.carpeta / 'afuera')[0]

    def restaurar(self, ruta, **opciones):
        salida = io.StringIO()
        call_command('restaurar', ruta, stdout=salida, **opciones)
        return salida.getvalue()

    def vaciar(self):
        for modelo in (Foto, Visita, Viaje, FichaRegion, Marca):
            modelo.objects.all().delete()

    def cambiar(self, ruta, cambio):
        """Reescribe el diario.json del respaldo."""
        with zipfile.ZipFile(ruta) as z:
            datos, media = json.loads(z.read('diario.json')), {n: z.read(n) for n in z.namelist() if n != 'diario.json'}
        with zipfile.ZipFile(ruta, 'w') as z:
            z.writestr('diario.json', json.dumps(cambio(datos) or datos))
            for nombre, contenido in media.items():
                z.writestr(nombre, contenido)

    def test_devuelve_todo_con_sus_fotos(self):
        antes = self.anotar()
        ruta = self.respaldar()
        self.vaciar()
        self.assertTrue(any(p.startswith('archivo') for p in self.perdidas(antes)))
        self.restaurar(ruta)
        self.assertNadaPerdido(antes)

    def test_con_el_diario_en_uso_no_toca_nada_sin_confirmar(self):
        ruta = self.respaldar()
        Viaje.objects.filter(nombre='Norte').update(notas='Lo nuevo')
        antes = self.anotar()
        with self.assertRaisesMessage(CommandError, '--reemplazar'):
            self.restaurar(ruta)
        self.assertNadaPerdido(antes)

    def test_reemplazar_vuelve_atras_y_respalda_lo_de_ahora(self):
        antes = self.anotar()
        ruta = self.respaldar()
        Viaje.objects.filter(nombre='Norte').update(notas='Lo nuevo')
        Viaje.objects.create(nombre='Posterior')
        despues = self.anotar()
        self.restaurar(ruta, reemplazar=True)
        self.assertEqual(self.anotar(), antes)
        # Y lo de ahora se puede recuperar con el respaldo que hizo solo.
        self.restaurar(next((self.carpeta / 'respaldos_dir').glob('*.zip')), reemplazar=True)
        self.assertNadaPerdido(despues)

    def test_uno_de_una_version_anterior(self):
        antes = self.anotar()
        ruta = self.respaldar()

        def con_campo_viejo(datos):
            for d in datos:
                if d['model'] == 'mapa.visita':
                    d['fields']['tipo_presencia'] = 'estadia'  # existía hasta la migración 0013
        self.cambiar(ruta, con_campo_viejo)
        self.vaciar()
        self.restaurar(ruta)
        self.assertNadaPerdido(antes)

    def test_una_region_que_ya_no_existe_no_frena_el_resto(self):
        antes = self.anotar()
        ruta = self.respaldar()
        self.cambiar(ruta, lambda datos: datos + [
            {'model': 'mapa.ficharegion', 'pk': 99, 'fields': {
                'region': ['AR-99999'], 'texto': 'Algo', 'creada': '2026-01-01T00:00:00Z',
                'actualizada': '2026-01-01T00:00:00Z'}}])
        self.vaciar()
        salida = self.restaurar(ruta)
        self.assertNadaPerdido(antes)
        self.assertIn('ficha de región de AR-99999: Algo', salida)

    def test_un_zip_roto_o_que_no_carga_no_toca_nada(self):
        antes = self.anotar()
        roto = self.carpeta / 'roto.zip'
        roto.write_bytes(self.respaldar().read_bytes()[:200])
        repetido = self.respaldar()
        self.cambiar(repetido, lambda datos: datos + [d | {'pk': 77} for d in datos if d['model'] == 'mapa.marca'])
        for ruta in (roto, repetido):
            with self.assertRaises(CommandError):
                self.restaurar(ruta, reemplazar=True)
            self.assertNadaPerdido(antes)


class ConservarTests(DiarioDePrueba):
    def test_dos_en_el_mismo_segundo_no_se_pisan(self):
        ahora = datetime(2026, 12, 21, 10)
        rutas = {respaldos.crear_respaldo(self.carpeta / 'r', ahora=ahora)[0] for _ in range(3)}
        self.assertEqual(len(rutas), 3)
        self.assertTrue(all(zipfile.is_zipfile(r) for r in rutas))

    def test_se_copia_en_una_sola_transaccion(self):
        dentro = []
        def dumpdata(*args, **opciones):
            dentro.append(connection.in_atomic_block)
        with mock.patch('mapa.respaldos.call_command', dumpdata):
            respaldos.crear_respaldo(self.carpeta / 'r')
        self.assertEqual(dentro, [True])

    def test_repetir_el_sync_no_se_lleva_el_respaldo_de_antes_del_problema(self):
        destino = self.carpeta / 'respaldos_dir'
        for dia in range(18, 22):
            for minuto in range(4):
                with mock.patch('mapa.respaldos.timezone.localtime', return_value=datetime(2026, 12, dia, 10, minuto)):
                    respaldos.respaldar_antes_de_notion()
        self.assertEqual(sorted(p.name for p in destino.glob('*.zip')), [
            'periplo-notion-20261219-100000.zip', 'periplo-notion-20261220-100000.zip',
            'periplo-notion-20261221-100000.zip', 'periplo-notion-20261221-100300.zip'])

    def test_no_se_borra_el_ultimo_que_tiene_las_fotos(self):
        destino, inicio = self.carpeta / 'r', datetime(2026, 1, 1)
        for semana in range(12):
            ruta, _ = respaldos.crear_respaldo(
                destino, respaldos.PREFIJO_AUTOMATICO, inicio + timedelta(weeks=semana))
            momento = (inicio + timedelta(weeks=semana)).timestamp()
            os.utime(ruta, (momento, momento))
            respaldos.podar(destino, 8)
            if semana == 1:
                for foto in (self.carpeta / 'media_root').rglob('*.jpg'):
                    foto.unlink()
        quedan = list(destino.glob('*.zip'))
        self.assertEqual(sum(respaldos.contenido(r)[1] > 0 for r in quedan), 1)
        self.assertEqual(len(quedan), 9)
