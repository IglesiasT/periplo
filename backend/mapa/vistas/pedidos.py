from rest_framework.exceptions import ValidationError

# El entero más grande que entra en SQLite: con uno mayor, la consulta falla en vez de no encontrar nada.
ID_MAXIMO = 2**63 - 1


def cuerpo(request) -> dict:
    """Los datos del pedido. Un JSON que no es un objeto (una lista, un número) es un 400 y no un 500."""
    if not hasattr(request.data, 'get'):
        raise ValidationError({'detail': 'El pedido tiene que ser un objeto.'})
    return request.data


def id_de_viaje(valor: str) -> int:
    """El id de un viaje que llega como texto: si no es un número, es un 400 y no un 500."""
    try:
        numero = int(valor)
    except ValueError as e:
        raise ValidationError({'viaje': ['Tiene que ser un número.']}) from e
    if abs(numero) > ID_MAXIMO:
        raise ValidationError({'viaje': ['No existe.']})
    return numero
