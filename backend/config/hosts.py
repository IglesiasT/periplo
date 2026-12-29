"""Los nombres con los que se entra desde otro dispositivo, como se escriben en PERIPLO_HOSTS."""
from urllib.parse import urlsplit


def leer_hosts(texto: str) -> list[str]:
    """'https://Compu.algo.ts.net/, otra' -> ['compu.algo.ts.net', 'otra']: se suele pegar la dirección entera, y Django
    compara solo el nombre."""
    partes = (parte.strip() for parte in texto.split(','))
    nombres = (urlsplit(parte if '//' in parte else f'//{parte}').hostname for parte in partes if parte)
    return [nombre for nombre in nombres if nombre]
