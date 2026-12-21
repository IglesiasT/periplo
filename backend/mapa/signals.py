from functools import partial

from django.db import transaction
from django.db.models.signals import post_delete
from django.dispatch import receiver

from .models import Foto


@receiver(post_delete, sender=Foto)
def borrar_archivos_de_foto(sender, instance: Foto, **kwargs):
    """Borrar el registro no borra los archivos del disco. Esta señal corre después de cualquier borrado
    de una Foto, incluido el borrado en cascada al eliminar su viaje.
    Recién cuando el borrado quedó firme: si algo falla después y se deshace, la foto vuelve y necesita su archivo."""
    for archivo in (instance.archivo, instance.miniatura):
        if archivo:
            transaction.on_commit(partial(archivo.storage.delete, archivo.name), robust=True)
