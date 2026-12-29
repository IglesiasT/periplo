"""Lo que contesta Django cuando falla, si no llega a taparlo pantallas.py: la segunda red."""
from html import escape

from django.core.exceptions import DisallowedHost
from django.views.debug import ExceptionReporter

from .middleware import viene_de_afuera


class ReporteDeErrores(ExceptionReporter):
    """La página de error de desarrollo, con el código y los ajustes, es para esta máquina. A otro dispositivo se le
    dice qué pasó y nada más: los ajustes tienen datos personales. El detalle sale igual en la consola."""

    def get_traceback_html(self):
        mensaje = self.para_otro_dispositivo()
        if mensaje is None:
            return super().get_traceback_html()
        return ('<!doctype html><html lang="es"><meta charset="utf-8">'
                '<meta name="viewport" content="width=device-width, initial-scale=1"><title>Periplo</title>'
                f'<p>{escape(mensaje)}</p></html>')

    def get_traceback_text(self):
        mensaje = self.para_otro_dispositivo()
        return super().get_traceback_text() if mensaje is None else mensaje

    def para_otro_dispositivo(self) -> str | None:
        """Qué contestarle, o None si el pedido es de esta máquina."""
        if self.request is None:
            return None
        try:
            if not viene_de_afuera(self.request):
                return None
        except DisallowedHost:
            nombre = self.request.headers.get('Host', '')
            return (f'Django no conoce el nombre {nombre}. Ponelo en PERIPLO_HOSTS, en backend/.env, y después cortá '
                    'Django con Ctrl+C y volvé a prenderlo: con guardar el archivo no alcanza.')
        return 'Algo falló en Django. El detalle está en su consola, en la compu.'
