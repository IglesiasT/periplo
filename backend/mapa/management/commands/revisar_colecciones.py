"""
Revisa los archivos de data/colecciones/ y completa la región de cada hecho a partir de sus coordenadas, con los mapas
que ya están en el repo: no usa internet ni la base.

Un archivo con errores no se toca. La región se calcula siempre de nuevo: si se corrigen las coordenadas de un hecho,
alcanza con volver a correrlo.

Uso:
    python manage.py revisar_colecciones
"""
import json

from django.core.management.base import BaseCommand, CommandError

from mapa import colecciones
from mapa.geodatos import GEO_DIR
from mapa.ubicacion import Localizador, region_mas_chica


class Command(BaseCommand):
    help = 'Valida data/colecciones/*.json y completa la región de cada hecho.'

    def handle(self, *args, **opts):
        localizador = Localizador(GEO_DIR)
        con_errores = 0
        for ruta in colecciones.archivos(colecciones.CARPETA):
            datos, errores = colecciones.leer(ruta)
            cambios = []
            if not errores:
                for i, hecho in enumerate(datos['hechos'], start=1):
                    region = region_mas_chica(localizador, hecho['lat'], hecho['lon'])
                    if region is None:
                        errores.append(f'hecho {i} ({hecho["lugar"]}): sus coordenadas no caen en ninguna región')
                    elif region != hecho.get('region'):
                        cambios.append(f'{hecho["lugar"]}: {hecho.get("region", "sin región")} → {region}')
                        hecho['region'] = region
            if errores:
                con_errores += 1
                self.stderr.write(self.style.ERROR(f'{ruta.name}: con errores, no se tocó.'))
                for error in errores:
                    self.stderr.write(f'  {error}')
                continue
            if cambios:
                ruta.write_text(json.dumps(datos, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
            self.stdout.write(self.style.SUCCESS(f'{ruta.name}: {len(datos["hechos"])} hechos, bien.'))
            for cambio in cambios:
                self.stdout.write(f'  {cambio}')
        if con_errores:
            raise CommandError(f'Colecciones con errores: {con_errores}. La app las saltea hasta que se corrijan.')
