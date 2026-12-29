"""
Las pantallas de error de lo que contesta Django: nunca la suya (la amarilla de DEBUG, el "Not Found" pelado ni la de
DRF), esté DEBUG prendido o no. Las escribe `npm run pantallas` en mapa/paginas_error/ (ver
frontend/src/pantallas/generar.tsx). Lo que falló sigue saliendo entero en la consola.
Si fallara esto mismo, queda errores.py: que a otro dispositivo no le llegue el detalle.
"""
from pathlib import Path

from django.http import HttpResponse, JsonResponse

CARPETA = Path(__file__).resolve().parent / 'paginas_error'
# Leídas al arrancar: si falta una se nota ahí, y no recién cuando algo falla.
PANTALLAS = {archivo.stem: archivo.read_text(encoding='utf-8') for archivo in CARPETA.glob('*.html')}

DETALLES = {
    400: 'El servidor no aceptó el pedido. Desde otro dispositivo, su dirección tiene que estar en PERIPLO_HOSTS.',
    403: 'El servidor no dejó pasar este pedido.',
    404: 'No existe.',
    500: 'El servidor falló al responder. El detalle está en su consola, en la compu.',
}


def pantalla(nombre: str, status: int) -> HttpResponse:
    respuesta = HttpResponse(PANTALLAS[nombre], status=status)
    respuesta.es_pantalla = True
    return respuesta


def cual(status: int) -> int:
    """La pantalla de un código que no tiene la suya: la de su familia."""
    return status if status in DETALLES else 500 if status >= 500 else 400


class PantallasDeErrorMiddleware:
    """Va primero en MIDDLEWARE: lo que falla en los demás también llega acá ya convertido en una respuesta."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        respuesta = self.get_response(request)
        # Un error en JSON lo escribió la API para la app, que lo sabe contar.
        if (respuesta.status_code < 400 or getattr(respuesta, 'es_pantalla', False)
                or respuesta.get('Content-Type', '').startswith('application/json')):
            return respuesta
        codigo = cual(respuesta.status_code)
        # Abierto en una pestaña, la pantalla; pedido por la app (o por una imagen, o curl), el motivo en JSON.
        if 'text/html' in request.headers.get('Accept', ''):
            nueva = pantalla(str(codigo), respuesta.status_code)
        else:
            nueva = JsonResponse({'detail': DETALLES[codigo]}, status=respuesta.status_code,
                                 json_dumps_params={'ensure_ascii': False})
        if 'Allow' in respuesta:
            nueva['Allow'] = respuesta['Allow']
        respuesta.close()
        return nueva
