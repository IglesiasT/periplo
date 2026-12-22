from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response

from ..conflictos import comprobar
from ..models import FichaRegion, Region
from .pedidos import cuerpo


def datos_ficha(ficha: FichaRegion | None) -> dict | None:
    return None if ficha is None else {'texto': ficha.texto, 'actualizada': ficha.actualizada}


@api_view(['PUT'])
def ficha(request, codigo):
    """Guarda el texto de la ficha ({texto}) y la devuelve. Un texto vacío la borra (204).
    Con `antes`, si la ficha ya no dice eso contesta 409 en vez de pisarla (ver conflictos.py)."""
    region = get_object_or_404(Region, codigo=codigo)
    datos = cuerpo(request)
    texto = datos.get('texto')
    if not isinstance(texto, str):
        return Response({'texto': ['Tiene que ser un texto.']}, status=400)
    actual = FichaRegion.objects.filter(region=region).values_list('texto', flat=True).first() or ''
    antes = {'texto': datos['antes']} if 'antes' in datos else None
    comprobar({'texto': actual}, {'texto': texto}, antes, {'texto': 'la ficha'})
    if not texto.strip():
        FichaRegion.objects.filter(region=region).delete()
        return Response(status=204)
    ficha, _ = FichaRegion.objects.update_or_create(region=region, defaults={'texto': texto})
    return Response(datos_ficha(ficha))


@api_view(['GET'])
def fichas(request):
    """Las regiones con ficha escrita, de la última editada a la primera."""
    return Response([
        {'codigo': f.region.codigo, 'nombre': f.region.nombre, 'actualizada': f.actualizada}
        for f in FichaRegion.objects.select_related('region')
    ])
