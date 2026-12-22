"""
El contrato entre la API y la app: lo que contesta Django tiene que tener la forma que dice `frontend/src/types.ts`, que
se escribe a mano. Le pide a la API de verdad cada cosa que pide `frontend/src/api.ts`, escribe las respuestas como
TypeScript y las compila: un campo que falta, sobra, cambió de tipo o llega en null sin estar previsto no compila.

No se llama test_*.py porque necesita Node: lo corre verificar.py aparte, y a mano, desde backend/:
    python manage.py test mapa.tests.contrato

Al sumar una función a api.ts hay que sumarla acá: si falta, el test lo dice.
"""
import io
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from django.core.files.uploadedfile import SimpleUploadedFile

from mapa.geodatos import FRONTEND_DIR
from mapa.models import (
    BanderaHistorica,
    EntidadEpoca,
    EntidadPoliticaHistorica,
    Foto,
    Region,
    RegionEpoca,
    Viaje,
    Visita,
)

from .diario import DiarioDePrueba

API_TS = FRONTEND_DIR / 'src' / 'api.ts'
FUNCION = re.compile(r'^export (?:const|function) (\w+)', re.MULTILINE)
# Lo que exporta api.ts y no es un pedido a la API.
NO_SON_PEDIDOS = {'cambioEnOtroLado'}


def imagen() -> SimpleUploadedFile:
    from PIL import Image

    salida = io.BytesIO()
    Image.new('RGB', (20, 20)).save(salida, 'JPEG')
    return SimpleUploadedFile('sin_gps.jpg', salida.getvalue(), content_type='image/jpeg')


def vacios(valor, ruta: str, vistos: dict[str, bool]):
    """Anota en `vistos` si cada lista, objeto o dato opcional llegó alguna vez con algo adentro."""
    if isinstance(valor, dict):
        vistos[ruta] = vistos.get(ruta, False) or bool(valor)
        for clave, hijo in valor.items():
            vacios(hijo, f'{ruta}.{clave}', vistos)
    elif isinstance(valor, list):
        vistos[ruta] = vistos.get(ruta, False) or bool(valor)
        for hijo in valor:
            vacios(hijo, f'{ruta}[]', vistos)
    else:
        vistos[ruta] = vistos.get(ruta, False) or valor is not None


class ContratoTests(DiarioDePrueba):
    maxDiff = None

    def armar(self):
        super().armar()
        jujuy, salta = Region.objects.get(codigo='AR-Y'), Region.objects.get(codigo='AR-A')
        # Un viaje con todo y una foto sin nada: lo opcional tiene que verse de las dos formas.
        Viaje.objects.filter(nombre='Norte').update(fecha_fin='2024-01-20')
        Foto.objects.create(archivo='fotos/suelta.jpg')
        Foto.objects.filter(descripcion='La garganta').update(tomada_en='2024-01-12T10:00:00-03:00')
        Visita.objects.create(viaje=Viaje.objects.get(nombre='Norte'), region=salta, realizada=False)
        # Regiones de hechos de data/colecciones/.
        alemania = Region.objects.create(nivel='pais', codigo='DEU', nombre='Alemania', continente='Europe')
        Region.objects.create(nivel='provincia', codigo='DE-NI', nombre='Baja Sajonia', padre=alemania)
        # Un año con mapa, y otro en que Jujuy cae entre dos y no se sabe la aguada.
        imperio = EntidadPoliticaHistorica.objects.create(nombre='Spanish Empire', nombre_es='Imperio español')
        inca = EntidadPoliticaHistorica.objects.create(nombre='Inca Empire')
        EntidadEpoca.objects.create(anio=1700, entidad=imperio, lon=-65, lat=-24, area_km2=1000, tono=3)
        for region, anio, entidad, porcentaje in (
                (jujuy, 1700, imperio, 100), (jujuy, 1500, inca, 80), (jujuy, 1500, imperio, 20),
                (salta, 1700, imperio, None)):
            RegionEpoca.objects.create(region=region, anio=anio, entidad=entidad, porcentaje_superficie=porcentaje)
        BanderaHistorica.objects.create(entidad=imperio, archivo='x.svg', origen='manual', autor='Alguien',
                                        licencia='CC0', fuente='https://commons.wikimedia.org/x')

    def pedir(self, funcion: str, metodo: str, url: str, datos=None, manda: dict[int, object] | None = None,
              **opciones):
        """Hace el pedido y guarda la respuesta como lo que devuelve esa función de api.ts. `manda`: qué parámetros de
        la función arman el cuerpo, por posición, para comprobar también lo que la app puede mandar."""
        if datos is not None and 'format' not in opciones:
            opciones = {'content_type': 'application/json'}
            datos = json.dumps(datos)
        else:
            opciones.pop('format', None)
        respuesta = getattr(self.client, metodo.lower())(url, datos, **opciones)
        self.assertLess(respuesta.status_code, 300, f'{metodo} {url}: {respuesta.content[:300]}')
        self.respuestas.append((funcion, f'{metodo} {url}', None if respuesta.status_code == 204 else respuesta.json(),
                                respuesta.status_code == 204, manda or {}))
        return None if respuesta.status_code == 204 else respuesta.json()

    def pedir_todo(self):
        self.respuestas = []
        pedir = self.pedir
        pedir('obtenerEstados', 'GET', '/api/estados/')
        pedir('obtenerEstadisticas', 'GET', '/api/estadisticas/')
        pedir('obtenerLogros', 'GET', '/api/logros/')
        pedir('obtenerColecciones', 'GET', '/api/colecciones/')
        pedir('obtenerRepeticion', 'GET', '/api/repeticion/')
        pedir('obtenerAniosHistoricos', 'GET', '/api/historia/')
        for anio in (1500, 1700):
            pedir('obtenerEpoca', 'GET', f'/api/historia/{anio}/')
        for codigo in ('ARG', 'AR-Y', 'AR-A', 'AR-38094', 'PER'):
            pedir('obtenerRegion', 'GET', f'/api/regiones/{codigo}/')
        pedir('listarMarcas', 'GET', '/api/marcas/')
        pedir('listarFichas', 'GET', '/api/fichas/')
        Region.objects.filter(codigo='AR-Y').update(encuadre=[-67.2, -24.6, -64.1, -21.8])
        for codigos in (['AR-Y'], ['NADA']):
            pedir('obtenerEncuadre', 'POST', '/api/encuadre/', {'codigos': codigos}, {0: codigos})
        pedir('listarViajes', 'GET', '/api/viajes/')
        pedir('listarVisitasSueltas', 'GET', '/api/visitas/?viaje=ninguno')
        pedir('listarFotos', 'GET', '/api/fotos/')

        pedir('guardarFicha', 'PUT', '/api/regiones/AR-A/ficha/', {'texto': 'Cafayate', 'antes': ''},
              {1: 'Cafayate', 2: ''})
        pedir('guardarFicha', 'PUT', '/api/regiones/AR-A/ficha/', {'texto': ''}, {1: ''})
        pedir('guardarMarca', 'PUT', '/api/regiones/AR-Y/marca/', {'estado': 'deseo'}, {1: 'deseo'})
        pedir('borrarMarca', 'DELETE', '/api/regiones/AR-Y/marca/')
        nuevo = {'nombre': 'Nuevo', 'estado': 'deseo', 'fecha_inicio': None, 'fecha_fin': None, 'notas': ''}
        viaje = pedir('crearViaje', 'POST', '/api/viajes/', nuevo, {0: nuevo})['id']
        cambio, antes = {'fecha_inicio': '2025-01-01'}, {'fecha_inicio': None}
        pedir('actualizarViaje', 'PATCH', f'/api/viajes/{viaje}/', cambio | {'antes': antes}, {1: cambio, 2: antes})
        visita = {'viaje': viaje, 'region': 'AR-Y', 'realizada': True}
        id_visita = pedir('crearVisita', 'POST', '/api/visitas/', visita, {0: visita})['id']
        cambio = {'realizada': False}
        pedir('actualizarVisita', 'PATCH', f'/api/visitas/{id_visita}/', cambio, {1: cambio})
        pedir('borrarVisita', 'DELETE', f'/api/visitas/{id_visita}/')
        foto = pedir('subirFoto', 'POST', '/api/fotos/', {'viaje': viaje, 'archivo': imagen()}, format='multipart')
        pedir('borrarFoto', 'DELETE', f'/api/fotos/{foto["id"]}/')
        pedir('borrarViaje', 'DELETE', f'/api/viajes/{viaje}/')

    def test_estan_todos_los_pedidos_de_la_app(self):
        self.pedir_todo()
        # Las que arman un pedido son las que llaman a pedir(): las demás no van a la API.
        texto = API_TS.read_text(encoding='utf-8')
        funciones = set(FUNCION.findall(texto)) - {'pedir', 'reintentar'} - NO_SON_PEDIDOS
        self.assertEqual(funciones, {funcion for funcion, *_ in self.respuestas})

    def test_nada_llega_siempre_vacio(self):
        """Una lista vacía o un null compilan con casi cualquier tipo: así no se comprobaría nada."""
        self.pedir_todo()
        vistos: dict[str, bool] = {}
        for funcion, _, respuesta, sin_cuerpo, _ in self.respuestas:
            if not sin_cuerpo:
                vacios(respuesta, funcion, vistos)
        # Las respuestas de escribir traen un solo caso; lo mismo se ve entero en la lista. Y una visita suelta no
        # tiene viaje.
        esperados = ('crear', 'actualizar', 'subir', 'listarVisitasSueltas[].viaje')
        self.assertEqual([r for r, visto in vistos.items() if not visto and not r.startswith(esperados)], [])

    def test_las_respuestas_tienen_la_forma_de_types_ts(self):
        self.pedir_todo()
        lineas = [
            f'import type * as api from {json.dumps(API_TS.as_posix())}',
            'type Funcion = keyof typeof api',
            'type Devuelve<K extends Funcion> =',
            '  (typeof api)[K] extends (...a: never[]) => Promise<infer T> ? T : never',
            'type Recibe<K extends Funcion> = (typeof api)[K] extends (...a: infer A) => unknown ? A : never',
        ]
        quien = {}
        for n, (funcion, pedido, respuesta, sin_cuerpo, manda) in enumerate(self.respuestas):
            for posicion, valor in manda.items():
                lineas.append(f"export const e{n}_{posicion}: Recibe<'{funcion}'>[{posicion}] = "
                              + json.dumps(valor, ensure_ascii=False))
                quien[len(lineas)] = f'{pedido} (lo que se manda)'
            valor = 'undefined' if sin_cuerpo else json.dumps(respuesta, ensure_ascii=False, indent=1)
            primera = len(lineas) + 1
            lineas += f"export const r{n}: Devuelve<'{funcion}'> = {valor}".split('\n')
            quien |= dict.fromkeys(range(primera, len(lineas) + 1), pedido)

        node, tsc = shutil.which('node'), FRONTEND_DIR / 'node_modules' / 'typescript' / 'bin' / 'tsc'
        self.assertTrue(node and tsc.exists(), 'Hacen falta Node y las dependencias del frontend (npm ci).')
        # Dentro de frontend/, para que TypeScript encuentre los tipos de Vite; .tmp está fuera del repo.
        temporal = FRONTEND_DIR / 'node_modules' / '.tmp'
        temporal.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=temporal, prefix='contrato-') as carpeta:
            archivo = Path(carpeta) / 'contrato.ts'
            archivo.write_text('\n'.join(lineas) + '\n', encoding='utf-8')
            config = Path(carpeta) / 'tsconfig.json'
            config.write_text(json.dumps({
                'extends': (FRONTEND_DIR / 'tsconfig.app.json').as_posix(),
                'compilerOptions': {'incremental': False, 'composite': False, 'tsBuildInfoFile': None},
                'include': [archivo.as_posix()]}), encoding='utf-8')
            tsc_corrido = subprocess.run([node, str(tsc), '-p', str(config), '--pretty', 'false'], capture_output=True,
                                         text=True, encoding='utf-8', errors='replace')
        if tsc_corrido.returncode == 0:
            return
        errores = []
        for linea in tsc_corrido.stdout.splitlines():
            if m := re.search(r'contrato\.ts\((\d+),\d+\): error \w+: (.*)', linea):
                errores.append(f'{quien.get(int(m[1]), "?")}: {lineas[int(m[1]) - 1].strip()[:80]}\n    {m[2]}')
            elif not linea.startswith(' ') or not errores:
                errores.append(linea)
            else:
                errores[-1] += f'\n    {linea.strip()}'
        self.fail('La API y frontend/src/types.ts no coinciden:\n' + '\n'.join(errores)[:4000])
