from django.contrib import admin

from .models import (
    BanderaHistorica,
    EntidadPoliticaHistorica,
    FichaRegion,
    Marca,
    Region,
    RegionEpoca,
    Viaje,
    Visita,
)


@admin.register(Region)
class RegionAdmin(admin.ModelAdmin):
    list_display = ['codigo', 'nombre', 'nivel', 'padre', 'continente', 'area_km2']
    list_filter = ['nivel', 'continente']
    search_fields = ['codigo', 'nombre']
    raw_id_fields = ['padre']


class VisitaInline(admin.TabularInline):
    model = Visita
    autocomplete_fields = ['region']
    fields = ['region', 'realizada', 'desde_notion']
    readonly_fields = ['desde_notion']
    extra = 1


@admin.register(Viaje)
class ViajeAdmin(admin.ModelAdmin):
    list_display = ['nombre', 'estado', 'fecha_inicio', 'fecha_fin', 'notion_id']
    list_filter = ['estado']
    search_fields = ['nombre']
    inlines = [VisitaInline]


@admin.register(Visita)
class VisitaAdmin(admin.ModelAdmin):
    """Incluye las visitas sin viaje (lugares sueltos de Notion o cargados a mano)."""
    list_display = ['region', 'viaje', 'realizada', 'desde_notion']
    list_filter = ['realizada', 'desde_notion']
    search_fields = ['region__nombre', 'viaje__nombre']
    autocomplete_fields = ['region', 'viaje']


@admin.register(FichaRegion)
class FichaRegionAdmin(admin.ModelAdmin):
    list_display = ['region', 'actualizada']
    search_fields = ['region__nombre', 'region__codigo', 'texto']
    autocomplete_fields = ['region']


@admin.register(Marca)
class MarcaAdmin(admin.ModelAdmin):
    """Lo marcado a mano en el mapa: le gana a las visitas de esa región sin borrarlas."""
    list_display = ['region', 'estado', 'actualizada']
    list_filter = ['estado']
    search_fields = ['region__nombre', 'region__codigo']
    autocomplete_fields = ['region']


@admin.register(EntidadPoliticaHistorica)
class EntidadPoliticaHistoricaAdmin(admin.ModelAdmin):
    list_display = ['nombre', 'nombre_es']
    search_fields = ['nombre', 'nombre_es']
    readonly_fields = ['nombre_es']  # sale de data/entidades_es.json


@admin.register(BanderaHistorica)
class BanderaHistoricaAdmin(admin.ModelAdmin):
    # Las crea descargar_banderas: se corrigen en data/, no acá.
    list_display = ['entidad', 'desde', 'hasta', 'origen', 'licencia']
    list_filter = ['origen']
    search_fields = ['entidad__nombre', 'entidad__nombre_es']
    readonly_fields = ['entidad', 'desde', 'hasta', 'archivo', 'origen', 'fuente', 'licencia', 'autor']


@admin.register(RegionEpoca)
class RegionEpocaAdmin(admin.ModelAdmin):
    list_display = ['region', 'anio', 'entidad', 'porcentaje_superficie']
    list_filter = ['anio']
    search_fields = ['region__nombre', 'region__codigo', 'entidad__nombre']
    autocomplete_fields = ['region', 'entidad']
