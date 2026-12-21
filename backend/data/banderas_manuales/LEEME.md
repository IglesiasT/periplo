# Banderas cargadas a mano

Para las entidades que no tienen bandera en Wikidata, o que la tienen mal. Lo que está acá va al repo:
es trabajo hecho a mano y no se puede volver a descargar.

1. Copiá la imagen en esta carpeta. Sirve SVG, PNG, JPG o WebP. Los SVG se usan tal cual y el resto se pasa a WebP de 64 px de alto, así que no hace falta achicarla antes.
2. Anotala en `banderas.json`, con el nombre de la entidad **tal cual viene en historical-basemaps** (el de `entidades_es.json`, no la traducción):

   ```json
   {
     "Georgia": [
       {"archivo": "georgia-1918.svg", "desde": 1918, "hasta": 1921,
        "fuente": "https://commons.wikimedia.org/wiki/File:Flag_of_Georgia_(1918–1921).svg",
        "licencia": "Dominio público", "autor": ""}
     ]
   }
   ```

   `desde` y `hasta` incluyen el año y son opcionales: sin ninguno, la bandera vale para todos los años de la entidad. Una entidad puede tener varias.
3. Corré `python manage.py descargar_banderas --solo-manuales` (no pide nada a internet).

En los años que cubre, una bandera a mano gana sobre las de Wikidata. Las claves que empiezan con `_` se ignoran.

Mejor ninguna que una falsa: mirá la página de la imagen en Commons, no solo su nombre. Muchas de imperios llevan arriba el aviso "Fictitious flag" o avisan en la descripción que son especulativas (la del Imperio mogol, la de los Wettin en Polonia-Lituania, la de los mamelucos).

Antes de sumar una imagen, revisá su licencia: el repo es público. Las banderas de estados suelen ser de dominio público, pero un dibujo de otra persona puede no serlo.

`descargar_banderas` lista al final las entidades vinculadas a Wikidata que se quedan sin bandera en algún año: es la lista de lo que conviene buscar a mano.
