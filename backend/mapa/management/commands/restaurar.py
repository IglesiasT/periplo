"""
Devuelve el diario a como estaba en un respaldo: viajes, visitas, marcas, fichas y fotos. Lo que haya ahora se reemplaza
entero, así que con el diario en uso pide --reemplazar, y antes hace un respaldo de lo actual.

Sirve aunque el respaldo sea de una versión anterior de la app (lo que ya no se usa se ignora) o de otra computadora: lo
de una región que ya no existe no frena el resto, se lista al final.

Uso:
    python manage.py restaurar D:/respaldos/periplo-20261221-103000.zip
    python manage.py restaurar <archivo.zip> --reemplazar
"""
import json
import os
import tempfile
import zipfile
from pathlib import Path

from django.apps import apps
from django.conf import settings
from django.core import serializers
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError, transaction

from mapa.models import Foto, Region
from mapa.respaldos import ARCHIVO_DATOS, CARPETA_MEDIA, MODELOS, crear_respaldo

# Para borrar lo actual: primero lo que depende de otra cosa.
ORDEN_BORRADO = ['mapa.Foto', 'mapa.Visita', 'mapa.FichaRegion', 'mapa.Marca', 'mapa.Viaje']


class Command(BaseCommand):
    help = 'Devuelve viajes, visitas, marcas, fichas y fotos a como estaban en un respaldo.'

    def add_arguments(self, parser):
        parser.add_argument('respaldo', type=Path, help='El .zip que hizo `respaldar`, el servidor o el sync.')
        parser.add_argument('--reemplazar', action='store_true',
                            help='Reemplaza el diario actual, después de respaldarlo.')

    def handle(self, *args, **opts):
        if not Region.objects.exists():
            raise CommandError('No hay regiones cargadas. Corré antes `python manage.py cargar_regiones`.')
        en_uso = any(apps.get_model(m).objects.exists() for m in MODELOS)
        if en_uso and not opts['reemplazar']:
            raise CommandError('El diario tiene cosas cargadas, y restaurar las reemplaza todas por las del respaldo. '
                               'Si es lo que querés, repetilo con --reemplazar: antes se respalda lo actual.')

        media = Path(settings.MEDIA_ROOT)
        media.parent.mkdir(parents=True, exist_ok=True)
        # Todo se lee antes de tocar nada: un .zip cortado no deja el diario a medias.
        with tempfile.TemporaryDirectory(dir=media.parent, prefix='restaurando-') as carpeta:
            try:
                with zipfile.ZipFile(opts['respaldo']) as respaldo:
                    datos = json.loads(respaldo.read(ARCHIVO_DATOS))
                    respaldo.extractall(carpeta, [n for n in respaldo.namelist() if n.startswith(f'{CARPETA_MEDIA}/')])
            except (OSError, KeyError, ValueError, zipfile.BadZipFile) as e:
                raise CommandError(f'No se pudo leer {opts["respaldo"]} ({e}). No se tocó nada.') from e
            datos, sin_lugar = self.separar(datos)
            if en_uso:
                self.stdout.write(f'Respaldo de lo actual: {crear_respaldo(Path(settings.RESPALDOS_DIR))[0]}')
            self.reemplazar(datos)
            fotos = self.traer_fotos(Path(carpeta) / CARPETA_MEDIA, media)

        self.stdout.write(self.style.SUCCESS(f'Restaurado: {len(datos)} cosas del diario y {fotos} archivos de fotos.'))
        if sin_lugar:
            self.stdout.write(self.style.WARNING(
                f'{len(sin_lugar)} no entraron porque su región ya no existe. Siguen en el .zip:'))
            for linea in sin_lugar:
                self.stdout.write(f'  - {linea}')

    def separar(self, datos: list[dict]) -> tuple[list[dict], list[str]]:
        """Lo que se puede cargar, y lo que quedó sin región. Una foto entra igual, solo que sin región."""
        regiones = set(Region.objects.values_list('codigo', flat=True))
        entran, sin_lugar = [], []
        for objeto in datos:
            campos = objeto['fields']
            codigo = (campos.get('region') or [None])[0]
            if codigo is None or codigo in regiones:
                entran.append(objeto)
                continue
            tipo = apps.get_model(objeto['model'])._meta.verbose_name
            que = campos.get('texto') or campos.get('estado') or campos.get('archivo') or ''
            sin_lugar.append(f'{tipo} de {codigo}: {que}'.rstrip(': ')[:200])
            if objeto['model'] == 'mapa.foto':
                entran.append(objeto | {'fields': campos | {'region': None}})
        return entran, sin_lugar

    def reemplazar(self, datos: list[dict]):
        try:
            with transaction.atomic():
                for modelo in ORDEN_BORRADO:
                    filas = apps.get_model(modelo).objects.all()
                    # Sin señales: la que borra los archivos de una foto se llevaría los que se acaban de restaurar.
                    filas._raw_delete(filas.db)
                for objeto in serializers.deserialize('python', datos, ignorenonexistent=True):
                    objeto.save()
        except (serializers.base.DeserializationError, IntegrityError) as e:
            raise CommandError(f'El respaldo no se pudo cargar ({e}). El diario quedó como estaba.') from e

    def traer_fotos(self, origen: Path, media: Path) -> int:
        archivos = [p for p in origen.rglob('*') if p.is_file()] if origen.exists() else []
        for archivo in archivos:
            destino = media / archivo.relative_to(origen)
            destino.parent.mkdir(parents=True, exist_ok=True)
            os.replace(archivo, destino)
        for foto in Foto.objects.all():
            if not Path(foto.archivo.path).exists():
                self.stdout.write(self.style.WARNING(
                    f'Falta el archivo {foto.archivo.name}: no estaba en el respaldo.'))
        return len(archivos)
