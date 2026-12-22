"""
Carga un viaje de ejemplo (Salta, Jujuy y Tucumán) para probar la app sin Notion. Solo con el diario vacío: sus números
son fijos y pisarían a los viajes que ya estén.

Uso:
    python manage.py cargar_ejemplo
"""
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError

from mapa.models import Viaje, Visita


class Command(BaseCommand):
    help = 'Carga un viaje de ejemplo, si el diario está vacío.'

    def handle(self, *args, **opts):
        if Viaje.objects.exists() or Visita.objects.exists():
            raise CommandError('El diario ya tiene viajes o visitas: el de ejemplo los pisaría. No se cargó nada.')
        call_command('loaddata', 'viaje_ejemplo', stdout=self.stdout)
