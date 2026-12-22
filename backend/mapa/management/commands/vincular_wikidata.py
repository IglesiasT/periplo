"""
Busca en Wikidata el ítem de cada entidad histórica y lo anota en data/entidades_wikidata.json,
para después traer sus banderas (ver mapa/wikidata.py).

Busca primero por el nombre original en inglés y, lo que no encuentra, por el nombre en castellano.
No toca lo que ya está en el JSON, que se edita a mano (también mientras el comando corre): los dudosos quedan marcados
para revisar. Guarda después de cada lote, así que si se corta se puede volver a correr y sigue donde quedó.

Uso:
    python manage.py vincular_wikidata
    python manage.py vincular_wikidata --rehacer        vuelve a buscar todas, pisando lo escrito a mano
"""
from django.core.management.base import BaseCommand
from django.db.models import Max, Min

from mapa import wikidata
from mapa.models import EntidadEpoca

POR_CONSULTA = 300


class Command(BaseCommand):
    help = 'Vincula las entidades históricas con Wikidata en data/entidades_wikidata.json.'

    def add_arguments(self, parser):
        parser.add_argument('--rehacer', action='store_true', help='Vuelve a buscar también las que ya están.')

    def handle(self, *args, **opts):
        filas = (EntidadEpoca.objects.values('entidad__nombre', 'entidad__nombre_es')
                 .annotate(desde=Min('anio'), hasta=Max('anio'), area=Max('area_km2')))
        entidades = {f['entidad__nombre']: f for f in filas}
        ya_estan = {} if opts['rehacer'] else wikidata.leer()
        faltan = sorted(n for n in entidades if n not in ya_estan)
        self.stdout.write(f'{len(faltan)} entidades para buscar de {len(entidades)}.')

        for i in range(0, len(faltan), POR_CONSULTA):
            lote = faltan[i:i + POR_CONSULTA]
            encontrados = wikidata.buscar(lote, 'en')
            sin_ingles = {entidades[n]['entidad__nombre_es']: n for n in lote
                          if n not in encontrados and entidades[n]['entidad__nombre_es']}
            if sin_ingles:
                for nombre_es, candidatos in wikidata.buscar(list(sin_ingles), 'es').items():
                    encontrados[sin_ingles[nombre_es]] = candidatos
            # Se vuelve a leer: buscar tarda, y mientras tanto se pudo editar. Lo que falta rehacer sigue como estaba.
            correspondencias = wikidata.leer()
            for nombre in lote:
                if nombre in correspondencias and not opts['rehacer']:
                    continue
                e = entidades[nombre]
                correspondencias[nombre] = wikidata.elegir(encontrados.get(nombre, []), e['desde'], e['hasta'])
            wikidata.escribir(correspondencias)
            self.stdout.write(f'  {i + len(lote)}/{len(faltan)}')
        self.resumir(wikidata.leer(), entidades)

    def resumir(self, correspondencias: dict, entidades: dict):
        vinculadas = [n for n, v in correspondencias.items() if isinstance(v, (str, list))]
        dudosas = [n for n, v in correspondencias.items() if isinstance(v, dict)]
        self.stdout.write(self.style.SUCCESS(
            f'{len(vinculadas)} vinculadas, {len(dudosas)} para revisar, '
            f'{len(correspondencias) - len(vinculadas) - len(dudosas)} sin bandera. '
            f'Escrito en {wikidata.CORRESPONDENCIAS.name}.'))
        # Las más grandes sin bandera, por si alguna sí tiene y no se encontró por el nombre.
        sin = sorted((n for n, v in correspondencias.items() if v is None and n in entidades),
                     key=lambda n: -(entidades[n]['area'] or 0))
        if sin:
            self.stdout.write('Las más grandes sin bandera: ' + ', '.join(sin[:40]))
