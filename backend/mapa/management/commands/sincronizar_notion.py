"""
Sincroniza la base Destinations de Notion (y su base relacionada Lugares) con Viaje y Visita.

- Cada destino es un Viaje (upsert por notion_id).
- Las visitas creadas por este comando (desde_notion=True) se regeneran en cada corrida;
  las que cargues a mano no se tocan.
- Nunca borra viajes: si un destino desaparece de Notion, solo lo avisa, y el viaje conserva sus visitas.
- Si un destino no se puede ubicar en esta corrida, conserva las visitas que ya tenía.
- Antes de escribir hace un respaldo. Frena sin guardar nada si Notion trae mucho menos que la última vez, si la base
  Lugares llega vacía o si aparece un estado que no conoce (uno renombrado pasaría lo visitado a deseo).
- No toca las marcas (lo corregido a mano en el mapa), pero avisa cuáles contradicen lo que trajo Notion.

Uso:
    python manage.py sincronizar_notion --dry-run    # muestra qué haría, sin guardar
    python manage.py sincronizar_notion
    python manage.py sincronizar_notion --sin-nominatim
    python manage.py sincronizar_notion --forzar     # aunque algo de lo que trae Notion parezca un error
"""
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Q

from mapa.estados import estado_de_visitas, pisa
from mapa.models import Marca, Region, Viaje, Visita
from mapa.notion import ClienteNotion, ErrorNotion, parsear_destino, parsear_lugar
from mapa.respaldos import respaldar_antes_de_notion
from mapa.sincronizacion import planificar_visitas
from mapa.ubicacion import Ubicador

# Perder al menos estas visitas, y más de la mitad de las que había, no parece un cambio hecho en Notion sino una
# respuesta incompleta (la integración perdió acceso a una base, por ejemplo).
PERDIDA_MINIMA = 5


class Command(BaseCommand):
    help = 'Crea y actualiza viajes y visitas a partir de la base Destinations de Notion.'

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Muestra el resultado sin guardar nada.')
        parser.add_argument('--sin-nominatim', action='store_true',
                            help='No consulta Nominatim: usa solo lo que ya contestó otras veces.')
        parser.add_argument('--forzar', action='store_true',
                            help='Guarda aunque algo de lo que trae Notion parezca un error.')

    def handle(self, *args, **opts):
        if not settings.NOTION_DATABASE_ID:
            raise CommandError('Falta NOTION_DATABASE_ID en backend/.env.')
        if not Region.objects.exists():
            raise CommandError('No hay regiones cargadas. Corré antes `python manage.py cargar_regiones`.')

        try:
            cliente = ClienteNotion(settings.NOTION_TOKEN)
            base = cliente.base(settings.NOTION_DATABASE_ID)
            # La base Lugares se descubre a partir de la relación, sin otra variable de entorno.
            lugares_db_id = base['properties']['Lugares']['relation']['database_id']
            destinos = [parsear_destino(p) for p in cliente.filas(settings.NOTION_DATABASE_ID)]
            lugares = [parsear_lugar(p) for p in cliente.filas(lugares_db_id)]
        except ErrorNotion as e:
            raise CommandError(f'Error de Notion: {e}') from e
        self.stdout.write(f'Notion: {len(destinos)} destinos y {len(lugares)} lugares.')

        ubicador = Ubicador(usar_nominatim=not opts['sin_nominatim'])
        try:
            visitas, sin_ubicar = planificar_visitas(destinos, lugares, ubicador)
        except OSError as e:
            raise CommandError(f'No se pudo ubicar todo ({e}). No se guardó nada: probá de nuevo, '
                               'o con --sin-nominatim.') from e

        ids_notion = {d.notion_id for d in destinos}
        ids_ubicados = {v.viaje_notion_id for v in visitas} - {None}
        # Las que se regeneran. Las de un viaje que ya no está en Notion, o que esta vez no se pudo ubicar, no: se
        # perderían sin nada que las reemplace.
        de_notion = Visita.objects.filter(desde_notion=True)
        a_regenerar = de_notion.filter(Q(viaje__isnull=True) | Q(viaje__notion_id__in=ids_ubicados))
        self.frenar_si_parece_un_error(a_regenerar, destinos, lugares, visitas, opts)
        self.conservados = set(de_notion.filter(viaje__notion_id__in=ids_notion - ids_ubicados)
                               .values_list('viaje__nombre', flat=True))
        if not opts['dry_run'] and Viaje.objects.exists():
            self.stdout.write(f'Respaldo: {respaldar_antes_de_notion()}')

        with transaction.atomic():
            viajes = {}
            for destino in destinos:
                viajes[destino.notion_id], _ = Viaje.objects.update_or_create(
                    notion_id=destino.notion_id,
                    defaults={'nombre': destino.nombre, 'estado': destino.estado},
                )

            a_regenerar.delete()
            # Si ya cargaste a mano la misma región en el mismo viaje, se respeta la tuya.
            manuales = set(Visita.objects.values_list('viaje_id', 'region__codigo'))
            region_id = dict(Region.objects.values_list('codigo', 'id'))
            nuevas = []
            for v in visitas:
                viaje = viajes.get(v.viaje_notion_id)
                if (viaje and viaje.id, v.codigo) in manuales:
                    continue
                nuevas.append(Visita(viaje=viaje, region_id=region_id[v.codigo],
                                     realizada=v.realizada, desde_notion=True))
            Visita.objects.bulk_create(nuevas)

            self.reportar(destinos, visitas, sin_ubicar)
            self.reportar_marcas()
            if opts['dry_run']:
                transaction.set_rollback(True)
                self.stdout.write(self.style.WARNING('--dry-run: no se guardó nada.'))
            else:
                self.stdout.write(self.style.SUCCESS(
                    f'{len(viajes)} viajes y {len(nuevas)} visitas sincronizados.'))

    def frenar_si_parece_un_error(self, a_regenerar, destinos, lugares, visitas, opts):
        def falta_mucho(antes: int, faltan: int) -> bool:
            return faltan >= PERDIDA_MINIMA and faltan > antes / 2

        viajes = set(Viaje.objects.exclude(notion_id__isnull=True).values_list('notion_id', flat=True))
        antes, hechas_antes = a_regenerar.count(), a_regenerar.filter(realizada=True).count()
        hechas = sum(v.realizada for v in visitas)
        problemas = []
        if falta_mucho(len(viajes), faltan := len(viajes - {d.notion_id for d in destinos})):
            problemas.append(f'faltan {faltan} de {len(viajes)} viajes')
        if falta_mucho(antes, antes - len(visitas)):
            problemas.append(f'quedarían {len(visitas)} visitas de {antes}')
        elif falta_mucho(hechas_antes, hechas_antes - hechas):
            problemas.append(f'quedarían {hechas} lugares visitados de {hechas_antes}')
        # Si los destinos nombran lugares, o antes había lugares sueltos, la base no puede estar vacía.
        if not lugares and (any(d.lugares_ids for d in destinos) or a_regenerar.filter(viaje__isnull=True).exists()):
            problemas.append('la base Lugares llegó vacía')
        if desconocidos := sorted({x.estado_desconocido for x in [*destinos, *lugares] if x.estado_desconocido}):
            problemas.append(f'hay estados que no conozco: {", ".join(desconocidos)} (si los renombraste, cambialos '
                             'también en mapa/notion.py)')
        if not problemas:
            return
        mensaje = f'Lo que trajo Notion parece un error: {"; ".join(problemas)}.'
        if opts['forzar'] or opts['dry_run']:
            self.stdout.write(self.style.WARNING(mensaje))
            return
        raise CommandError(f'{mensaje} No se guardó nada. Revisá que la integración siga teniendo acceso a '
                           'Destinations y a Lugares; si el cambio es de verdad, repetilo con --forzar.')

    def reportar(self, destinos, visitas, sin_ubicar):
        nombres = dict(Region.objects.values_list('codigo', 'nombre'))
        por_viaje: dict[str | None, list] = {}
        for v in visitas:
            por_viaje.setdefault(v.viaje_notion_id, []).append(v)

        def linea(v):
            marca = 'visitado' if v.realizada else 'deseo'
            return f'    {nombres[v.codigo]} ({v.codigo}) - {marca} <- {v.origen}'

        for destino in destinos:
            self.stdout.write(f'  {destino.nombre} [{destino.estado}]')
            for v in por_viaje.get(destino.notion_id, []):
                self.stdout.write(linea(v))
        if None in por_viaje:
            self.stdout.write('  Lugares sin viaje')
            for v in por_viaje[None]:
                self.stdout.write(linea(v))

        if sin_ubicar:
            self.stdout.write(self.style.WARNING(
                f'Sin ubicar ({len(sin_ubicar)}): agregales Place en Notion o cargalos a mano desde el admin.'))
            for nombre in sin_ubicar:
                conserva = ' (conserva las visitas que tenía)' if nombre in self.conservados else ''
                self.stdout.write(f'  - {nombre}{conserva}')

        ids_notion = {d.notion_id for d in destinos}
        huerfanos = Viaje.objects.exclude(notion_id__isnull=True).exclude(notion_id__in=ids_notion)
        for viaje in huerfanos:
            self.stdout.write(self.style.WARNING(
                f'"{viaje}" ya no está en Notion (no se borró, y conserva sus visitas).'))

    def reportar_marcas(self):
        """Las marcas que esconden algo que dice Notion: puede que Notion haya cambiado y la marca ya no haga falta."""
        de_notion: dict[int, list[bool]] = {}
        for region_id, realizada in Visita.objects.filter(desde_notion=True).values_list('region_id', 'realizada'):
            de_notion.setdefault(region_id, []).append(realizada)
        contradicen = [
            (marca, notion) for marca in Marca.objects.select_related('region')
            if pisa(marca.estado, notion := estado_de_visitas(de_notion.get(marca.region_id, [])))
        ]
        if not contradicen:
            return
        self.stdout.write(self.style.WARNING(
            f'Marcas que contradicen a Notion ({len(contradicen)}): manda la marca. '
            'Sacala desde la ficha si ya no va.'))
        for marca, notion in contradicen:
            self.stdout.write(f'  - {marca.region.nombre}: Notion dice {notion}, tu marca dice '
                              f'"{marca.get_estado_display()}"')
