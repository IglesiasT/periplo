"""Lo que usa la skill investigar-personajes: bajar artículos y controlar lo que proponen los agentes. Sin red."""
import json
import tempfile
import urllib.error
import urllib.parse
from io import BytesIO, StringIO
from pathlib import Path
from unittest import mock

from django.core.management import CommandError, call_command
from django.test import SimpleTestCase

from .. import colecciones, propuestas, wikipedia

ES = 'https://es.wikipedia.org/wiki/'
EN = 'https://en.wikipedia.org/wiki/'

LEIBNIZ = (
    'Gottfried Leibniz nació en Leipzig el 1 de julio de 1646.\n\n== Hannover ==\n'
    'En 1676  se mudó a Hannover, donde trabajó como «bibliotecario» —y consejero— hasta 1716.\n'
    'En 1675 inventó en París la notación que se sigue usando.\u200b Murió en Hannover en 1716.\n'
    'En 1985 el gobierno alemán creó en Bonn un premio con su nombre.\n'
)
NACIMIENTO = {
    'tipo': 'nacimiento', 'desde': 1646, 'lugar': 'Leipzig', 'texto': 'Acá nació Leibniz.',
    'fuente': f'{ES}Leibniz', 'cita': 'nació en Leipzig el 1 de julio de 1646', 'lugar_fuente': f'{ES}Leipzig',
}
TRABAJO = {
    'tipo': 'trabajo', 'desde': 1676, 'hasta': 1716, 'lugar': 'Hannover', 'texto': 'Cuidaba la biblioteca del duque.',
    'fuente': f'{ES}Leibniz', 'lugar_fuente': f'{ES}Hannover',
    'cita': 'En 1676 se mudó a Hannover, donde trabajó como "bibliotecario" -y consejero- hasta 1716.',
}
MUERTE = {
    'tipo': 'muerte', 'desde': 1716, 'lugar': 'Hannover', 'texto': 'Acá murió.', 'fuente': f'{ES}Leibniz',
    'cita': 'Murió en Hannover en 1716', 'lugar_fuente': f'{ES}Hannover',
}
OBRA = {
    'tipo': 'obra', 'desde': 1675, 'lugar': 'París', 'texto': 'Inventó la notación dy/dx.', 'fuente': f'{ES}Leibniz',
    'cita': 'En 1675 inventó en París la notación que se sigue usando.', 'lugar_fuente': f'{ES}París',
}


def pagina(titulo: str, texto: str = 'Texto.', **mas) -> dict:
    return {'title': titulo, 'extract': texto, 'revisions': [{'revid': 7}], **mas}


class Respuesta(BytesIO):
    """Lo que devuelve urlopen: se usa con `with`."""


class ArticulosTemporales:
    """Reemplaza data/raw/ por una carpeta propia del test, y corta internet."""

    def setUp(self):
        temporal = tempfile.TemporaryDirectory()
        self.addCleanup(temporal.cleanup)
        self.raw = Path(temporal.name)
        self.red = self.reemplazar('urllib.request.urlopen', side_effect=AssertionError('no tiene que usar internet'))
        self.espera = self.reemplazar('time.sleep')
        self.reemplazar('mapa.wikipedia.CARPETA', self.raw / 'wikipedia')
        self.reemplazar('mapa.wikipedia._ultimo_pedido', None)

    def reemplazar(self, *args, **kwargs):
        parche = mock.patch(*args, **kwargs)
        self.addCleanup(parche.stop)
        return parche.start()

    def contestar(self, *paginas):
        """Lo que va a mandar Wikipedia, en orden. Una excepción se lanza."""
        self.red.side_effect = [
            p if isinstance(p, Exception) else Respuesta(json.dumps({'query': {'pages': [p]}}).encode())
            for p in paginas]

    def bajado(self, url: str, texto: str = 'Texto.', lat=None, lon=None, titulo: str | None = None):
        wikipedia._guardar(wikipedia._ruta(url), {
            'titulo': titulo or wikipedia.idioma_y_titulo(url)[1], 'revision': 1, 'lat': lat, 'lon': lon}, texto)


class LeerArticuloTests(ArticulosTemporales, SimpleTestCase):
    def leer(self, *args) -> str:
        salida = StringIO()
        call_command('leer_articulo', *args, stdout=salida)
        return salida.getvalue()

    def test_guarda_el_texto_la_revision_y_las_coordenadas(self):
        self.contestar(pagina('Hannover', 'Es una ciudad.', coordinates=[{'lat': 52.37, 'lon': 9.73}]))
        salida = self.leer(f'{ES}Hanóver')
        articulo = wikipedia.guardado(f'{ES}Han%C3%B3ver')
        self.assertEqual((articulo.titulo, articulo.revision, articulo.texto, articulo.lat, articulo.lon),
                         ('Hannover', 7, 'Es una ciudad.', 52.37, 9.73))
        self.assertIn(str(articulo.ruta), salida)
        pedido = self.red.call_args.args[0]
        self.assertEqual(pedido.get_header('User-agent'), 'periplo/0.1')
        self.assertTrue(pedido.full_url.startswith('https://es.wikipedia.org/w/api.php?'))
        self.assertEqual(urllib.parse.parse_qs(urllib.parse.urlsplit(pedido.full_url).query)['titles'], ['Hanóver'])

    def test_lo_bajado_no_se_vuelve_a_pedir_salvo_que_se_fuerce(self):
        self.contestar(pagina('A', 'Uno.'), pagina('A', 'Dos.'))
        self.leer(f'{ES}A')
        self.leer(f'{ES}A')
        self.assertEqual(self.red.call_count, 1)
        self.leer('--forzar', f'{ES}A')
        self.assertEqual(wikipedia.guardado(f'{ES}A').texto, 'Dos.')

    def test_espera_entre_un_pedido_y_otro(self):
        self.contestar(pagina('A'), pagina('B'), pagina('C'))
        self.leer(f'{ES}A', f'{ES}B', f'{ES}C')
        self.assertEqual(self.espera.call_count, 2)
        for llamada in self.espera.call_args_list:
            self.assertAlmostEqual(llamada.args[0], wikipedia.PAUSA, delta=0.5)

    def test_ante_un_429_espera_lo_que_pide_wikipedia(self):
        corte = urllib.error.HTTPError('u', 429, 'Too Many Requests', {'Retry-After': '12'}, None)
        self.contestar(corte, pagina('A'))
        self.leer(f'{ES}A')
        self.espera.assert_called_once_with(13)

    def test_si_wikipedia_sigue_cortando_frena_y_no_guarda_nada(self):
        self.red.side_effect = urllib.error.HTTPError('u', 429, 'Too Many Requests', {}, None)
        with self.assertRaisesMessage(CommandError, '429'):
            self.leer(f'{ES}A', f'{ES}B')
        self.assertEqual(self.red.call_count, 5)  # los intentos de A: B no se pide
        self.assertIsNone(wikipedia.guardado(f'{ES}A'))

    def test_sin_internet_o_con_una_respuesta_rara_lo_dice(self):
        for falla, mensaje in ((urllib.error.URLError('caída'), 'internet'), ({'otra': 'cosa'}, 'no mandó el texto')):
            with self.subTest(mensaje=mensaje):
                self.contestar(falla)
                with self.assertRaisesMessage(CommandError, mensaje):
                    self.leer(f'{ES}A')
                self.assertIsNone(wikipedia.guardado(f'{ES}A'))

    def test_los_que_no_sirven_se_dicen_al_final_y_no_se_vuelven_a_pedir(self):
        self.contestar(pagina('George Green', pageprops={'disambiguation': ''}), {'title': 'Nadie', 'missing': True},
                       pagina('B'))
        for _ in range(2):
            with self.assertRaises(CommandError) as error:
                self.leer(f'{ES}George_Green', f'{ES}Nadie', f'{ES}B')
            self.assertIn('George_Green: es una desambiguación', str(error.exception))
            self.assertIn('Nadie: el artículo no existe', str(error.exception))
        self.assertEqual(self.red.call_count, 3)
        self.assertIsNotNone(wikipedia.guardado(f'{ES}B'))

    def test_solo_enlaces_a_articulos(self):
        for url in ('https://es.m.wikipedia.org/wiki/A', 'https://ejemplo.com/wiki/A', 'Leibniz'):
            with self.subTest(url=url), self.assertRaisesMessage(CommandError, 'no es un enlace'):
                self.leer(url)

    def test_el_nombre_del_archivo_sirve_en_windows_y_no_sale_de_la_carpeta(self):
        for titulo in ('¿Qué_es?', 'AC/DC', '..%2F..%2Fescapado', 'A:"b"*'):
            with self.subTest(titulo=titulo):
                ruta = wikipedia._ruta(f'{ES}{titulo}')
                self.assertEqual(ruta.parent, wikipedia.CARPETA / 'es')
                self.assertNotRegex(ruta.name, r'[<>:"/\\|?*]')

    def test_un_parrafo_larguisimo_se_corta_en_renglones_y_la_cita_se_encuentra_igual(self):
        texto = 'palabra ' * 400 + 'y el final.'
        self.contestar(pagina('A', texto))
        self.leer(f'{ES}A')
        articulo = wikipedia.guardado(f'{ES}A')
        self.assertLessEqual(max(map(len, articulo.texto.splitlines())), wikipedia.ANCHO_RENGLON)
        self.assertTrue(propuestas.esta_en(texto, articulo))


class RevisarPropuestaTests(ArticulosTemporales, SimpleTestCase):
    def setUp(self):
        super().setUp()
        self.bajado(f'{ES}Leibniz', LEIBNIZ)
        self.bajado(f'{ES}Leipzig', lat=51.34, lon=12.375)
        self.bajado(f'{ES}Hannover', lat=52.3744, lon=9.7386)
        self.bajado(f'{ES}París', lat=48.8567, lon=2.3522)
        self.colecciones = self.raw / 'colecciones'
        self.reemplazar('mapa.colecciones.CARPETA', self.colecciones)
        self.matematicos = self.colecciones / 'matematicos.json'
        propuestas.escribir_json(self.matematicos, {
            'nombre': 'Matemáticos', 'personas': {'gauss': {'nombre': 'Gauss'}}, 'hechos': []})

    def proponer(self, *hechos, **mas) -> Path:
        ruta = self.raw / 'propuestas' / 'leibniz.json'
        propuestas.escribir_json(ruta, {
            'clave': 'leibniz', 'persona': {'nombre': 'Gottfried Leibniz'}, 'hechos': list(hechos), **mas})
        return ruta

    def opinar(self, *veredictos: tuple[str, str]):
        """Un veredicto (y su pasaje) por cada hecho de lo que recibió el verificador."""
        hechos = json.loads((self.raw / 'para_verificar' / 'leibniz.json').read_text(encoding='utf-8'))
        propuestas.escribir_json(self.raw / 'verificaciones' / 'leibniz.json', [
            {'id': h['id'], 'veredicto': veredicto, 'pasaje': pasaje, 'motivo': 'Porque sí.'}
            for h, (veredicto, pasaje) in zip(hechos, veredictos)])

    def correr(self, *args) -> str:
        salida = StringIO()
        call_command('revisar_propuesta', str(self.raw / 'propuestas' / 'leibniz.json'), *args, stdout=salida)
        return salida.getvalue()

    def revisar(self, *hechos) -> list[propuestas.Revisado]:
        propuesta = propuestas.leer(self.proponer(*hechos))
        return propuestas.revisar(propuesta, propuestas.leer_veredictos(self.raw / 'verificaciones' / 'leibniz.json'))

    def assertEstado(self, hecho: dict, estado: str, motivo: str = ''):
        [r] = self.revisar(hecho)
        self.assertEqual(r.estado, estado, r.motivos)
        self.assertIn(motivo, ' '.join(r.motivos))
        return r

    # --- Lo que dice el código ---

    def test_uno_bien_hecho_pasa_con_las_coordenadas_del_articulo_del_lugar(self):
        r = self.assertEstado(TRABAJO, 'pasa')
        self.assertEqual((r.motivos, r.region), ([], 'DE-NI'))
        self.assertEqual(r.final, {
            'persona': 'leibniz', 'tipo': 'trabajo', 'desde': 1676, 'hasta': 1716, 'lugar': 'Hannover', 'lat': 52.374,
            'lon': 9.739, 'texto': TRABAJO['texto'], 'fuente': f'{ES}Leibniz'})

    def test_la_cita_se_busca_sin_mirar_espacios_comillas_guiones_ni_como_esta_guardada_la_tilde(self):
        for cita in ('trabajó como ‘bibliotecario’ –y consejero–', 'trabajo\u0301  como\n«bibliotecario»',
                     'usando. Murió en Hannover', 'En 1676\u00a0se mudó'):
            with self.subTest(cita=cita):
                self.assertTrue(propuestas.esta_en(cita, wikipedia.guardado(f'{ES}Leibniz')))

    def test_una_cita_inventada_o_retocada_se_rechaza(self):
        for cita in ('En 1676 se mudó a Hannover para siempre, hasta 1716', 'trabajo como «bibliotecario»',
                     'En 1676 se mudó a Hannover (...) hasta 1716', 'en 1676 se mudó a Hannover'):
            with self.subTest(cita=cita):
                self.assertEstado({**TRABAJO, 'cita': cita}, 'rechazado', 'la cita no está en el artículo')

    def test_lo_que_falta_o_tiene_otra_forma_se_rechaza(self):
        casos = [({'cita': ' '}, 'falta "cita"'), ({'lugar_fuente': None}, 'falta "lugar_fuente"'),
                 ({'tipo': 'viajo'}, '"tipo"'), ({'desde': '1676'}, '"desde"'), ({'hasta': 1600}, 'anterior a "desde"'),
                 ({'fuente': 'https://ejemplo.com'}, '"fuente"'), ({'lat': 52.3}, '"lat" no lo escribe'),
                 ({'notas': 'x'}, '"notas" no lo escribe')]
        for cambio, motivo in casos:
            with self.subTest(cambio=cambio):
                self.assertEstado({**TRABAJO, **cambio}, 'rechazado', motivo)
        [suelto] = self.revisar('un texto suelto')
        self.assertEqual(suelto.estado, 'rechazado')

    def test_un_articulo_que_no_existe_o_es_una_desambiguacion_se_rechaza(self):
        wikipedia._guardar(wikipedia._ruta(f'{ES}Leib'), {'problema': 'es una desambiguación'}, None)
        for campo in ('fuente', 'lugar_fuente'):
            with self.subTest(campo=campo):
                self.assertEstado({**TRABAJO, campo: f'{ES}Leib'}, 'rechazado', f'"{campo}"')

    def test_el_anio_y_el_lugar_tienen_que_estar_en_la_cita(self):
        self.assertEstado({**TRABAJO, 'cita': 'consejero— hasta 1716'}, 'dudoso', 'no dice el año 1676')
        self.assertEstado({**TRABAJO, 'cita': 'En 1676  se mudó a Hannover'}, 'dudoso', 'no dice el año 1716')
        self.assertEstado({**NACIMIENTO, 'cita': 'el 1 de julio de 1646'}, 'dudoso', 'no nombra el lugar')
        self.assertEstado({**NACIMIENTO, 'lugar': 'Biblioteca, Leipzig'}, 'dudoso', 'no nombra el lugar')
        self.assertEstado({**NACIMIENTO, 'lugar': 'Lipsia, hoy Leipzig'}, 'pasa')

    def test_un_lugar_con_guion_o_con_apostrofo_se_encuentra_igual(self):
        for escrito, lugar in (('Bad-Pyrmont', 'Bad Pyrmont'), ('Lincoln’s Inn', "Lincoln's Inn, Londres")):
            with self.subTest(lugar=lugar):
                self.bajado(f'{ES}Leibniz', f'Estuvo en {escrito} en 1716.')
                hecho = {**MUERTE, 'cita': f'Estuvo en {escrito} en 1716', 'lugar': lugar}
                self.assertEstado(hecho, 'pasa')
        self.assertEstado({**hecho, 'lugar': 'Pyrmont'}, 'dudoso', 'no nombra el lugar')

    def test_en_otro_idioma_vale_el_nombre_del_lugar_en_ese_idioma(self):
        self.bajado(f'{EN}Leibniz', 'He visited London in 1673.')
        self.bajado(f'{EN}London', lat=51.507, lon=-0.128)
        londres = {'tipo': 'curiosidad', 'desde': 1673, 'lugar': 'Londres', 'texto': 'Mostró su calculadora.',
                   'cita': 'visited London in 1673', 'fuente': f'{EN}Leibniz', 'lugar_fuente': f'{EN}London'}
        self.assertEstado(londres, 'pasa')
        self.assertEstado({**londres, 'lugar_fuente': f'{ES}París'}, 'dudoso', 'no nombra el lugar')

    def test_un_lugar_sin_punto_en_el_mapa_queda_dudoso(self):
        self.bajado(f'{ES}Santos_Lugares')
        self.bajado(f'{ES}Atlántico', lat=0, lon=-30)
        self.assertEstado({**MUERTE, 'lugar_fuente': f'{ES}Santos_Lugares'}, 'dudoso', 'no trae coordenadas')
        self.assertEstado({**MUERTE, 'lugar_fuente': f'{ES}Atlántico'}, 'dudoso', 'ninguna región')

    def test_un_texto_larguisimo_queda_dudoso(self):
        self.assertEstado({**MUERTE, 'texto': 'x' * 130}, 'pasa')
        self.assertEstado({**MUERTE, 'texto': 'x' * 131}, 'dudoso', '131 caracteres')

    def test_nada_antes_de_nacer(self):
        temprano = {**OBRA, 'desde': 1600}
        self.assertEqual([r.estado for r in self.revisar(NACIMIENTO, OBRA)], ['pasa', 'pasa'])
        nacio, antes = self.revisar(NACIMIENTO, temprano)
        self.assertEqual((nacio.estado, antes.estado), ('pasa', 'rechazado'))
        self.assertIn('es anterior al nacimiento (1646)', antes.motivos)

    def test_despues_de_morir_solo_la_tumba_las_obras_y_las_curiosidades(self):
        despues = {**MUERTE, 'desde': 1985, 'lugar': 'Bonn', 'lugar_fuente': f'{ES}Hannover',
                   'cita': 'En 1985 el gobierno alemán creó en Bonn un premio con su nombre'}
        for tipo, estado in (('tumba', 'pasa'), ('obra', 'pasa'), ('curiosidad', 'pasa'),
                             ('vivio', 'rechazado'), ('estudio', 'rechazado'), ('trabajo', 'rechazado')):
            with self.subTest(tipo=tipo):
                self.assertEqual(self.revisar(MUERTE, {**despues, 'tipo': tipo})[1].estado, estado)
        self.assertEqual(self.revisar(MUERTE, {**TRABAJO, 'hasta': 1720})[1].estado, 'rechazado')
        self.assertEqual(self.revisar(MUERTE, TRABAJO)[1].estado, 'pasa')  # hasta el mismo año en que murió

    def test_dos_hechos_iguales_quedan_dudosos(self):
        otro = {**MUERTE, 'texto': 'Murió en esta ciudad.', 'lugar': 'HANNOVER'}
        self.assertEqual([r.estado for r in self.revisar(MUERTE, otro, NACIMIENTO)], ['dudoso', 'dudoso', 'pasa'])

    # --- El verificador ---

    def test_el_verificador_no_ve_la_cita_ni_las_dudas(self):
        self.proponer(NACIMIENTO, {**TRABAJO, 'cita': 'inventada'})
        self.assertIn('la cita no está en el artículo', self.correr())
        texto = (self.raw / 'para_verificar' / 'leibniz.json').read_text(encoding='utf-8')
        [hecho] = json.loads(texto)  # lo rechazado vuelve al investigador: no se verifica
        self.assertEqual(hecho.keys(), {'id', 'persona', 'tipo', 'desde', 'lugar', 'cae_en', 'texto', 'articulo'})
        self.assertEqual(hecho['cae_en'], 'Sajonia, Alemania')
        self.assertEqual(Path(hecho['articulo']).read_text(encoding='utf-8'), LEIBNIZ)
        self.assertNotIn(NACIMIENTO['cita'], texto)

    def test_como_se_junta_lo_del_codigo_con_lo_del_verificador(self):
        dudoso = {**NACIMIENTO, 'cita': 'el 1 de julio de 1646'}
        si = 'nació en Leipzig el 1 de julio de 1646'
        casos = [
            (NACIMIENTO, ('confirmado', si), 'aprobado'),
            (dudoso, ('confirmado', si), 'dudoso'),
            (NACIMIENTO, ('dudoso', ''), 'dudoso'),
            (NACIMIENTO, ('refutado', si), 'descartado'),
            (dudoso, ('refutado', ''), 'descartado'),
            # Sin un pasaje que exista, su veredicto no alcanza.
            (NACIMIENTO, ('confirmado', ''), 'dudoso'),
            (NACIMIENTO, ('confirmado', 'nació en Leipzig, según todos'), 'dudoso'),
            (NACIMIENTO, ('refutado', 'nació en Dresde'), 'dudoso'),
        ]
        for hecho, opinion, resultado in casos:
            with self.subTest(opinion=opinion, resultado=resultado):
                self.proponer(hecho)
                self.correr()
                self.opinar(opinion)
                [r] = self.revisar(hecho)
                self.assertEqual(r.resultado, resultado)

    def test_un_veredicto_no_vale_para_un_hecho_que_cambio(self):
        self.proponer(NACIMIENTO)
        self.correr()
        self.opinar(('confirmado', 'nació en Leipzig'))
        [r] = self.revisar({**NACIMIENTO, 'texto': 'Acá nació, en una casa que ya no está.'})
        self.assertEqual(r.resultado, 'sin verificar')

    def test_unos_veredictos_mal_escritos_se_avisan(self):
        self.proponer(NACIMIENTO)
        bien = {'id': 'a', 'veredicto': 'confirmado', 'pasaje': 'x', 'motivo': ''}
        for datos in ({}, ['a'], [{**bien, 'veredicto': 'capaz'}], [{'id': 'a'}], [bien, bien]):
            with self.subTest(datos=datos), self.assertRaisesMessage(CommandError, 'leibniz.json'):
                propuestas.escribir_json(self.raw / 'verificaciones' / 'leibniz.json', datos)
                self.correr()

    # --- El comando ---

    def test_si_falta_bajar_un_articulo_dice_cual_y_no_usa_internet(self):
        self.proponer(NACIMIENTO, {**OBRA, 'lugar_fuente': f'{ES}Mainz'})
        with self.assertRaisesMessage(CommandError, f'leer_articulo "{ES}Mainz"'):
            self.correr()
        self.red.assert_not_called()

    def test_una_propuesta_mal_armada_se_avisa(self):
        for mas in ({'clave': 'Leibniz G.'}, {'persona': {'nombre': ''}}, {'hechos': []}, {'hechos': {}},
                    {'persona': {'nombre': 'Leibniz', 'nacio': 1646}}):
            with self.subTest(mas=mas), self.assertRaisesMessage(CommandError, 'leibniz.json'):
                self.proponer(NACIMIENTO, **mas)
                self.correr()

    def verificada(self, *hechos_y_opiniones):
        """Una propuesta que ya pasó por el verificador."""
        self.proponer(*(hecho for hecho, _ in hechos_y_opiniones))
        self.correr()
        self.opinar(*(opinion for _, opinion in hechos_y_opiniones))

    def test_sumar_pasa_solo_los_aprobados_y_sin_los_campos_de_la_propuesta(self):
        self.verificada((NACIMIENTO, ('confirmado', 'nació en Leipzig')), (OBRA, ('dudoso', '')),
                        (MUERTE, ('refutado', '')))
        antes = self.matematicos.read_text(encoding='utf-8')
        self.correr()
        self.assertEqual(self.matematicos.read_text(encoding='utf-8'), antes)  # sin --sumar solo mira
        self.correr('--sumar', 'matematicos')
        datos, errores = colecciones.leer(self.matematicos)
        self.assertEqual(errores, [])
        self.assertEqual(datos['personas'], {'gauss': {'nombre': 'Gauss'}, 'leibniz': {'nombre': 'Gottfried Leibniz'}})
        self.assertEqual(datos['hechos'], [
            {'persona': 'leibniz', 'tipo': 'nacimiento', 'desde': 1646, 'lugar': 'Leipzig', 'lat': 51.34, 'lon': 12.375,
             'texto': 'Acá nació Leibniz.', 'fuente': f'{ES}Leibniz'}])

    def test_sumar_un_dudoso_solo_si_se_lo_pide_y_nunca_un_descartado(self):
        self.verificada((NACIMIENTO, ('confirmado', 'nació en Leipzig')), (OBRA, ('dudoso', '')),
                        (MUERTE, ('refutado', '')))
        for hechos, mensaje in ((['3'], 'descartado'), (['9'], 'no tiene los hechos 9')):
            with self.subTest(hechos=hechos), self.assertRaisesMessage(CommandError, mensaje):
                self.correr('--sumar', 'matematicos', '--hechos', *hechos)
        self.correr('--sumar', 'matematicos', '--hechos', '2')
        self.assertEqual([h['tipo'] for h in colecciones.leer(self.matematicos)[0]['hechos']], ['obra'])

    def test_no_suma_nada_que_no_paso_por_el_verificador_o_que_no_tiene_punto(self):
        self.proponer(NACIMIENTO)
        with self.assertRaisesMessage(CommandError, 'ningún hecho aprobado'):
            self.correr('--sumar', 'matematicos')
        with self.assertRaisesMessage(CommandError, 'sin verificar'):
            self.correr('--sumar', 'matematicos', '--hechos', '1')
        self.bajado(f'{ES}Santos_Lugares')
        self.verificada(({**MUERTE, 'lugar_fuente': f'{ES}Santos_Lugares'}, ('confirmado', 'Murió en Hannover')))
        with self.assertRaisesMessage(CommandError, 'no tiene un punto en el mapa'):
            self.correr('--sumar', 'matematicos', '--hechos', '1')

    def test_no_pisa_a_una_persona_que_ya_esta(self):
        self.verificada((NACIMIENTO, ('confirmado', 'nació en Leipzig')))
        self.correr('--sumar', 'matematicos')
        antes = self.matematicos.read_text(encoding='utf-8')
        with self.assertRaisesMessage(CommandError, 'ya tiene a "leibniz"'):
            self.correr('--sumar', 'matematicos')
        self.assertEqual(self.matematicos.read_text(encoding='utf-8'), antes)

    def test_nunca_deja_una_coleccion_invalida(self):
        self.verificada((NACIMIENTO, ('confirmado', 'nació en Leipzig')))
        antes = self.matematicos.read_text(encoding='utf-8')
        validar = colecciones.validar

        def exigente(datos):
            return ['algo quedó mal'] if 'leibniz' in datos['personas'] and datos['hechos'] else validar(datos)

        with (mock.patch.object(colecciones, 'validar', exigente),
              self.assertRaisesMessage(CommandError, 'quedaría con errores')):
            self.correr('--sumar', 'matematicos')
        self.assertEqual(self.matematicos.read_text(encoding='utf-8'), antes)
        self.matematicos.write_text('{', encoding='utf-8')
        with self.assertRaisesMessage(CommandError, 'ya tiene errores'):
            self.correr('--sumar', 'matematicos')
        self.assertEqual([p.name for p in self.colecciones.iterdir()], ['matematicos.json'])

    def test_una_coleccion_que_no_existe(self):
        self.verificada((NACIMIENTO, ('confirmado', 'nació en Leipzig')))
        for nombre in ('fisicos', '../propuestas/leibniz'):
            with self.subTest(nombre=nombre), self.assertRaisesMessage(CommandError, 'No hay una colección'):
                self.correr('--sumar', nombre)
