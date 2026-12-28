"""
Controla lo que propuso un agente sobre una persona (skill investigar-personajes) y, con el OK, lo suma a su colección.

Sin --sumar no toca ninguna colección: dice cómo está cada hecho y por qué, y deja en data/raw/para_verificar/ lo que
tiene que leer el verificador. Si ya hay veredictos en data/raw/verificaciones/, los tiene en cuenta. No usa internet:
si falta bajar algún artículo, dice cuáles.

Uso:
    python manage.py revisar_propuesta data/raw/propuestas/leibniz.json
    python manage.py revisar_propuesta data/raw/propuestas/leibniz.json --sumar matematicos
    python manage.py revisar_propuesta data/raw/propuestas/leibniz.json --sumar matematicos --hechos 1 2 5

--sumar pasa los aprobados; con --hechos, solo esos, que pueden ser dudosos. Después hay que correr revisar_colecciones.
"""
from collections import Counter
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from mapa import colecciones, propuestas


class Command(BaseCommand):
    help = 'Controla una propuesta de data/raw/propuestas/ contra sus artículos y la suma a una colección.'

    def add_arguments(self, parser):
        parser.add_argument('archivo', type=Path)
        parser.add_argument('--sumar', metavar='colección', help='Por ejemplo, matematicos.')
        parser.add_argument('--hechos', nargs='+', type=int, metavar='número', help='Con --sumar: cuáles.')

    def handle(self, *args, **opts):
        if opts['hechos'] and not opts['sumar']:
            raise CommandError('--hechos va junto con --sumar.')
        try:
            self.revisar(opts['archivo'], opts['sumar'], opts['hechos'])
        except propuestas.ErrorPropuesta as e:
            raise CommandError(str(e)) from e

    def revisar(self, archivo: Path, coleccion: str | None, numeros: list[int] | None):
        propuesta = propuestas.leer(archivo)
        if faltan := propuestas.sin_bajar(propuesta):
            raise CommandError('Faltan artículos. Bajalos y volvé a correr esto:\n  python manage.py leer_articulo '
                               + ' '.join(f'"{url}"' for url in faltan))
        raw = archivo.resolve().parent.parent
        revisados = propuestas.revisar(propuesta, propuestas.leer_veredictos(raw / 'verificaciones' / archivo.name))

        if coleccion:
            ruta = next((r for r in colecciones.archivos(colecciones.CARPETA) if r.stem == coleccion), None)
            if ruta is None:
                raise CommandError(f'No hay una colección "{coleccion}" en data/colecciones/.')
            elegidos = propuestas.elegir(revisados, numeros)
            propuestas.sumar(propuesta, elegidos, ruta)
            self.stdout.write(self.style.SUCCESS(
                f'{propuesta["persona"]["nombre"]}: {len(elegidos)} hechos sumados a {ruta.name}. '
                'Falta correr revisar_colecciones.'))
            return

        nombres = propuestas.nombres_de_regiones()
        destino = raw / 'para_verificar' / archivo.name
        propuestas.escribir_json(destino, propuestas.para_verificar(propuesta, revisados, nombres))
        self.mostrar(propuesta, revisados, nombres)
        self.stdout.write(f'Para el verificador: {destino}')

    def mostrar(self, propuesta: dict, revisados: list[propuestas.Revisado], nombres: dict[str, str]):
        self.stdout.write(f'{propuesta["persona"]["nombre"]} ({propuesta["clave"]})\n')
        for r in revisados:
            hecho = r.hecho if isinstance(r.hecho, dict) else {}
            anios = '-'.join(str(hecho[campo]) for campo in ('desde', 'hasta') if campo in hecho)
            self.stdout.write(f'\n{r.numero}. {r.resultado.upper()} (código: {r.estado}) · {hecho.get("tipo")} · '
                              f'{anios} · {hecho.get("lugar")} [{nombres.get(r.region, "sin región")}]')
            self.stdout.write(f'   {hecho.get("texto")}')
            self.stdout.write(f'   Cita: «{hecho.get("cita")}»')
            for motivo in r.motivos:
                self.stdout.write(f'   Ojo: {motivo}')
            if r.veredicto:
                self.stdout.write(f'   Verificador: {r.veredicto["veredicto"]}. {r.veredicto["motivo"]}')
                self.stdout.write(f'   Su pasaje: «{r.veredicto["pasaje"]}»')
        cuenta = Counter(r.resultado for r in revisados)
        self.stdout.write('\n' + ' · '.join(f'{estado}: {n}' for estado, n in cuenta.items()))
