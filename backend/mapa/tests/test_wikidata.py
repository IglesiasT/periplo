from django.test import SimpleTestCase

from ..wikidata import Candidato, agrupar, anio_de, elegir, qid_en


def fila(nombre, qid, etiqueta, enlaces, inicio=None, fin=None):
    f = {'nombre': {'value': nombre}, 'item': {'value': f'http://www.wikidata.org/entity/{qid}'},
         'itemLabel': {'value': etiqueta}, 'enlaces': {'value': str(enlaces)}}
    if inicio:
        f['inicio'] = {'value': inicio}
    if fin:
        f['fin'] = {'value': fin}
    return f


class WikidataTests(SimpleTestCase):
    def test_anio_de_fechas_de_wikidata(self):
        self.assertEqual(anio_de('1816-07-09T00:00:00Z'), 1816)
        self.assertEqual(anio_de('-0027-01-16T00:00:00Z'), -27)
        self.assertIsNone(anio_de('http://www.wikidata.org/.well-known/genid/abc'))
        self.assertIsNone(anio_de(''))

    def test_agrupar_junta_las_fechas_de_un_item(self):
        filas = [fila('Spain', 'Q29', 'España', 397, '1516-01-01T00:00:00Z'),
                 fila('Spain', 'Q29', 'España', 397, '1978-01-01T00:00:00Z'),
                 fila('Spain', 'Q178038', 'Segunda República', 74, '1931-01-01T00:00:00Z', '1939-01-01T00:00:00Z')]
        candidatos = {c.qid: c for c in agrupar(filas)['Spain']}
        self.assertEqual(candidatos['Q29'], Candidato('Q29', 'España', 1516, None, 397))
        self.assertEqual(candidatos['Q178038'].fin, 1939)

    def test_elige_el_claramente_mas_conocido_que_existia(self):
        espania = Candidato('Q29', 'España', 1516, None, 397)
        nueva_espania = Candidato('Q170603', 'Nueva España', 1521, 1821, 75)
        self.assertEqual(elegir([nueva_espania, espania], 1530, 2010), 'Q29')

    def test_descarta_lo_que_no_existia_o_no_tiene_fechas(self):
        seleccion = Candidato('Q42267', 'Selección de fútbol', None, None, 107)
        julio = Candidato('Q58202', 'Monarquía de Julio', 1830, 1848, 55)
        reino = Candidato('Q70972', 'Reino de Francia', 987, 1791, 88)
        self.assertEqual(elegir([seleccion, julio, reino], 1500, 1715), 'Q70972')
        self.assertIsNone(elegir([seleccion], 1500, 1715))
        self.assertIsNone(elegir([], 1500, 1715))

    def test_descarta_los_items_casi_sin_articulos(self):
        myanmar = Candidato('Q138661164', 'Myanmar (2008-2021)', 2008, 2021, 0)
        self.assertIsNone(elegir([myanmar], 1900, 2010))

    def test_si_no_hay_uno_claro_queda_para_revisar(self):
        a = Candidato('Q1', 'Uno', 1400, 1600, 50)
        b = Candidato('Q2', 'Otro', 1450, 1700, 40)
        self.assertEqual(elegir([b, a], 1500, 1600),
                         {'revisar': ['Q1 · Uno · 1400–1600 · 50', 'Q2 · Otro · 1450–1700 · 40']})

    def test_qid_segun_el_anio(self):
        self.assertEqual(qid_en('Q29', 1800), 'Q29')
        self.assertIsNone(qid_en(None, 1800))
        self.assertIsNone(qid_en({'revisar': ['Q1 · …']}, 1800))
        tramos = [{'qid': 'Q766543', 'hasta': 1700}, {'qid': 'Q29', 'desde': 1701}]
        self.assertEqual(qid_en(tramos, 1650), 'Q766543')
        self.assertEqual(qid_en(tramos, 1715), 'Q29')
