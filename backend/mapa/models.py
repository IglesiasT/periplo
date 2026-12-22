from collections.abc import Iterator

from django.db import models


class RegionManager(models.Manager):
    def get_by_natural_key(self, codigo):
        return self.get(codigo=codigo)


class Region(models.Model):
    """País, provincia o departamento. La geometría vive en un GeoJSON y se vincula por `codigo`."""

    class Nivel(models.TextChoices):
        PAIS = 'pais', 'País'
        PROVINCIA = 'provincia', 'Provincia'
        DEPARTAMENTO = 'departamento', 'Departamento'

    nivel = models.CharField(max_length=12, choices=Nivel.choices)
    nombre = models.CharField(max_length=200)
    codigo = models.CharField(max_length=20, unique=True, help_text='ADM0_A3, ISO 3166-2 o código INDEC.')
    padre = models.ForeignKey('self', null=True, blank=True, on_delete=models.CASCADE, related_name='hijos')
    area_km2 = models.FloatField(null=True, blank=True, help_text='Calculada en una proyección de áreas iguales.')
    continente = models.CharField(max_length=40, blank=True, help_text='Solo en países (Natural Earth).')
    # Adónde acercar el mapa al elegirla; lo calcula cargar_regiones (ver geodatos.encuadre).
    encuadre = models.JSONField(null=True, blank=True, help_text='[oeste, sur, este, norte] en grados.')

    objects = RegionManager()

    class Meta:
        ordering = ['codigo']
        verbose_name_plural = 'regiones'

    def __str__(self):
        return f'{self.nombre} ({self.codigo})'

    def natural_key(self):
        return (self.codigo,)

    def hacia_arriba(self) -> Iterator['Region']:
        """Ella y las regiones que la contienen, de la más chica a la más grande. Hace una consulta por nivel
        salvo que se la haya cargado con select_related('padre__padre'). Para muchas, ver ArbolRegiones."""
        region = self
        while region is not None:
            yield region
            region = region.padre

    def codigos_hacia_arriba(self) -> list[str]:
        """Su código y los de las regiones que la contienen: ['AR-38094', 'AR-Y', 'ARG']."""
        return [region.codigo for region in self.hacia_arriba()]

    def visitas_incluidas(self) -> models.QuerySet['Visita']:
        """Las visitas a ella o a algo que esté adentro."""
        return Visita.objects.filter(
            models.Q(region=self) | models.Q(region__padre=self) | models.Q(region__padre__padre=self))


class Viaje(models.Model):
    class Estado(models.TextChoices):
        # Mapean el Status de la base Destinations de Notion. Es descriptivo:
        # lo que se pinta en el mapa lo decide Visita.realizada.
        DESEO = 'deseo', 'Deseo'                    # Not started
        INVESTIGANDO = 'investigando', 'Investigando'
        EN_CURSO = 'en_curso', 'En curso'           # In progress (planificando)
        HECHO = 'hecho', 'Hecho'                    # Done!

    nombre = models.CharField(max_length=200)
    estado = models.CharField(max_length=12, choices=Estado.choices, default=Estado.HECHO)
    fecha_inicio = models.DateField(null=True, blank=True)
    fecha_fin = models.DateField(null=True, blank=True)
    notion_id = models.CharField(max_length=36, null=True, blank=True, unique=True)
    notas = models.TextField(blank=True)

    class Meta:
        ordering = ['-fecha_inicio', 'nombre']

    def __str__(self):
        return self.nombre


class Visita(models.Model):
    # Opcional: un lugar puede estar visitado sin saber en qué viaje.
    viaje = models.ForeignKey(Viaje, null=True, blank=True, on_delete=models.CASCADE, related_name='visitas')
    region = models.ForeignKey(Region, on_delete=models.PROTECT, related_name='visitas')
    realizada = models.BooleanField(default=True, help_text='Falso = todavía no fui: se pinta como deseo.')
    desde_notion = models.BooleanField(default=False, editable=False,
                                       help_text='La creó sincronizar_notion, que la regenera en cada corrida.')

    class Meta:
        constraints = [models.UniqueConstraint(fields=['viaje', 'region'], name='visita_unica_por_viaje')]

    def __str__(self):
        estado = 'visitada' if self.realizada else 'deseo'
        return f'{self.viaje or "Sin viaje"} → {self.region} ({estado})'


class Marca(models.Model):
    """Lo que digo yo de una región, marcado a mano en el mapa. Le gana a las visitas a esa misma región (las de los
    viajes y las de Notion) pero nunca las borra: al sacarla, vuelve a verse lo que dicen ellas. El sync no la toca.
    Lo de sus regiones hijas sigue subiendo como siempre (ver estados.py)."""

    class Estado(models.TextChoices):
        VISITADA = 'visitada', 'Fui'
        HOGAR = 'hogar', 'Viví acá'
        DESEO = 'deseo', 'Quiero ir'
        NINGUNO = 'ninguno', 'No fui'  # anula lo que digan las visitas a esta región

    # PROTECT: como la ficha, es escrito a mano y cargar_regiones no puede borrarlo.
    region = models.OneToOneField(Region, on_delete=models.PROTECT, related_name='marca')
    estado = models.CharField(max_length=8, choices=Estado.choices)
    actualizada = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['region']

    def __str__(self):
        return f'{self.region}: {self.get_estado_display()}'


class Foto(models.Model):
    """Foto subida desde la app. Si trae GPS en el EXIF, se ubica sola en el mapa."""

    viaje = models.ForeignKey(Viaje, null=True, blank=True, on_delete=models.CASCADE, related_name='fotos')
    archivo = models.ImageField(upload_to='fotos/%Y/%m/')
    miniatura = models.ImageField(upload_to='fotos/miniaturas/', blank=True)
    # Del EXIF, si están.
    lat = models.FloatField(null=True, blank=True)
    lon = models.FloatField(null=True, blank=True)
    tomada_en = models.DateTimeField(null=True, blank=True)
    # Región donde cae (lat, lon), calculada al subirla.
    # PROTECT, como todo lo escrito a mano: borrar la región la dejaría sin el lugar donde se sacó.
    region = models.ForeignKey(Region, null=True, blank=True, on_delete=models.PROTECT, related_name='fotos')
    descripcion = models.TextField(blank=True)

    class Meta:
        ordering = ['tomada_en', 'id']

    def __str__(self):
        return self.archivo.name


class FichaRegion(models.Model):
    """Texto en markdown escrito a mano sobre una región, al visitarla. No se genera solo."""

    # PROTECT: cargar_regiones borra las regiones que ya no están en los datos, y una ficha no se pierde así.
    region = models.OneToOneField(Region, on_delete=models.PROTECT, related_name='ficha')
    texto = models.TextField()
    creada = models.DateTimeField(auto_now_add=True)
    actualizada = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-actualizada']
        verbose_name = 'ficha de región'
        verbose_name_plural = 'fichas de regiones'

    def __str__(self):
        return f'Ficha de {self.region}'


class EntidadPoliticaHistorica(models.Model):
    """Imperio, reino, estado o cultura de los snapshots de historical-basemaps.
    El mismo nombre en distintos años es la misma entidad."""

    nombre = models.CharField(max_length=200, unique=True, help_text='Tal cual viene en historical-basemaps.')
    nombre_es = models.CharField(max_length=200, blank=True,
                                 help_text='Vacío si es igual al original. Sale de data/entidades_es.json.')

    class Meta:
        ordering = ['nombre']
        verbose_name = 'entidad política histórica'
        verbose_name_plural = 'entidades políticas históricas'

    def __str__(self):
        return self.nombre


class BanderaHistorica(models.Model):
    """Una bandera de una entidad, con los años en que se usó. La crea descargar_banderas, desde Wikidata
    y desde las que se cargan a mano en data/banderas_manuales/: se puede regenerar, no va al respaldo."""

    WIKIDATA = 'wikidata'
    MANUAL = 'manual'
    ORIGENES = [(WIKIDATA, 'Wikidata'), (MANUAL, 'A mano')]

    entidad = models.ForeignKey(EntidadPoliticaHistorica, on_delete=models.CASCADE, related_name='banderas')
    desde = models.IntegerField(null=True, blank=True, help_text='Primer año en que se usó; vacío si no consta.')
    hasta = models.IntegerField(null=True, blank=True,
                                help_text='Último año en que se usó; vacío si sigue o no consta.')
    archivo = models.CharField(max_length=100, help_text='Nombre del archivo dentro de BANDERAS_DIR.')
    origen = models.CharField(max_length=10, choices=ORIGENES)
    fuente = models.URLField(max_length=500, blank=True, help_text='De dónde salió la imagen.')
    licencia = models.CharField(max_length=100, blank=True)
    autor = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ['entidad', 'desde']
        verbose_name = 'bandera histórica'
        verbose_name_plural = 'banderas históricas'

    def __str__(self):
        return f'Bandera de {self.entidad} ({self.desde or "?"}–{self.hasta or ""})'


class EntidadEpoca(models.Model):
    """Una entidad en un año con snapshot: dónde va su nombre en el mapa y con qué aguada se pinta.
    Lo calcula cruzar_historia a partir de la geometría de historical-basemaps (GPL): queda en la base,
    fuera del repo."""

    anio = models.IntegerField(help_text='Año del snapshot; los a. C. van en negativo.')
    entidad = models.ForeignKey(EntidadPoliticaHistorica, on_delete=models.CASCADE, related_name='epocas')
    # Centro visual de su parte más grande: el punto más alejado del borde.
    lon = models.FloatField()
    lat = models.FloatField()
    area_km2 = models.FloatField(help_text='En áreas iguales; decide desde qué zoom se rotula.')
    tono = models.PositiveSmallIntegerField(
        help_text='Qué aguada del tema le toca: distinta de la de sus vecinas (ver historia.describir_entidades).')

    class Meta:
        ordering = ['anio', '-area_km2']
        verbose_name = 'entidad en una época'
        verbose_name_plural = 'entidades en cada época'
        constraints = [models.UniqueConstraint(fields=['anio', 'entidad'], name='entidad_epoca_unica')]

    def __str__(self):
        return f'{self.entidad} en {self.anio}'


class RegionEpoca(models.Model):
    """A qué entidad pertenecía una región en un año con snapshot. Una región que cae entre
    varias entidades tiene una fila por cada una, con su porcentaje de superficie."""

    region = models.ForeignKey(Region, on_delete=models.CASCADE, related_name='epocas')
    anio = models.IntegerField(help_text='Año del snapshot; los a. C. van en negativo.')
    entidad = models.ForeignKey(EntidadPoliticaHistorica, on_delete=models.CASCADE, related_name='regiones')
    porcentaje_superficie = models.FloatField(null=True, blank=True,
                                              help_text='Vacío si se asignó por centroide.')

    class Meta:
        ordering = ['anio', 'region', '-porcentaje_superficie']
        verbose_name = 'región en una época'
        verbose_name_plural = 'regiones en cada época'
        constraints = [models.UniqueConstraint(fields=['region', 'anio', 'entidad'], name='region_epoca_unica')]
        indexes = [models.Index(fields=['anio', 'entidad'])]

    def __str__(self):
        pct = f' ({self.porcentaje_superficie:.0f}%)' if self.porcentaje_superficie is not None else ''
        return f'{self.region} en {self.anio}: {self.entidad}{pct}'
