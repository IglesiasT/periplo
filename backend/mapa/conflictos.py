"""
Dos pestañas abiertas, o un borrador viejo, no se pisan entre sí: quien guarda manda en `antes` lo que decía cada campo
cuando empezó a escribir. Si ya no dice eso, se contesta 409 y la app pregunta. Sin `antes`, se guarda como siempre.
"""
from rest_framework.exceptions import APIException

LARGO_RECORTE = 200


class CambioEnOtroLado(APIException):
    status_code = 409


def recorte(valor) -> str:
    texto = ' '.join(str(valor or '').split())
    if not texto:
        return 'vacío'
    return f'"{texto[:LARGO_RECORTE]}{"…" if len(texto) > LARGO_RECORTE else ""}"'


def comprobar(actuales: dict, nuevos: dict, antes, nombres: dict[str, str]):
    """`actuales`: lo guardado hoy; `nuevos`: lo que se quiere guardar. Si ya dice lo nuevo, no hay nada que pisar."""
    if not isinstance(antes, dict):
        return
    cambiados = [campo for campo in nombres
                 if campo in nuevos and campo in antes and actuales[campo] not in (antes[campo], nuevos[campo])]
    if cambiados:
        detalle = '; '.join(f'{nombres[campo]} (ahora: {recorte(actuales[campo])})' for campo in cambiados)
        raise CambioEnOtroLado(f'Desde que empezaste a escribir cambió esto: {detalle}.')
