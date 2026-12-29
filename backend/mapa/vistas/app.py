"""La app compilada (`npm run build`), para entrar desde el celular. En la compu la sirve Vite."""
from django.conf import settings
from django.views.decorators.gzip import gzip_page
from django.views.decorators.http import require_safe
from django.views.static import serve

from ..pantallas import pantalla


# Comprimida: las fronteras pesan más de 6 MB y viajan hasta el celular.
@gzip_page
@require_safe
def app(request, archivo='index.html'):
    if not (settings.APP_DIR / 'index.html').exists():
        return pantalla('sin-compilar', status=404)
    respuesta = serve(request, archivo, document_root=settings.APP_DIR)
    # El nombre de lo que está en assets/ cambia con su contenido; lo demás se pregunta cada vez si cambió.
    respuesta['Cache-Control'] = 'public, max-age=31536000, immutable' if archivo.startswith('assets/') else 'no-cache'
    return respuesta
