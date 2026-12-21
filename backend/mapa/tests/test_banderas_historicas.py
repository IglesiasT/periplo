import io
import json
import tempfile
from pathlib import Path

from django.test import SimpleTestCase
from PIL import Image

from .. import banderas_historicas as bh
from .. import wikidata
from ..banderas_historicas import Bandera


def fila(qid, titulo, desde=None, hasta=None):
    f = {'item': {'value': f'http://www.wikidata.org/entity/{qid}'},
         'imagen': {'value': 'http://commons.wikimedia.org/wiki/Special:FilePath/' + titulo.replace(' ', '%20')}}
    if desde:
        f['desde'] = {'value': f'{desde}-01-01T00:00:00Z'}
    if hasta:
        f['hasta'] = {'value': f'{hasta}-01-01T00:00:00Z'}
    return f


class VigenteTests(SimpleTestCase):
    def test_la_que_cubre_el_anio_y_la_mas_especifica(self):
        larga = Bandera(1700, 1900, 'larga.svg')
        corta = Bandera(1785, 1873, 'corta.svg')
        sin_fecha = Bandera(None, None, 'siempre.svg')
        self.assertEqual(bh.vigente([larga, corta], 1800), corta)
        self.assertEqual(bh.vigente([larga, corta], 1880), larga)
        self.assertIsNone(bh.vigente([larga, corta], 1650))
        self.assertEqual(bh.vigente([sin_fecha, larga], 1800), larga)
        self.assertEqual(bh.vigente([sin_fecha], 1500), sin_fecha)

    def test_la_cargada_a_mano_gana(self):
        wikidata = Bandera(1850, None, 'w.svg')
        manual = Bandera(None, None, archivo='m.svg', origen='manual')
        self.assertEqual(bh.vigente([wikidata, manual], 1900), manual)


class TramosTests(SimpleTestCase):
    def test_tramos_del_json(self):
        self.assertEqual(bh.tramos('Q29'), [('Q29', None, None)])
        self.assertEqual(bh.tramos([{'qid': 'Q1', 'hasta': 1805}, {'qid': 'Q2', 'desde': 1806}]),
                         [('Q1', None, 1805), ('Q2', 1806, None)])
        self.assertEqual(bh.tramos(None), [])
        self.assertEqual(bh.tramos({'revisar': ['Q1 · …']}), [])

    def test_recortar_al_tramo(self):
        self.assertEqual(bh.recortar(Bandera(1700, 1900, 'a'), None, 1805), Bandera(1700, 1805, 'a'))
        self.assertEqual(bh.recortar(Bandera(None, None, 'a'), 1806, None), Bandera(1806, None, 'a'))
        self.assertIsNone(bh.recortar(Bandera(1900, None, 'a'), None, 1805))

    def test_de_la_entidad_junta_los_items_de_cada_tramo(self):
        por_qid = {'Q1': [Bandera(1623, 1805, 'electorado.svg')], 'Q2': [Bandera(1806, 1918, 'reino.svg')]}
        valor = [{'qid': 'Q1', 'hasta': 1805}, {'qid': 'Q2', 'desde': 1806}]
        self.assertEqual([b.titulo for b in bh.de_la_entidad(valor, por_qid)], ['electorado.svg', 'reino.svg'])


class WikidataTests(SimpleTestCase):
    def test_agrupar_descarta_inventadas_y_sin_fecha_si_hay_con_fecha(self):
        filas = [fila('Q29', 'Flag of Spain.svg', 1981),
                 fila('Q29', 'Flag of Spain (1873–1874).svg'),
                 fila('Q12560', 'Fictitious Ottoman flag 1.svg', 1299, 1453),
                 fila('Q12560', 'Flag of the Ottoman Empire (1844–1922).svg', 1844, 1922),
                 fila('Q5', 'Flag of Somewhere.svg')]
        por_qid = bh.agrupar_banderas(filas)
        self.assertEqual(por_qid['Q29'], [Bandera(1981, None, 'Flag of Spain.svg')])
        self.assertEqual([b.titulo for b in por_qid['Q12560']], ['Flag of the Ottoman Empire (1844–1922).svg'])
        self.assertEqual(por_qid['Q5'], [Bandera(None, None, 'Flag of Somewhere.svg')])

    def test_leer_imagenes_de_commons(self):
        respuesta = {'query': {
            'normalized': [{'from': 'File:Flag of Spain.svg', 'to': 'File:Flag of Spain.svg'},
                           {'from': 'File:flag_of_x.svg', 'to': 'File:Flag of x.svg'}],
            'pages': {
                '1': {'title': 'File:Flag of x.svg', 'imageinfo': [{
                    'url': 'https://upload/x.svg', 'thumburl': 'https://upload/250px-x.png', 'size': 212066,
                    'descriptionurl': 'https://commons/File:x.svg',
                    'extmetadata': {'LicenseShortName': {'value': 'Public domain'},
                                    'Artist': {'value': '<a href="/u">Alguien</a>\n'}}}]},
                '-1': {'title': 'File:Falta.svg', 'missing': ''}}}}
        imagenes = bh.leer_imagenes(respuesta)
        self.assertEqual(list(imagenes), ['flag_of_x.svg'])
        self.assertEqual(imagenes['flag_of_x.svg'].autor, 'Alguien')
        self.assertEqual(imagenes['flag_of_x.svg'].licencia, 'Public domain')


    def test_limpiar_autor_saca_las_plantillas_de_commons(self):
        self.assertEqual(bh.limpiar_autor('No machine-readable author provided. Fornax assumed '
                                          '(based on copyright claims).'), 'Fornax')
        self.assertEqual(bh.limpiar_autor('Sodacan This W3C-unspecified vector image was created with '
                                          '<a href="x">Inkscape</a> .'), 'Sodacan')
        self.assertEqual(bh.limpiar_autor('Various The SVG code is valid. This vector image was created '
                                          'with a text editor.'), 'Various')


class ArchivosTests(SimpleTestCase):
    def test_a_webp_respeta_la_proporcion(self):
        png = io.BytesIO()
        Image.new('RGB', (300, 200), 'red').save(png, 'PNG')
        with Image.open(io.BytesIO(bh.a_webp(png.getvalue()))) as webp:
            self.assertEqual(webp.format, 'WEBP')
            self.assertEqual(webp.size, (96, 64))

    def test_nombre_sin_caracteres_raros(self):
        nombre = bh.nombre_archivo('Abenaki / Abénaquis?', '.svg')
        self.assertRegex(nombre, r'^[0-9a-f]{16}\.svg$')
        self.assertEqual(nombre, bh.nombre_archivo('Abenaki / Abénaquis?', '.svg'))

    def test_svg_chico_tal_cual_y_grande_a_webp(self):
        imagen = bh.Imagen('https://x/a.svg', 'https://x/a.png', 500, '', '', '')
        with tempfile.TemporaryDirectory() as carpeta, self.settings():
            pedidos = []

            def falso(req, intentos=5):
                pedidos.append(req.full_url)
                png = io.BytesIO()
                Image.new('RGB', (250, 125)).save(png, 'PNG')
                return b'<svg/>' if req.full_url.endswith('.svg') else png.getvalue()

            original, bh.pedir = bh.pedir, falso
            try:
                chico = bh.guardar_de_commons('a.svg', imagen, Path(carpeta))
                grande = bh.guardar_de_commons('b.svg', imagen.__class__(**{**imagen.__dict__, 'bytes': 200_000}),
                                               Path(carpeta))
                bh.guardar_de_commons('a.svg', imagen, Path(carpeta))  # ya está: no la vuelve a bajar
            finally:
                bh.pedir = original
            self.assertTrue(chico.endswith('.svg'))
            self.assertTrue(grande.endswith('.webp'))
            self.assertEqual(pedidos, ['https://x/a.svg', 'https://x/a.png'])

    def test_leer_manuales_ignora_las_claves_con_guion_bajo(self):
        with tempfile.TemporaryDirectory() as carpeta:
            ruta = Path(carpeta) / 'banderas.json'
            ruta.write_text(json.dumps({'_ver': 'LEEME.md', 'Georgia': [{'archivo': 'g.svg', 'desde': 1918}]}),
                            encoding='utf-8')
            self.assertEqual(bh.leer_manuales(ruta), {'Georgia': [{'archivo': 'g.svg', 'desde': 1918}]})
            self.assertEqual(bh.leer_manuales(Path(carpeta) / 'no-esta.json'), {})

    def test_las_manuales_del_repo_estan_completas(self):
        """Cada bandera de banderas.json tiene su imagen, su fuente y su licencia (el repo es público), y es de
        una entidad que existe; no sobran imágenes."""
        entidades = wikidata.leer()
        manuales = bh.leer_manuales()
        for nombre, banderas in manuales.items():
            with self.subTest(entidad=nombre):
                self.assertIn(nombre, entidades)
                for b in banderas:
                    self.assertTrue((bh.MANUALES_DIR / b['archivo']).exists(), b['archivo'])
                    self.assertTrue(b.get('fuente') and b.get('licencia'), 'falta la fuente o la licencia')
                    self.assertLessEqual(b.get('desde', -10**6), b.get('hasta', 10**6))
        usados = {b['archivo'] for banderas in manuales.values() for b in banderas}
        en_carpeta = {a.name for a in bh.MANUALES_DIR.iterdir()} - {'LEEME.md', 'banderas.json'}
        self.assertEqual(en_carpeta, usados)
