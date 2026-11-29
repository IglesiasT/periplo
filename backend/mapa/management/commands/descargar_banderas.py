"""
Trae las banderas de las entidades históricas y las guarda en BANDERAS_DIR (fuera del repo) y en
BanderaHistorica. Ver mapa/banderas_historicas.py.

1. Por cada ítem de data/entidades_wikidata.json, sus banderas en Wikidata con sus fechas.
2. De Commons, la licencia, el autor y la imagen en el formato que menos pesa.
3. Las cargadas a mano en data/banderas_manuales/banderas.json.

Lo ya bajado no se vuelve a bajar. Al final lista las entidades vinculadas que quedaron sin
bandera en algún año en que aparecen: son las que conviene buscar a mano.

Uso:
    python manage.py descargar_banderas
    python manage.py descargar_banderas --solo-manuales     sin pedir nada a Wikidata ni a Commons
"""
import time
from collections import defaultdict

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from mapa import banderas_historicas as bh
from mapa import wikidata
from mapa.models import BanderaHistorica, EntidadEpoca, EntidadPoliticaHistorica

QIDS_POR_CONSULTA = 300
TITULOS_POR_PEDIDO = 50
PAUSA_DESCARGA = 0.2  # segundos entre imágenes


class Command(BaseCommand):
    help = 'Descarga las banderas históricas de Wikidata y junta las cargadas a mano.'

    def add_arguments(self, parser):
        parser.add_argument('--solo-manuales', action='store_true',
                            help='Rehace solo las cargadas a mano; deja las de Wikidata como están.')

    def handle(self, *args, **opts):
        carpeta = settings.BANDERAS_DIR
        carpeta.mkdir(parents=True, exist_ok=True)
        entidades = {e.nombre: e for e in EntidadPoliticaHistorica.objects.all()}
        if not entidades:
            raise CommandError('No hay entidades históricas: correr antes cruzar_historia.')

        filas = [] if opts['solo_manuales'] else self.desde_wikidata(entidades, carpeta)
        filas += self.manuales(entidades, carpeta)

        with transaction.atomic():
            origenes = [BanderaHistorica.MANUAL] if opts['solo_manuales'] else [
                BanderaHistorica.MANUAL, BanderaHistorica.WIKIDATA]
            BanderaHistorica.objects.filter(origen__in=origenes).delete()
            BanderaHistorica.objects.bulk_create(filas)

        self.borrar_huerfanos(carpeta)
        self.resumir(carpeta)

    def desde_wikidata(self, entidades: dict, carpeta) -> list[BanderaHistorica]:
        correspondencias = wikidata.leer()
        qids = sorted({qid for v in correspondencias.values() for qid, _, _ in bh.tramos(v)})
        self.stdout.write(f'Buscando las banderas de {len(qids)} ítems en Wikidata…')
        por_qid: dict[str, list[bh.Bandera]] = {}
        for i in range(0, len(qids), QIDS_POR_CONSULTA):
            if i:
                time.sleep(61)  # Wikidata limita a una consulta por minuto
            por_qid.update(bh.buscar_banderas(qids[i:i + QIDS_POR_CONSULTA]))

        por_entidad = {nombre: bh.de_la_entidad(valor, por_qid)
                       for nombre, valor in correspondencias.items() if nombre in entidades}
        titulos = sorted({b.titulo for banderas in por_entidad.values() for b in banderas})
        self.stdout.write(f'{len(titulos)} imágenes en Commons.')

        imagenes: dict[str, bh.Imagen] = {}
        for i in range(0, len(titulos), TITULOS_POR_PEDIDO):
            imagenes.update(bh.buscar_imagenes(titulos[i:i + TITULOS_POR_PEDIDO]))

        archivos: dict[str, str] = {}
        for n, titulo in enumerate(titulos, 1):
            if titulo not in imagenes:
                self.stderr.write(f'  No está en Commons: {titulo}')
                continue
            try:
                archivos[titulo] = bh.guardar_de_commons(titulo, imagenes[titulo], carpeta)
            except Exception as error:  # una imagen rota no frena las demás
                self.stderr.write(f'  No se pudo bajar {titulo}: {error}')
                continue
            if n % 100 == 0:
                self.stdout.write(f'  {n}/{len(titulos)}')
            time.sleep(PAUSA_DESCARGA)

        filas = []
        for nombre, banderas in por_entidad.items():
            for b in banderas:
                if b.titulo in archivos:
                    imagen = imagenes[b.titulo]
                    filas.append(BanderaHistorica(
                        entidad=entidades[nombre], desde=b.desde, hasta=b.hasta, archivo=archivos[b.titulo],
                        origen=BanderaHistorica.WIKIDATA, fuente=imagen.pagina,
                        licencia=imagen.licencia[:100], autor=imagen.autor))
        return filas

    def manuales(self, entidades: dict, carpeta) -> list[BanderaHistorica]:
        filas = []
        for nombre, banderas in bh.leer_manuales().items():
            if nombre not in entidades:
                self.stderr.write(f'  banderas.json: no hay ninguna entidad "{nombre}"')
                continue
            for b in banderas:
                origen = bh.MANUALES_DIR / b['archivo']
                if not origen.exists():
                    self.stderr.write(f'  banderas.json: falta el archivo {b["archivo"]}')
                    continue
                filas.append(BanderaHistorica(
                    entidad=entidades[nombre], desde=b.get('desde'), hasta=b.get('hasta'),
                    archivo=bh.guardar_manual(origen, carpeta), origen=BanderaHistorica.MANUAL,
                    fuente=b.get('fuente', ''), licencia=b.get('licencia', ''), autor=b.get('autor', '')))
        self.stdout.write(f'{len(filas)} banderas cargadas a mano.')
        return filas

    def borrar_huerfanos(self, carpeta):
        usados = set(BanderaHistorica.objects.values_list('archivo', flat=True))
        for archivo in carpeta.iterdir():
            if archivo.is_file() and archivo.name not in usados:
                archivo.unlink()

    def resumir(self, carpeta):
        peso = sum(a.stat().st_size for a in carpeta.iterdir() if a.is_file())
        archivos = sum(1 for a in carpeta.iterdir() if a.is_file())
        self.stdout.write(self.style.SUCCESS(
            f'{BanderaHistorica.objects.count()} banderas de '
            f'{BanderaHistorica.objects.values("entidad").distinct().count()} entidades, '
            f'{archivos} archivos, {peso / 1024 / 1024:.1f} MB en {carpeta}.'))

        # Entidades vinculadas que en algún año en que aparecen no tienen bandera.
        vinculadas = {n for n, v in wikidata.leer().items() if bh.tramos(v)}
        banderas = defaultdict(list)
        for b in BanderaHistorica.objects.select_related('entidad'):
            banderas[b.entidad.nombre].append(b)
        huecos = defaultdict(list)
        for nombre, anio in EntidadEpoca.objects.filter(entidad__nombre__in=vinculadas).values_list(
                'entidad__nombre', 'anio').order_by('anio'):
            if bh.vigente(banderas[nombre], anio) is None:
                huecos[nombre].append(anio)
        if huecos:
            self.stdout.write(f'{len(huecos)} entidades vinculadas sin bandera en algún año:')
            for nombre, anios in sorted(huecos.items()):
                self.stdout.write(f'  {nombre}: {", ".join(map(str, anios))}')
