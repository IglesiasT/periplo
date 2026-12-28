"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path, re_path

from mapa.vistas.app import app

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('mapa.urls')),
]

# En desarrollo Django sirve las fotos subidas (en producción lo haría el servidor web).
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
urlpatterns += static(settings.BANDERAS_URL, document_root=settings.BANDERAS_DIR)

# La app compilada, para entrar desde el celular. En la compu se sigue usando la de Vite (localhost:5173). Solo lo que
# hay en dist/, para que lo demás (/admin sin la barra, por ejemplo) lo siga resolviendo Django.
urlpatterns += [
    path('', app, name='app'),
    re_path(r'^(?P<archivo>(?:assets|geo|banderas)/.+|[\w-]+\.\w+)$', app),
]
