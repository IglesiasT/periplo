# Colecciones: quién pasó por cada lugar

Un archivo `.json` por tema. Se escriben a mano y son la única fuente: nada de esto se guarda en la base ni se baja de internet. Lo que está acá se ve en la ficha de cada región ("Quién pasó por acá"), en el mapa con el chip Personajes y al mirar un año.

Para sumar un tema alcanza con un archivo nuevo; para sacarlo, con borrarlo.

```json
{
  "nombre": "Matemáticos",
  "personas": {"gauss": {"nombre": "Carl Friedrich Gauss"}},
  "hechos": [
    {"persona": "gauss", "tipo": "trabajo", "desde": 1809, "hasta": 1855, "lugar": "Gotinga",
     "lat": 51.534, "lon": 9.936, "region": "DE-NI",
     "texto": "Dirigió el observatorio hasta su muerte.",
     "fuente": "https://es.wikipedia.org/wiki/Carl_Friedrich_Gauss"}
  ]
}
```

- `personas`: el mapa escribe el apellido junto al rombo, que es la última palabra de `nombre`. Si no alcanza, se agrega `corto`: `{"nombre": "Gabriel García Márquez", "corto": "García Márquez"}`.
- `persona`: opcional, una de las claves de `personas`. Sin ella, el hecho va bajo "Curiosidades".
- `tipo`: `nacimiento`, `muerte`, `tumba`, `vivio`, `estudio`, `trabajo`, `obra` o `curiosidad`.
  - Para "te cruzaste con…" no cuentan `obra` ni `curiosidad`: pueden ser de un lugar donde la persona nunca estuvo.
- `desde` y `hasta`: años; los a. C. van en negativo. `hasta` es opcional.
- `lugar`, `lat`, `lon`: una ciudad o un sitio concreto. "Francia" no sirve: el punto caería en cualquier lado.
- `region`: no hace falta escribirla, la completa el comando de abajo.
- `fuente`: el enlace a su artículo de Wikipedia. Es solo la cita: la app no lo abre.

Después de editar:

```powershell
.venv\Scripts\python manage.py revisar_colecciones
```

Avisa qué está mal y en qué hecho, y completa las regiones con los mapas del repo. Con recargar la página se ve. Un archivo con errores no se muestra, pero los demás sí.
