from django.contrib.staticfiles.management.commands.runserver import Command as RunserverDeDjango


class Command(RunserverDeDjango):
    """El runserver de siempre, pero /static/ pasa por las URLs (ver config/urls.py). El de Django lo atiende antes que
    los middlewares, y un archivo que no existe mostraría la pantalla amarilla (ver mapa/pantallas.py)."""

    def get_handler(self, *args, **options):
        return super().get_handler(*args, **{**options, 'use_static_handler': False})
