"""
Respaldos en .zip de lo que no se puede regenerar: viajes, visitas, marcas, fichas y fotos. Las regiones y la capa
histórica no van: salen de los comandos de datos. Las regiones se guardan por código, no por id: sirve aunque se
vuelvan a cargar.

Además de `manage.py respaldar`, el servidor hace uno solo si el último es viejo, al arrancar y mientras siga prendido
(ver apps.py), y sincronizar_notion hace otro antes de escribir. Esos llevan otro nombre y son los únicos que se borran
para hacer lugar: un respaldo hecho a mano no se toca nunca.
"""
import io
import itertools
import json
import logging
import os
import threading
import time
import zipfile
from datetime import datetime
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.db import connection, transaction
from django.utils import timezone

logger = logging.getLogger(__name__)

MODELOS = ['mapa.Viaje', 'mapa.Visita', 'mapa.Foto', 'mapa.FichaRegion', 'mapa.Marca']
ARCHIVO_DATOS = 'diario.json'
CARPETA_MEDIA = 'media'
PREFIJO_MANUAL = 'periplo-'
PREFIJO_AUTOMATICO = 'periplo-auto-'
PREFIJO_NOTION = 'periplo-notion-'  # los que hace sincronizar_notion antes de escribir
DIAS_NOTION_A_CONSERVAR = 3
SEGUNDOS_POR_DIA = 86400
# Mirar si hace falta cuesta nada. Más seguido que un día, porque con la compu suspendida la espera puede no correr.
SEGUNDOS_ENTRE_CONTROLES = 6 * 3600


def crear_respaldo(destino: Path, prefijo: str = PREFIJO_MANUAL, ahora: datetime | None = None) -> tuple[Path, int]:
    """Devuelve la ruta del .zip y cuántos archivos de fotos lleva."""
    destino.mkdir(parents=True, exist_ok=True)
    ruta = destino / f'{prefijo}{(ahora or timezone.localtime()):%Y%m%d-%H%M%S}.zip'

    # Dos en el mismo segundo no se pisan.
    for n in itertools.count(2):
        if not ruta.exists():
            break
        ruta = ruta.with_stem(f'{ruta.stem.split("_")[0]}_{n}')

    datos = io.StringIO()
    # En una transacción: se copia modelo por modelo, y algo creado en el medio quedaría a medias (una foto sin viaje).
    with transaction.atomic():
        call_command('dumpdata', *MODELOS, natural_foreign=True, indent=1, stdout=datos)

    media = Path(settings.MEDIA_ROOT)
    archivos = [p for p in media.rglob('*') if p.is_file()] if media.exists() else []
    # Primero con otro nombre: si el servidor se apaga a la mitad, no queda un .zip roto que parezca un respaldo.
    temporal = ruta.with_suffix('.tmp')
    with zipfile.ZipFile(temporal, 'w', zipfile.ZIP_DEFLATED) as respaldo:
        respaldo.writestr(ARCHIVO_DATOS, datos.getvalue())
        for archivo in archivos:
            respaldo.write(archivo, Path(CARPETA_MEDIA) / archivo.relative_to(media))
    os.replace(temporal, ruta)
    return ruta, len(archivos)


def hace_falta(destino: Path, dias: int) -> bool:
    """Cuenta cualquier respaldo, manual o automático: lo que importa es qué tan viejo es el último."""
    fechas = [p.stat().st_mtime for p in destino.glob(f'{PREFIJO_MANUAL}*.zip')]
    return not fechas or time.time() - max(fechas) > dias * SEGUNDOS_POR_DIA


def contenido(ruta: Path) -> tuple[int, int]:
    """Cuántas cosas del diario y cuántos archivos de fotos lleva un respaldo; (0, 0) si no se puede leer."""
    try:
        with zipfile.ZipFile(ruta) as respaldo:
            fotos = sum(nombre.startswith(f'{CARPETA_MEDIA}/') for nombre in respaldo.namelist())
            return len(json.loads(respaldo.read(ARCHIVO_DATOS))), fotos
    except (OSError, KeyError, ValueError, zipfile.BadZipFile):
        return 0, 0


def podar(destino: Path, conservar: int) -> list[Path]:
    """Borra los automáticos más viejos, dejando `conservar`. Uno viejo que lleva más cosas que todos los que quedan no
    se borra: si se perdieron las fotos y nadie lo notó, es el único que las tiene. Devuelve los que borró."""
    automaticos = sorted(destino.glob(f'{PREFIJO_AUTOMATICO}*.zip'), key=lambda p: p.stat().st_mtime, reverse=True)
    if len(automaticos) <= conservar:
        return []
    llevan = [contenido(ruta) for ruta in automaticos[:conservar]]
    borrados = []
    for ruta in automaticos[conservar:]:
        lleva = contenido(ruta)
        if any(lleva[i] > max((otro[i] for otro in llevan), default=0) for i in range(2)):
            llevan.append(lleva)
            continue
        ruta.unlink()
        borrados.append(ruta)
    return borrados


def podar_notion(destino: Path, dias: int = DIAS_NOTION_A_CONSERVAR):
    """Deja el primero de cada uno de los últimos `dias` días con sync, y el último de todos. El primero del día es el
    que importa: si un sync salió mal y se lo repite, los siguientes ya guardan el problema."""
    # El nombre lleva la fecha: periplo-notion-20261221-1030.zip
    por_dia: dict[str, list[Path]] = {}
    for ruta in sorted(destino.glob(f'{PREFIJO_NOTION}*.zip')):
        por_dia.setdefault(ruta.name[len(PREFIJO_NOTION):][:8], []).append(ruta)
    ultimos = sorted(por_dia)[-dias:]
    quedan = {por_dia[dia][0] for dia in ultimos} | {por_dia[dia][-1] for dia in ultimos[-1:]}
    for ruta in {r for rutas in por_dia.values() for r in rutas} - quedan:
        ruta.unlink()


def respaldar_si_hace_falta() -> Path | None:
    """Lo que hace el servidor cada tanto (ver vigilar). Devuelve la ruta del respaldo, si hizo uno."""
    destino = Path(settings.RESPALDOS_DIR)
    if not hace_falta(destino, settings.RESPALDO_CADA_DIAS):
        return None
    ruta, _ = crear_respaldo(destino, PREFIJO_AUTOMATICO)
    podar(destino, settings.RESPALDOS_A_CONSERVAR)
    return ruta


def respaldar_antes_de_notion() -> Path:
    destino = Path(settings.RESPALDOS_DIR)
    ruta, _ = crear_respaldo(destino, PREFIJO_NOTION)
    podar_notion(destino)
    return ruta


def intentar():
    """Un respaldo que falla (disco lleno, una carpeta que ya no está) se avisa en la consola, pero no puede impedir que
    la app ande."""
    try:
        respaldar_si_hace_falta()
    except Exception:
        logger.exception('No se pudo hacer el respaldo automático.')
    finally:
        connection.close()


def vigilar(parar: threading.Event | None = None):
    """Corre en un hilo aparte mientras el servidor esté prendido (ver apps.py), aunque sea por semanas."""
    parar = parar or threading.Event()
    while True:
        intentar()
        if parar.wait(SEGUNDOS_ENTRE_CONTROLES):
            return
