# Periplo

Mapa y diario de viajes personal: un mapa que se pinta a medida que viajo, al estilo de los juegos de grand strategy.

La visión, el modelo de datos y las fases están en [CLAUDE.md](CLAUDE.md).

## Estado actual: las tres fases

**El mapa (Fase 1)**
- Mapa mundial en MapLibre con países y provincias de Natural Earth, y departamentos argentinos del IGN.
- Zoom semántico: de lejos se ven países, al acercarse aparecen las provincias y, en Argentina, desde el zoom 7 los departamentos.
- **Vista** (lentes, como en Victoria 3): Automática sigue el zoom; Países, Provincias y Departamentos fijan el nivel con cualquier zoom. Departamentos existe solo en Argentina; en el resto del mundo muestra provincias.
- Colores por estado:
  - papel sin pintar para sin visitar;
  - solo un contorno índigo para la lista de deseos;
  - color lleno para lo visitado;
  - otro color lleno para el hogar, donde viví.
- Viajes y visitas sincronizados desde Notion (bases Destinations y Lugares).
- Todo queda en la URL (año, lente, pestaña, lo elegido y la posición): al recargar se mantiene, se puede guardar un enlace y Atrás vuelve a lo anterior.

**El diario (Fase 2)**, desde el panel lateral, con cuatro pestañas (Viajes, Logros, Fichas y Números):
- **Viajes:** crear, editar y borrar. Los que vienen de Notion solo admiten editar fechas y notas. Lo que se visitó sin viaje aparece como "Lugares sueltos".
- **Elegir un viaje, un logro o una ficha** desde el panel resalta sus regiones en el mapa y lo acerca a ellas. Las regiones elegidas se ven en cualquier zoom; de lejos también se marca el país o la provincia que las contiene. Abrir una ficha haciendo click en el mapa no lo mueve. Un viaje elegido sigue resaltado mientras se mira otra pestaña o se lee una ficha, hasta que se vuelve a la lista.
- **Marcar en el mapa:** con un viaje abierto, cada click en una región avanza su estado: visitada → deseo → sin marcar. Marca el nivel que se ve (país, provincia o departamento).
- **Corregir a mano:** sin viaje, "Marcar en el mapa" (en la pestaña Viajes) avanza la marca de cada región: visitada → hogar → deseo → sin marca. La ficha tiene los mismos botones, más "No fui".
  - La marca le gana a lo que digan los viajes y Notion, pero no los borra: si la sacás, vuelve a verse lo de antes.
  - Si una marca esconde algo (bajar a deseo algo visitado), la app pregunta antes. El sync avisa qué marcas contradicen a Notion.
- **Fotos:**
  - subir JPG, PNG o WebP;
  - si tienen GPS en el EXIF, aparecen en el mapa (agrupadas cuando están cerca) y se ubican en su región;
  - si el viaje no tiene esa región, el panel ofrece sumarla.
- **Estadísticas:** países visitados, provincias argentinas, continentes y entidades históricas pisadas, con el detalle de provincias por país y de países por continente.
  - Solo cuentan las visitas realizadas, no los deseos.
  - Una visita a un departamento cuenta su provincia y su país: Tilcara suma Jujuy y Argentina.
- **Logros:** colecciones de regiones definidas en `mapa/logros.py` ("Las 24 jurisdicciones", "Las dos orillas del Bósforo"). Las rutas históricas también son logros, con un objetivo por etapa: "La Campaña Libertadora" sigue a San Martín de Mendoza a Guayaquil, y "La Ruta de la Seda" va de Chang'an a Constantinopla.

**La historia (Fase 3)**
- **Épocas:** un slider sobre el mapa recorre los snapshots de historical-basemaps, con el nombre de la época junto al año ("1815 · Era de las revoluciones", editable en `frontend/src/periodos.ts`). Arranca en el cambio de era, con los años anteriores plegados, y un botón los recorre solo hasta el presente. Cada región toma el color de la entidad que la ocupaba, distinto del de sus vecinas, y los nombres de esas entidades reemplazan a los países y provincias de hoy (en castellano para las ~650 más grandes y conocidas). Un panel cuenta las entidades cuyo territorio pisaste ese año.
- **Fichas de región:** click en una región abre su ficha, con texto en markdown escrito a mano, sus visitas, quién pasó por ahí y a qué entidad perteneció en cada época.
- **Personajes:** quién nació, vivió, escribió o está enterrado en cada lugar, en la ficha de la región. Salen de `backend/data/colecciones/`, un JSON por tema (por ahora, 17 matemáticos y 16 escritores), escrito a mano o con la skill `investigar-personajes`, que los investiga en Wikipedia; cómo sumar otros está en su `LEEME.md`. El chip Personajes los muestra en el mapa y cuenta con quiénes te cruzaste; mirando un año, aparece quién andaba por ahí.

## Estructura

```
backend/     Django + Django REST Framework + SQLite
  config/    proyecto Django (settings, urls)
  mapa/      app: modelos, reglas de cada dominio (epocas, estadisticas, logros…) y management commands
  mapa/vistas/  la API, un archivo por dominio: viajes, regiones, fichas, historia y numeros
  mapa/tests/   los tests, también por dominio
  mapa/middleware.py  quién puede escribir: solo esta máquina
  mapa/pantallas.py   cambia los errores de Django por las pantallas de Periplo (mapa/paginas_error/, generadas)
  data/entidades_es.json  nombres en castellano de las entidades históricas (escritos a mano)
  data/colecciones/       personajes y hechos ubicados en el mapa, un JSON por tema (a mano o con investigar-personajes)
  data/provincias_es.json correcciones a los nombres en castellano de las provincias
  data/raw/  descargas y GeoJSON completos (ignorado por git, se regenera)
  media/     fotos subidas y miniaturas (ignorado por git)
frontend/    React + TypeScript + Vite + MapLibre GL + TanStack Query + react-markdown
  src/tema/            temas visuales: todo color y toda fuente de la app ("Atlas de gabinete" por defecto)
  src/components/mapa/ el mapa: estilo (capas y expresiones), vista, fotos, leyenda y rosa de los vientos
  src/sw.js            el service worker: la copia sin conexión del celular
  e2e/                 los recorridos en Chrome: recorrido.mjs (la compu) y celular.mjs
  src/globo/           el globo terráqueo que aparece cuando algo falla
  src/pantallas/       las pantallas enteras de error; `npm run pantallas` genera las de Django y la de arranque
  public/geo/{paises,provincias,departamentos}.geojson   geometrías simplificadas (generadas y commiteadas)
```

## Requisitos

- Python 3.12+
- Node.js 22+

## Primera vez (Windows, PowerShell)

### 1. Dependencias

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
cd ..\frontend
npm install
cd ..
```

### 2. Secretos

```powershell
cd backend
Copy-Item .env.example .env
# Generá una SECRET_KEY y pegala en .env como DJANGO_SECRET_KEY:
.venv\Scripts\python -c "from django.core.management.utils import get_random_secret_key as k; print(k())"
```

> Los secretos (la `SECRET_KEY` de Django y, más adelante, el token de Notion) van en `backend/.env`, que git ignora. Nunca los escribas en `settings.py` ni en otro archivo versionado.

### 3. Base de datos y regiones

Desde `backend/`:

```powershell
.venv\Scripts\python manage.py migrate
.venv\Scripts\python manage.py descargar_natural_earth   # baja Natural Earth a data/raw/ (~20 MB)
.venv\Scripts\python manage.py descargar_departamentos_ign  # baja los departamentos del IGN (~140 MB)
.venv\Scripts\python manage.py cargar_regiones           # 256 países, 4594 provincias y 529 departamentos, con su área
.venv\Scripts\python manage.py descargar_historia        # snapshots de historical-basemaps a data/raw/historia/
.venv\Scripts\python manage.py cruzar_historia           # a qué entidad pertenecía cada región en cada año (~10 min)
.venv\Scripts\python manage.py sincronizar_notion        # viajes y visitas desde Notion (ver abajo)
.venv\Scripts\python manage.py createsuperuser           # para cargar viajes desde /admin/
```

Sin Notion, `cargar_ejemplo` carga un viaje de ejemplo (Salta, Jujuy y Tucumán), solo si el diario está vacío.

## Sincronizar con Notion

Configuración, una sola vez:

1. Creá una integración interna en https://www.notion.so/profile/integrations y poné su token en `backend/.env` como `NOTION_TOKEN`.
2. Compartí la página **Travel Planner** con la integración: menú `•••` → **Connections**. Así ve Destinations y Lugares.
3. Poné el ID de la base Destinations (los 32 caracteres de su URL) como `NOTION_DATABASE_ID`.

Después, cada vez que actualices Notion:

```powershell
cd backend
.venv\Scripts\python manage.py sincronizar_notion --dry-run   # muestra qué haría, sin guardar
.venv\Scripts\python manage.py sincronizar_notion
```

- Cada destino es un `Viaje`, y sus Lugares se vuelven `Visita` en la región donde caen sus coordenadas. Si un Lugar está "Planeado", se pinta como deseo.
- Los Lugares que no cuelgan de ningún destino se vuelven visitas sin viaje.
- Los destinos sin Place ni Lugares se ubican por nombre: primero contra las regiones y después con Nominatim. Nominatim solo acepta países, provincias y ciudades, y sus respuestas se guardan en caché en `data/raw/nominatim_cache.json`. Con `--sin-nominatim` no se hacen consultas externas: usa solo esa caché.
- El comando lista lo que no pudo ubicar ("Europa central", "Balcanes"…). Para esos casos, agregales `Place` en Notion o cargá la visita a mano en el admin.
- Las visitas que crea el sync se regeneran en cada corrida y las que cargues a mano no se tocan. Nunca borra viajes, y si un destino no se puede ubicar conserva las visitas que tenía.
- Si algo de lo que trae Notion parece un error, frena sin guardar: mucho menos que la última vez, la base Lugares vacía o un estado que no conoce. Si renombrás un estado en Notion, cambialo también en `backend/mapa/notion.py`. Con `--forzar` guarda igual.

## Levantarlo

Se necesitan dos terminales.

```powershell
# Backend: http://127.0.0.1:8000 (admin en /admin/)
cd backend
.venv\Scripts\python manage.py runserver
```

```powershell
# Frontend: http://localhost:5173
cd frontend
npm run dev
```

Vite reenvía las llamadas a `/api` hacia Django (ver `frontend/vite.config.ts`), así que el backend tiene que estar corriendo para que se pinten las regiones.

> Si preferís activar el entorno con `.venv\Scripts\Activate.ps1` y PowerShell lo bloquea, corré una vez `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. Los comandos de arriba no lo necesitan.

## En el celular

Periplo se puede leer en el teléfono, como una app instalada. **Desde ahí no se edita nada:** Django rechaza todo lo que escriba y el admin, aunque se arme el pedido a mano. Se llega por [Tailscale](https://tailscale.com), una red privada entre tus dispositivos: nada queda publicado en internet.

Una sola vez:

1. Instalá Tailscale en la compu y en el teléfono, con la misma cuenta.
2. En la [consola de Tailscale](https://login.tailscale.com/admin/dns), prendé **MagicDNS** y **HTTPS Certificates**. El nombre de la compu queda en un registro público de certificados: si dice algo tuyo, cambialo antes.
3. Poné ese nombre en `backend/.env`: `PERIPLO_HOSTS=compu.algo.ts.net`. Después **cortá Django con Ctrl+C y volvé a prenderlo**: con guardar el archivo no alcanza, y daría un error 400.
4. Compilá la app y publicala en tu red:

   ```powershell
   cd frontend
   npm run build
   tailscale serve --bg 8000
   ```

   `--bg` lo deja funcionando también después de reiniciar la compu. Si falta prender algo en la consola, el comando da el enlace.

5. En el iPhone, abrí `https://compu.algo.ts.net` en Safari y elegí **Compartir → Agregar a inicio**.

> Siempre `tailscale serve`, nunca `tailscale funnel`: `funnel` lo abre a todo internet.

Después:

- Con Django prendido, la app muestra lo de ahora. `npm run dev` no hace falta: Django sirve la app compilada.
- Si cambia el código, hay que volver a correr `npm run build`. El teléfono toma la versión nueva la próxima vez que se abra.
- **Con la compu apagada se ve igual**, con lo de la última vez que hubo conexión: el mapa, los viajes, las fichas de lo visitado, los logros y las miniaturas. El panel avisa de cuándo es y, cuando la compu vuelve, se actualiza solo. Las fotos en grande necesitan conexión, y de los mapas históricos quedan los años que ya miraste. Antes de salir, abrila una vez y esperá el "Guardado para verlo sin conexión" que aparece al final del panel. Si no pudo guardar todo, o no hay lugar en el teléfono, lo dice ahí mismo.
- Esa copia vive en el teléfono: quien lo desbloquee la puede ver. Se va al borrar la app. Lo que borres en la compu, una foto por ejemplo, se va del teléfono la próxima vez que se conecte.
- Para dejar de compartirla: `tailscale serve reset` (saca todo lo que esa compu comparte con `serve`).

## Respaldos

Las fichas, las fotos, las marcas y las visitas cargadas a mano viven solo en `db.sqlite3` y `media/`, que no están en git.
El servidor las guarda solo en un `.zip` si el último respaldo tiene más de 7 días (lo mira al arrancar y cada 6 horas mientras siga prendido), y conserva los últimos 8 automáticos, más uno viejo si lleva algo que esos ya no tienen (los hechos a mano no se borran nunca). Las regiones y la capa histórica no van: salen de los comandos de datos.

Por defecto quedan en `backend/respaldos/`, en el mismo disco. Para que sobrevivan a una rotura, apuntá `RESPALDOS_DIR` en `backend/.env` a otro disco o a una carpeta sincronizada.

Para hacer uno a mano:

```powershell
python manage.py respaldar                       # queda en backend/respaldos/
python manage.py respaldar --destino D:/respaldos # mejor: en otro disco o en una carpeta sincronizada
```

Para restaurar, con las regiones ya cargadas:

```powershell
python manage.py restaurar D:/respaldos/periplo-20261221-103000.zip
```

Deja el diario **exactamente como estaba en ese respaldo**: lo que hayas cargado después se va. Por eso, con el diario en
uso pide `--reemplazar`, y antes respalda lo que haya. Sirve con respaldos de versiones anteriores de la app; si alguna
región ya no existe, el resto entra igual y lo que quedó afuera se lista al final.

Lo que estás escribiendo y todavía no guardaste (una ficha, un viaje) queda en el navegador hasta que lo guardes
o lo descartes, pero no entra en estos respaldos.

## Tests

Para correr todas las verificaciones de una vez (Ruff, migraciones, tests, el contrato entre la API y la app, las pantallas de error al día, TypeScript, Oxlint, build y dos recorridos de la app en Chrome sin ventana, uno en la compu y otro del tamaño de un iPhone, que solo miran y no guardan nada):

```powershell
python verificar.py
```

`backend/requirements.lock.txt` fija las versiones exactas con las que se probó, Ruff incluido;
`requirements.txt` tiene solo las dependencias directas.

```powershell
cd backend
.venv\Scripts\python manage.py test mapa
```

```powershell
cd frontend
npm test   # vitest: el resaltado de lo elegido, las capas del mapa y que todo color salga del tema
```

### En GitHub

Nada entra a `main` sin pasar por un PR con dos checks:

- `verificar` corre `verificar.py` en una máquina limpia.
- `revision`: Claude revisa el PR contra `CLAUDE.md`, deja un comentario con qué cambia y qué riesgo tiene, y da un veredicto.

Si los dos dan verde, el PR se mergea solo. Si la revisión dice `tu_ok` (el PR toca la configuración del proyecto, migraciones que transforman datos, Notion o dependencias), espera a que lo mire y lo mergee a mano.

## Datos geográficos

`descargar_natural_earth`:

1. Descarga admin-0 (países) y admin-1 (provincias) a escala 10m en `backend/data/raw/`, que funciona como caché.
2. Normaliza los campos con geopandas: `codigo`, `nombre`, `padre` y `continente`.
   - Los países usan `ADM0_A3` (por ejemplo `ARG`).
   - Las provincias usan ISO 3166-2 (por ejemplo `AR-A`) cuando es válido y único; si no, `adm1_code` de Natural Earth.
3. Guarda los GeoJSON completos en `data/raw/` y los simplifica con mapshaper hacia `frontend/public/geo/`, preservando las fronteras compartidas.

Opciones: `--simplificar-paises 15%`, `--simplificar-provincias 15%` (el default es 10%) y `--forzar-descarga`.

`descargar_departamentos_ign`:

1. Baja la capa **Departamento** del IGN por WFS. Son 529 departamentos, partidos y comunas.
2. Arma el código a partir del código INDEC (`AR-66028`) y deduce la provincia de sus dos primeros dígitos (`66` es Salta, `AR-A`).
3. Simplifica al 1% con `--simplificar` como opción, lo que da unos 1,3 MB.

Incluye Antártida Argentina e Islas del Atlántico Sur tal como las publica el IGN.

**Islas del Atlántico Sur:** Malvinas, Georgias del Sur y Sandwich del Sur son territorio argentino en todos los niveles del mapa. Natural Earth las trae como territorios británicos aparte (`FLK` y `SGS`). `descargar_natural_earth` las integra al país `ARG` y a la provincia de Tierra del Fuego (`AR-V`). Si `FLK` o `SGS` quedaran en la base, `cargar_regiones` los borra.

**Nombres de las provincias:** salen en castellano (Baja Sajonia, Praga). Si alguno está mal, se corrige en `data/provincias_es.json` por código y se vuelven a correr `descargar_natural_earth`, `generar_rotulos` y `cargar_regiones`; los zips ya bajados se reusan.

`cargar_regiones` lee los GeoJSON completos, calcula el área en la proyección de áreas iguales Mollweide y hace upsert por `codigo`, así que se puede correr varias veces. Si existe el GeoJSON de departamentos, los carga también.

`descargar_historia` y `cruzar_historia`:

1. `descargar_historia` baja los snapshots de historical-basemaps (54 años, del 123000 a. C. al 2010) y deja una fila por entidad en `data/raw/historia/<año>.geojson`. Acepta `--desde` y `--hasta`.
2. `cruzar_historia` intersecta cada región con cada snapshot en Mollweide y guarda el porcentaje de superficie de cada entidad. Acepta `--anios`, `--umbral` (1% por defecto) y `--max-distancia-km`.
3. De cada entidad en cada año guarda además dónde va su nombre y su tono: la aguada con la que se pinta, distinta de la de sus vecinas.
4. Al terminar aplica los nombres de `data/entidades_es.json`. Después de editar ese archivo, `traducir_entidades` los vuelve a aplicar sin cruzar todo.

Las fronteras de historical-basemaps son aproximadas y su licencia es GPL-3.0: los datos derivados quedan en la base y en `data/raw/`, fuera del repo.

El sync con Notion ubica los **Lugares** argentinos en su departamento (Tilcara, General Pueyrredón…). Los **Destinos** quedan a nivel provincia, porque "Catamarca" se refiere a toda la provincia.

## Fuentes de datos

- [Natural Earth](https://www.naturalearthdata.com/): países y provincias del mundo, de dominio público.
- **FUENTE: Instituto Geográfico Nacional de la República Argentina**: capa Departamento, con la geometría modificada por última vez el 11/11/2019, de [Capas SIG](https://www.ign.gob.ar/NuestrasActividades/InformacionGeoespacial/CapasSIG).
  - Uso y redistribución libres y gratuitos, citando la fuente y la fecha; el mapa lo hace en sus créditos.
  - Este proyecto no está asociado ni avalado por el IGN.
- [historical-basemaps](https://github.com/aourednik/historical-basemaps): fronteras históricas aproximadas, GPL-3.0.
- [Nominatim](https://nominatim.org/) / OpenStreetMap: geocodificación de nombres, respetando su política de uso (1 pedido por segundo).
- API de Notion: bases Destinations y Lugares del Travel Planner.
