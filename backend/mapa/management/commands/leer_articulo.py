"""
Baja artículos de Wikipedia a data/raw/wikipedia/, para que los lean los agentes de la skill investigar-personajes.

Va de a uno, con una pausa entre pedidos. Lo ya bajado no se vuelve a pedir, así que si se corta alcanza con correrlo
otra vez. Un artículo que no sirve no frena a los demás: se listan al final.

Uso:
    python manage.py leer_articulo https://es.wikipedia.org/wiki/Gottfried_Leibniz https://…
    python manage.py leer_articulo --forzar https://…     # vuelve a pedirlo
"""
from django.core.management.base import BaseCommand, CommandError

from mapa import wikipedia


class Command(BaseCommand):
    help = 'Baja artículos de Wikipedia a data/raw/wikipedia/.'

    def add_arguments(self, parser):
        parser.add_argument('urls', nargs='+', metavar='url')
        parser.add_argument('--forzar', action='store_true', help='Vuelve a pedir lo ya bajado.')

    def handle(self, *args, **opts):
        inservibles = []
        for url in dict.fromkeys(opts['urls']):
            try:
                articulo = wikipedia.leer(url, forzar=opts['forzar'])
            except wikipedia.ArticuloInservible as e:
                inservibles.append(str(e))
                continue
            except wikipedia.ErrorWikipedia as e:
                # Sin internet o con Wikipedia cortando, los que siguen van a fallar igual.
                raise CommandError(f'{e} Lo que se llegó a bajar quedó guardado.') from e
            coordenadas = 'sin coordenadas' if articulo.lat is None else f'{articulo.lat:.3f}, {articulo.lon:.3f}'
            self.stdout.write(self.style.SUCCESS(f'{articulo.titulo} (revisión {articulo.revision})'))
            self.stdout.write(f'  {len(articulo.texto)} caracteres · {coordenadas}\n  {articulo.ruta}')
        if inservibles:
            raise CommandError('No sirven:\n' + '\n'.join(f'  {e}' for e in inservibles))
