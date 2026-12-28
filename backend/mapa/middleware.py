from urllib.parse import urlsplit

from django.conf import settings
from django.http import HttpResponseForbidden, JsonResponse
from django.http.request import split_domain_port

HOSTS_LOCALES = {'localhost', '127.0.0.1', '::1'}
METODOS_SEGUROS = {'GET', 'HEAD', 'OPTIONS'}
# Es POST por el largo de lo que pide, pero no guarda nada (ver vistas/regiones.py).
LECTURAS_POR_POST = {'/api/encuadre/'}


def viene_de_afuera(request) -> bool:
    """Si el pedido entró por otro dispositivo: por uno de los nombres de PERIPLO_HOSTS o a través de un proxy como
    `tailscale serve`, que siempre agrega X-Forwarded-Host. Con el nombre solo no alcanza: lo elige quien pide."""
    host, _ = split_domain_port(request.get_host())
    return host in settings.HOSTS_LECTURA or 'X-Forwarded-Host' in request.headers


class SoloLecturaDesdeAfueraMiddleware:
    """Desde el celular se lee y nada más: ni escribir ni entrar al admin, aunque se arme el pedido a mano."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if viene_de_afuera(request):
            if request.path.startswith('/admin'):
                return HttpResponseForbidden('El admin se usa solo desde la compu.')
            if request.method not in METODOS_SEGUROS and request.path not in LECTURAS_POR_POST:
                return JsonResponse({'detail': 'Desde acá Periplo es de solo lectura: se edita en la compu.'},
                                    status=403)
        return self.get_response(request)


class SoloOrigenLocalMiddleware:
    """La API no tiene usuarios ni CSRF: cualquier página abierta en el navegador podría mandarle un formulario
    mientras el servidor está prendido. Los navegadores avisan de dónde viene cada pedido que escribe (Origin):
    se rechaza si no es de esta máquina. Los pedidos sin Origin (curl, los tests) no vienen de una página ajena."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        origen = request.headers.get('Origin')
        escribe = request.method not in METODOS_SEGUROS and request.path not in LECTURAS_POR_POST
        if escribe and origen and urlsplit(origen).hostname not in HOSTS_LOCALES:
            return JsonResponse({'detail': 'Este pedido viene de otro sitio.'}, status=403)
        return self.get_response(request)
