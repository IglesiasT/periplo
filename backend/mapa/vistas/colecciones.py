from rest_framework.decorators import api_view
from rest_framework.response import Response

from ..colecciones import calcular_colecciones


@api_view(['GET'])
def colecciones(request):
    """Los personajes y hechos de cada colección, con su región y si estuve ahí (ver mapa/colecciones.py)."""
    return Response(calcular_colecciones())
