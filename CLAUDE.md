# Periplo: mapa y diario de viajes personal

Definicion de la RAE: Periplo (del griego períplous, que significa «navegación alrededor») es un viaje o un recorrido en el que se visitan varios lugares.

## Visión

Registro personal que acompaña mis viajes y cruza tres intereses: los juegos de "pintar mapas" (grand strategy tipo Victoria 3), la historia y la geografía, y viajar por el mundo.

- Uso **personal y local**: lo veo en la compu, sin usuarios, sin deploy ni perfil público por ahora. En el celular se lee, por Tailscale, y no se edita (ver "En el celular").
- **Notion sigue siendo donde planifico** los viajes (base "Destinations" dentro de Travel Planner). Este proyecto es el "después": el mapa, el diario y la capa histórica.
- Se construye en 3 capas o fases, en orden: **mapa que se pinta → diario → historia**.

## Stack

- **Backend:** Django + Django REST Framework + SQLite. SQLite alcanza para un uso personal local.
- **Frontend:** React + TypeScript + Vite, con **MapLibre GL** para el mapa.
  - **Todo color y toda fuente salen del tema** (`frontend/src/tema/`). No escribir colores en el CSS ni en los componentes: el CSS usa las variables que escribe el tema (`var(--papel)`), y el estilo del mapa se arma con `crearEstilo(tema)`. Para sumar un tema: un archivo nuevo con un `Tema` completo y una línea en `TEMAS`. Los tests (`npm test`) fallan si aparece un color fuera del tema, si el texto no se lee sobre el papel o lo visitado no se separa de la tierra, y si la letra de etiqueta (versalitas o mayúsculas) aparece fuera de las pestañas y los títulos de sección.
  - Un tema también decide la forma (`forma`: radios, letra de las etiquetas, tamaño base), lo que cambia el layout o qué se dibuja (`rasgos`: pestañas, sello, rosa de los vientos), su superficie (`textura`: grano, viñeta, retícula o trama sobre el mapa, y el filete de lámina) y sus textos (`voz`). Los ornamentos que son solo de un tema van al final de `index.css`, bajo `:root[data-tema='…']`.
  - Las banderas traen sus propios colores: cada tema las filtra con `forma.filtroBandera` (sepia en Atlas, gris en Consola y Matriz).
  - La vitrina de logros la pinta **Three.js** en un canvas, así que sus colores y letras salen de `tema.vitrina`. Tiene cuatro estilos: `gabinete` (madera, latón y dioramas pintados; el Atlas), `holograma` (una sala de proyección; Órbita y Consola, cada uno con su paleta), `maqueta` (maquetas blancas con vidrio de color, en una galería clara; Cristal) y `plano` (un plano técnico, sin luces ni sombras; Matriz).
  - Temas: Atlas de gabinete (por defecto), Órbita, Consola, Cristal y Matriz. Se cambian a mano con los puntos al pie del panel; la elección se recuerda en el navegador. Cambiar de tema crea otro mapa en la misma posición.
  - **Cuando algo falla, se rompe solo esa zona:** cada parte grande de la pantalla va adentro de una `BarreraDeErrores` con su `zona` (el mapa, sus mandos, la vitrina, lo que muestra el panel); la de `main.tsx` es la última red. Los errores se cuentan en castellano y con qué hacer (`src/fallos.ts`), nunca con el texto del navegador, y lo que no cargó lleva su Reintentar (`ErrorDeCarga`). Una respuesta con otra forma es un error de ese pedido (`pedirLista` y `pedirObjeto`, en `api.ts`), no algo que llegue a los componentes. Lo que se lee de `localStorage` se valida antes de usarlo: puede ser de una versión anterior.
  - **Nunca se ve una pantalla de error que no sea la nuestra** (el globo terráqueo; sus escenas, en `DESIGN.md`):
    - Lo que contesta Django: `PantallasDeErrorMiddleware` (`mapa/pantallas.py`), el primero de `MIDDLEWARE`, cambia cualquier error por la pantalla o, si lo pidió la app, por un JSON. No depende de `DEBUG`, y el detalle sigue saliendo en la consola. `/static/` pasa por las URLs (`mapa/management/commands/runserver.py`) para que tampoco se escape.
    - La app que no arranca: la pantalla va escrita en `index.html` (la suma Vite) y se ve si `#root` queda vacío.
    - Un error suelto, fuera del dibujo (un click, algo de fondo): aviso flotante (`avisarSueltos`, en `avisos.ts`).
    - Las pantallas de fuera de la app son HTML generado desde los mismos componentes y temas (`src/pantallas/generar.tsx`). Después de cambiar un tema, el globo o `src/pantallas/`, correr `npm run pantallas`; `verificar.py` falla si quedaron viejas. No se editan a mano.
- **En el celular** (el diseño, en `DESIGN.md`; cómo llega al teléfono, en el `README.md`). Son dos cosas distintas que no hay que mezclar:
  - **El ancho decide el diseño.** Hasta 640px (`useCelular` y el `@media` de `index.css`) el panel es una hoja que sube desde abajo (`hoja.ts`), sin vitrina ni Exportar. Desde 641px no cambia nada.
  - **Por dónde se entra decide si se puede editar.** Fuera de `localhost`, `SOLO_LECTURA` (`lectura.ts`) saca todo lo que edita, y `SoloLecturaDesdeAfueraMiddleware` rechaza lo que escriba y el admin. Un botón o un formulario nuevo que guarda algo tiene que mirar `SOLO_LECTURA`; un POST que no guarda nada se suma a `LECTURAS_POR_POST` y a `sw.js`.
  - Django sirve la app compilada (`mapa/vistas/app.py`) y el service worker (`src/sw.js`) guarda una copia para verla con la compu apagada: primero la compu y, si no está, lo guardado, con aviso; lo que no se guardó se dice enseguida (504). Que un pedido tarde no es que la compu esté apagada: el service worker se lo pregunta. Qué se guarda de antemano, cuándo se renueva y qué se borra lo decide `copia.ts`, que dice "Guardado" solo si está todo. En la compu no se registra.
  - La página de error de desarrollo de Django tiene los ajustes, con datos personales. No se ve nunca (las pantallas de error, más arriba); si eso fallara, `mapa/errores.py` igual no le manda el detalle a otro dispositivo.
  - `tailscale serve`, nunca `funnel`.
- **Procesamiento geográfico:** scripts Python con **geopandas / shapely**, ejecutados como *management commands* de Django. Precalculan una sola vez los datos pesados (áreas, intersecciones con fronteras históricas) y guardan el resultado en la base. **No usar PostGIS ni GeoDjango.**
- **Notion:** la sincronización la hace el backend. La API de Notion no admite llamadas desde el navegador (CORS) y el token tiene que quedar del lado del servidor, en una variable de entorno.

## Modelo de datos inicial

Las geometrías **no** se guardan en la base: viven en archivos GeoJSON (simplificados) que sirve el backend o el frontend. La base guarda identificadores, relaciones y valores precalculados.

### Fases 1 y 2

- **`Region`**
  - `nivel`: país, provincia o departamento
  - `nombre`: en castellano. El de las provincias sale del `name_es` de Natural Earth, limpiado por `mapa/nombres_provincias.py`; lo que quede mal se corrige en `backend/data/provincias_es.json`
  - `codigo`: es el que lo vincula con la geometría del GeoJSON
    - Países: `ADM0_A3` de Natural Earth (`ARG`).
    - Provincias: ISO 3166-2 (`AR-A`). Si el ISO falta o está repetido, `adm1_code` de Natural Earth.
    - Departamentos argentinos: `AR-` + código INDEC de 5 dígitos (`AR-66028`). ISO 3166-2 no llega a ese nivel en Argentina.
  - `padre`: FK a `Region`, nullable
  - `area_km2`: precalculada en una proyección de áreas iguales
  - `continente`: solo en países, viene de Natural Earth
  - `encuadre`: recuadro `[oeste, sur, este, norte]` al que se acerca el mapa al elegirla. Toma la parte más grande y las que están a menos de 5° encadenadas, para dejar afuera territorios lejanos (la Guayana de Francia, la Isla de Pascua de Chile)
- **`Viaje`**
  - `nombre`, `fecha_inicio`, `fecha_fin`
  - `estado`: deseo, investigando, en curso o hecho; refleja el `Status` de Notion. Es descriptivo: lo que se pinta lo decide `Visita.realizada`
  - `notion_id`: nullable; vincula el viaje con su página de Notion
  - `notas`
- **`Visita`**
  - `viaje`: FK, nullable; un lugar puede estar visitado sin estar asociado a un viaje
  - `region`: FK
  - `realizada`: si es verdadero se pinta como visitada; si es falso, todavía no fui y se pinta como deseo
  - `desde_notion`: la creó el sync, que la regenera en cada corrida
- **`Marca`**: lo que digo yo de una región, marcado a mano en el mapa. Ver "Visitas y marcas" más abajo.
  - `region`: OneToOne, protegida como la ficha
  - `estado`: visitada, hogar (viví ahí), deseo o ninguno ("no fui")
  - `actualizada`
- **`Foto`**
  - `viaje`: FK
  - `archivo` y `miniatura`: van a `backend/media/`, que está fuera del repo
  - `lat`, `lon` y `tomada_en`: opcionales; se leen del EXIF si están
  - `region`: región donde cae la foto, calculada al subirla
  - `descripcion`

### Visitas y marcas: dos fuentes

Lo que se pinta sale de dos fuentes que pueden no coincidir: las **visitas** (de los viajes y de Notion) y las **marcas** (lo corregido a mano). Las reglas (`mapa/estados.py`, y `frontend/src/conflictos.ts` para los avisos):

1. **La marca de una región le gana a las visitas a esa misma región**, en el mapa, en Números, en Logros y en la historia. Lo de sus hijas sigue subiendo como siempre: si marco Tucumán "no fui" pero Tafí del Valle está visitada, Tucumán se pinta igual.
2. **Hogar se pinta solo en la región marcada**; hacia arriba sube como visitada, y cuenta como visitada en todo lo demás.
3. **Una marca nunca borra visitas**, y el sync de Notion no toca las marcas. Al sacar una marca vuelve a verse lo que dicen las visitas.
4. **Agregar no pregunta; pisar o perder algo, sí**, con el modal del tema (`components/Confirmacion.tsx`, nunca `window.confirm`):
   - una marca que esconde lo que dicen las visitas (deseo o "no fui" sobre algo visitado);
   - sacar una marca que cambia lo que se ve, o sacar o cambiar un hogar;
   - quitar una visita realizada de un viaje o bajarla a deseo marcando en el mapa (salvo la que se acaba de marcar), borrar un viaje, una foto o una ficha.
5. **Las dos fuentes siempre se ven**: la ficha muestra qué dicen las visitas cuando no coinciden con la marca, y `sincronizar_notion` lista al final las marcas que contradicen lo que trajo.

### Fase 3

- **`EntidadPoliticaHistorica`**: imperio, reino, estado o cultura que aparece en los snapshots históricos.
  - `nombre`: tal cual viene en historical-basemaps; identifica a la entidad en todos los años
  - `nombre_es`: opcional, sale de `backend/data/entidades_es.json`
- **`BanderaHistorica`**: una bandera de una entidad, con los años en que se usó (`desde`, `hasta`), su archivo, origen (Wikidata o a mano), licencia y autor. Ver "Banderas históricas" más abajo.
- **`EntidadEpoca`**: cada entidad en cada año; lo calcula `cruzar_historia` desde la geometría de historical-basemaps (GPL), así que queda en la base y no en el repo.
  - `anio`, `entidad`: FK
  - `lon`, `lat`: dónde va su nombre en el mapa (centro visual de su parte más grande)
  - `area_km2`: decide desde qué zoom se rotula
  - `tono`: qué aguada del tema le toca, distinta de la de sus vecinas; cada entidad conserva su color de siempre salvo que choque con una vecina. Por eso cada tema tiene que tener al menos 10 aguadas.
- **`RegionEpoca`**: a qué entidad pertenecía cada región en cada año disponible.
  - `region`: FK
  - `anio`
  - `entidad`: FK a `EntidadPoliticaHistorica`
  - `porcentaje_superficie`: opcional, para regiones que caen entre dos entidades
- **`FichaRegion`**: texto en markdown escrito a mano sobre una región.
  - `region`: OneToOne, protegida: `cargar_regiones` no puede borrar una región con ficha
  - `texto`, `creada`, `actualizada`
- Las rutas históricas (Ruta de la Seda, Camino del Inca, la Campaña Libertadora) **no tienen modelo**: son logros definidos en código, con un objetivo por etapa.

## Fases

### Fase 1: el mapa que se pinta

1. Descargar **Natural Earth** en sus niveles admin-0 (países) y admin-1 (provincias). Simplificar las geometrías con **mapshaper** para que el navegador las maneje sin problemas.
   - **Las Islas del Atlántico Sur (Malvinas, Georgias del Sur y Sandwich del Sur) son territorio argentino en todos los niveles del mapa.** Natural Earth las trae como territorios británicos aparte (`FLK`, `SGS`). Al descargar, se integran al país `ARG` y a la provincia de Tierra del Fuego, Antártida e Islas del Atlántico Sur (`AR-V`), igual que en la capa del IGN.
   - No usar el archivo "punto de vista argentino" de Natural Earth (`ne_10m_admin_0_countries_arg`): tiene errores (le agrega Barbados a Uruguay) y cambia otras disputas ajenas al proyecto.
2. Escribir un management command que parsee esos GeoJSON y cargue las `Region`, con su jerarquía y el área precalculada.
3. Armar el mapa en MapLibre con colores por estado:
   - Gris: no visitado ("niebla de guerra").
   - Contorno o semitransparente: lista de deseos.
   - Color lleno: visitado.
   - Otro color lleno: hogar, donde viví.
4. Agregar zoom semántico: con zoom lejano se ven países y al acercarse aparecen las provincias, como el mapa de estados de Victoria 3.
   - Lentes, como los modos de mapa de Victoria 3: la automática es el zoom semántico; las de países, provincias y departamentos fijan el nivel con cualquier zoom. Cada lente es un par de umbrales de zoom (`UMBRALES` en `estilo.ts`) y cambiarla no recarga el mapa.
   - Mirando un año, la automática pasa antes a provincias: a nivel de país, cada país de hoy toma una sola entidad (Alemania en 1815 sería toda Prusia). En esa franja (entre el umbral de la época y el de siempre) el mapa se lee como países: las fronteras internas de hoy se atenúan, para que manden los colores de las entidades, y el popup nombra solo la entidad. Desde el zoom de provincias de siempre, o con la lente Provincias, sus fronteras se ven enteras. En un año el popup no lleva la bandera de hoy.
   - El año, la lente y lo elegido viven en la URL (`url.ts`) y la posición en el hash (`vista.ts`): recargar o abrir un enlace vuelve a lo mismo. Elegir algo agrega una entrada al historial; mover el slider o cambiar la lente, no.
5. Sincronizar con Notion: un management command lee la base **Destinations** y crea viajes y deseos.
   - Propiedades de la base: `Name` (title), `Status` (status: Not started / Investigando / In progress / Done!), `Place` (place, con lat/lon), `Tags` (multi-select por continente, Argentina o Concert), `Lugares` (relación con la base Lugares).
   - La API pública sí expone `Place` con `lat`/`lon`. La base **Lugares** también tiene `Place` y un `Estado` (Visitado / Planeado), que es el que decide si una visita está realizada. "In progress" significa "planificando", no "viajando".
   - Orden para ubicar: `Place` de los Lugares → `Place` del destino → nombre contra las `Region` → **Nominatim**, aceptando solo resultados de tipo país, provincia o ciudad. Las coordenadas se traducen a región con point-in-polygon.
   - Lo que falta en Notion no borra: un viaje que ya no está conserva sus visitas. Antes de escribir hace un respaldo (`periplo-notion-*.zip`, queda el primero de cada uno de los últimos 3 días con sync). Un destino que esta vez no se pudo ubicar conserva sus visitas. Frena sin guardar si Notion trae mucho menos que la última vez, si Lugares llega vacía o si aparece un estado desconocido (`--forzar` para seguir igual).
6. Al final de la fase, cargar el nivel departamento de Argentina con la capa **Departamento del IGN**, que trae el código INDEC (campo `in1`).
   - Los dos primeros dígitos del código INDEC identifican la provincia, y con eso se arma la jerarquía.
   - Se usa IGN y no GADM porque es la fuente oficial y su licencia permite redistribuir, así que se puede commitear el GeoJSON derivado. GADM prohíbe la redistribución.
   - Para otros países, evaluar la fuente caso por caso, revisando siempre la licencia antes de commitear datos derivados.

### Fase 2: el diario

1. CRUD de viajes y visitas desde el frontend, idealmente haciendo click en el mapa para marcar regiones.
   - El panel tiene cuatro pestañas: Viajes, Logros, Fichas y Números.
   - El mapa ocupa toda la ventana y el panel flota encima, en todos los temas. La app arranca con el panel plegado en una cartela ("Periplo · 4 países"); se abre con un click, si la URL trae algo elegido o al elegir una región en el mapa. No se recuerda entre visitas.
   - Al pie del mapa va una barra de chips: Época (un reloj), Mi periplo, Personajes, Vista (dos íconos) y Exportar, con la leyenda al final, atenuada hasta pasarle el mouse. El slider y la repetición suben como tarjeta al abrirlos. Los íconos están en `components/Iconos.tsx`.
   - Viajes es una línea de tiempo por año, con los planes aparte como "Próximos"; Números pone los países en grande y el resto en frases.
   - Movimiento: lo que se pinta entra como tinta (`components/mapa/tinta.ts`), las cifras de países cuentan (`hooks/useContador.ts`) y lo que se abre entra con un fundido. Todo se apaga con `prefers-reduced-motion`.
   - Momentos: al marcar, la tinta sale del click como una onda (`Mapa.tsx`); un logro recién completado aparece en un cartel breve arriba al centro (`components/CartelLogro.tsx`, `logros.recienCompletos`), sin marcarlo como visto; el viaje elegido respira (`components/mapa/respiracion.ts`); y al cambiar de tema el mapa nuevo aparece fundiéndose. Los colores entre un año y otro no se funden: MapLibre no anima colores que dependen de cada región.
   - Con un viaje abierto, "Marcar en el mapa" agrega regiones a ese viaje. Sin viaje, marca las regiones sueltas (visitada → hogar → deseo → sin marca); la ficha de cada región también tiene los botones Fui, Viví acá, Quiero ir y No fui.
   - Un viaje elegido sigue resaltado mientras se mira otra pestaña o se lee una ficha: se deselecciona solo con "← Viajes". Una ficha se abre encima de lo que haya, con un enlace para volver.
2. Fotos: subida local. Si tienen GPS en el EXIF, se ubican solas en el mapa.
3. Estadísticas: países visitados, provincias argentinas, continentes y entidades históricas pisadas.
   - Las rutas de viaje (GPX, KML o dibujadas) y las cifras en km o km² se probaron y se sacaron: no aportaban.
4. Mi periplo, la repetición del mapa (`mapa/repeticion.py`, `frontend/src/repeticion.ts`): el mapa se pinta viaje por viaje, en orden de `fecha_inicio`, como la repetición de una partida.
   - Arranca con lo que no tiene fecha (hogares, visitas sueltas, viajes sin fecha) y termina en el mapa de hoy. Solo pinta lo visitado, con las marcas aplicadas. La cámara no se mueve.
   - Va junto al selector de Época y no se mezcla con él: arrancar una apaga la otra. No va a la URL.
5. Lo escrito a mano no se pierde:
   - Lo que no se guardó todavía (fichas, formularios de viaje) queda en el navegador: `hooks/useBorrador.ts`. Al guardar, el borrador se va solo si no se siguió escribiendo (`soltarBorrador`), y descartarlo pregunta.
   - Lo que se guarda no pisa lo que no se vio: el formulario manda solo lo que cambió, con lo que decía al empezar (`antes`); si ya no dice eso, la API contesta 409 (`mapa/conflictos.py`) y la app pregunta.
   - Un guardado que falla se avisa siempre, aunque ya se esté en otra pantalla: cada mutación dice en `meta.que` qué era (`main.tsx`, `avisos.ts`).
   - `manage.py respaldar` guarda viajes, visitas, marcas, fichas y fotos en un `.zip`. El servidor hace uno solo si el último tiene más de 7 días: lo mira al arrancar y cada 6 horas (`mapa/respaldos.py`), en `RESPALDOS_DIR`. `manage.py restaurar` vuelve a uno: reemplaza el diario entero, y con el diario en uso pide `--reemplazar` y respalda antes.
   - Todo lo que borra o pisa se prueba en `mapa/tests/test_perdidas.py`, con la fuente vacía, cortada o fallando a la mitad. Un modelo o un campo nuevo que se escribe a mano se suma a `respaldos.MODELOS` y a `DiarioDePrueba` (`mapa/tests/diario.py`).
5. Exportar el mapa como imagen, para compartirlo: el botón Exportar arma una "lámina" PNG (`components/Exportar.tsx`).
   - El mapa se rinde en un MapLibre aparte, fuera de pantalla (`mapa/rendir.ts`), y se compone en un canvas 2D con marco, título, cifras, leyenda y atribución (`src/lamina/`). Todo color y toda fuente salen del tema, como en el resto.
   - El título sigue a lo que se mira: un año, un viaje elegido o el mapa entero. Formatos cuadrado, vertical y horizontal; encuadre de lo que se ve, del viaje entero o de todo lo visitado. Con un viaje elegido arranca encuadrando el viaje.
   - **El hogar viene oculto** (se pinta como visitado) y las fotos apagadas: la imagen se comparte y no tiene por qué decir dónde vivo.

### Fase 3: la historia

1. Descargar **historical-basemaps** (github.com/aourednik/historical-basemaps): GeoJSON del mundo en distintos años (1500, 1700, 1800, 1900, etc.).
2. Escribir un management command que cruce cada `Region` con cada snapshot y guarde el resultado en `EntidadPoliticaHistorica` y `RegionEpoca`.
   - Para regiones grandes, usar centroide o porcentaje de superficie, porque una región puede caer entre dos entidades.
3. Agregar un slider de años sobre mi mapa y un panel del tipo "en 1800 pisaste territorio de X entidades".
   - Junto al año va el nombre de la época ("1815 · Era de las revoluciones"), de la tabla editable `frontend/src/periodos.ts`.
   - El slider arranca en el cambio de era, con los años anteriores plegados (`paradas.ts`). El botón de reproducir recorre los años hasta el presente.
4. Fichas de región: texto en markdown escrito a mano al visitar cada lugar. No automatizarlo de entrada.
5. Rutas históricas y logros: se definen en código como conjuntos de regiones requeridas, y el progreso se calcula contra mis `Visita`.
   - Ejemplos de logros: "las 24 jurisdicciones argentinas", "los ocho países del Pacto de Varsovia", "las dos orillas del Bósforo".
   - Una ruta histórica es un logro con un objetivo por etapa: "La Campaña Libertadora" sigue a San Martín de Mendoza a Guayaquil.
   - **La vitrina** (`frontend/src/vitrina/`, `components/Vitrina.tsx`): en la pestaña Logros, una vitrina en 3D ocupa el lugar del mapa, con un diorama por logro. Son tres estantes que crecen a lo ancho, como una pared larga: la vista general muestra unas cuatro columnas y la rueda la recorre hacia los costados. Arriba a la izquierda dice cuántos están completos; al elegir un logro, su ficha va a la derecha, con anterior y siguiente (también las flechas del teclado; Escape vuelve a la vitrina entera), y "Ver en el mapa" vuelve al mapa con el logro resaltado. Three.js se baja recién al abrirla.
     - Cada diorama es un archivo de `dioramas/`, y cada pieza suya pertenece a un objetivo, reconocido por su región (`ARG`, `AR-A`). Los dioramas son los mismos en todos los estilos; cómo se ven lo decide `estilos/`, según el dueño de cada pieza (un objetivo cumplido o no, la escenografía, el logro completo), y lo común (estantes, cámara, clicks) está en `escena.ts`.
     - En el gabinete, lo cumplido se construye y lo que falta queda grabado en líneas; un logro conseguido pasa su pedestal a latón y lleva lacre. La lámpara de cada nicho va pintada: más luces harían que los shaders tarden segundos en compilar. En los hologramas, lo cumplido se proyecta con el color de lo visitado y lo que falta es una señal punteada con el color del deseo; un logro completo lleva anillos y un escudo. En la maqueta, la escenografía es blanca, lo cumplido es vidrio del color de lo visitado y lo que falta, acrílico esmerilado con el canto del color del deseo; cada logro va en una urna y uno completo enciende un anillo en la base. En el plano, todo es papel con el canto en tinta: lo cumplido va relleno del color de lo visitado y lo que falta en línea de trazos; uno completo pinta el canto de su zócalo y lleva un sello.
     - Con el panel flotando encima (Órbita, Cristal), la vista se centra en lo que queda libre.
     - Lo cumplido desde la última visita se construye con una animación; lo visto se recuerda en el navegador (`vistos.ts`).
     - Los logros sin diorama muestran el pedestal tapado con una funda (gabinete), estática (hologramas), un bloque esmerilado (maqueta) o una caja con su cruz (plano). Se suman con la skill `crear-diorama`: un archivo nuevo en `dioramas/`, una línea en `DIORAMAS` (`dioramas/index.ts`) y sus objetivos en `simulado.ts`.
     - `npm run dioramas -- roma` captura uno en los 5 temas con avance simulado (nada, la mitad, completo) y antes lo revisa: una pieza por objetivo, colores del tema, medidas. No necesita servidores ni toca la base; los PNG van a `frontend/capturas/`, fuera del repo.

6. Banderas históricas (`mapa/banderas_historicas.py`): mirando un año, el popup y la lista de entidades pisadas muestran la bandera que usaba cada entidad ese año, con el filtro del tema y el autor y la licencia al pasar el mouse. No van en la lámina ni como íconos en el mapa.
   - `vincular_wikidata` une cada entidad con su ítem de Wikidata en `backend/data/entidades_wikidata.json`, editable a mano: un ítem, `null`, o tramos `[{"qid", "desde", "hasta"}]` cuando la entidad cambió de estado (Baviera electorado → reino).
   - `descargar_banderas` trae de Wikidata las banderas de cada ítem con sus fechas y las imágenes de Commons, y las deja en `backend/banderas/` (fuera del repo y del respaldo: se pueden volver a bajar). Un SVG chico queda tal cual; lo demás pasa a WebP de 64 px de alto. Lo ya bajado no se baja de nuevo. Al final lista las entidades que se quedan sin bandera en algún año.
   - Las que faltan se cargan a mano en `backend/data/banderas_manuales/` (sí va al repo; ver su `LEEME.md`) y se aplican con `descargar_banderas --solo-manuales`. En los años que cubre, una bandera a mano gana.
   - Django las sirve en `/banderas-historicas/` (no `/banderas/`, que son las de hoy y las sirve Vite).
7. Personajes (`mapa/colecciones.py`): quién nació, vivió o escribió en cada lugar, en la ficha de la región ("Quién pasó por acá"; la de un país reúne lo de sus provincias).
   - La única fuente que lee la app son los JSON de `backend/data/colecciones/`, uno por tema (ver su `LEEME.md`). **Sin tablas, y la app no consulta nada afuera.** Se escriben a mano o con la skill `investigar-personajes`: agentes que leen Wikipedia, con cada hecho controlado por código y por un segundo agente. Nada entra sin mi OK. No traer estos datos de Wikidata. Cada hecho cita su artículo de Wikipedia, que la app no abre.
   - Cada hecho es un lugar concreto con año y una frase; la persona es opcional. `revisar_colecciones` valida los archivos y completa la región desde las coordenadas con los GeoJSON del repo. Un archivo con errores se saltea y los demás siguen.
   - "Estuviste" cuenta la provincia y así se dice, porque el mapa no sabe en qué ciudad: haber ido solo al país no alcanza.
   - El chip Personajes (`components/Personajes.tsx`) prende los puntos en el mapa, apagados por defecto: rombos, llenos si estuve en esa provincia y huecos si no (`components/mapa/personajes.ts`, color `mapa.personaje` del tema). Al lado va el apellido (`corto` en el JSON si la última palabra del nombre no alcanza), y al pasar el mouse, quiénes son y qué hicieron; el detalle, con un click. Los lugares cercanos se juntan en un solo rombo, calculado para cada zoom. No van en la lámina ni durante la repetición. También elige qué colecciones se ven en toda la app; la elección queda en el navegador, no en la URL (`hooks/usePreferenciaPersonajes.ts`).
   - Mirando un año se muestran los hechos desde ese mapa hasta el siguiente (`tramoDe` en `colecciones.ts`): entre 1815 y 1878 no hay ninguno. El panel de la época suma quién andaba por ahí, con los puntos prendidos o no.
   - "Te cruzaste con 3 de 7" (chip y Números) no cuenta obras ni curiosidades: Camus ambientó La peste en Orán, pero eso no dice que haya estado.

**Ojo:** las fronteras de historical-basemaps son aproximadas y no cubren todos los años. Sirven para un diario personal, no como fuente académica.

## MVP de arranque

Un MVP de un fin de semana:

- Repo con Django y React/Vite levantados.
- Provincias argentinas de Natural Earth en el mapa.
- Salta, Jujuy y Tucumán pintadas como visitadas, desde un JSON hardcodeado. Todavía sin sincronizar con Notion.

Cuando eso se vea en pantalla, se suman las capas en el orden de las fases.

## Verificar

`python verificar.py` corre Ruff, el chequeo de migraciones, los tests de los dos lados, el contrato con la API, que las pantallas de error estén al día, TypeScript, Oxlint, el build y dos recorridos de la app en un Chrome sin ventana: `frontend/e2e/recorrido.mjs`, en la compu, y `frontend/e2e/celular.mjs`, a 402×681, entrando como entra el celular. Solo miran: no guardan nada.
Antes de dar algo por terminado, tiene que pasar entero.

El **contrato con la API** (`backend/mapa/tests/contrato.py`) le pide a Django todo lo que pide `frontend/src/api.ts` y compila las respuestas contra `types.ts`. Una función nueva en `api.ts` se suma ahí; si falta, el test lo dice.

En GitHub, `main` está protegida y cada PR pasa por dos checks antes de mergearse solo (auto-merge):

- **`verificar`** (`.github/workflows/verificar.yml`): el mismo `verificar.py`, en una máquina limpia, con una base de prueba armada con los GeoJSON del repo y el viaje de ejemplo.
- **`revision`** (`.github/workflows/revision.yml`): Claude revisa el PR contra este archivo, comenta en el PR y da un veredicto. `aprobado` deja mergear; `cambios` pide arreglos; `tu_ok` frena hasta que lo mire yo (cambios a la vigilancia del proyecto, migraciones que transforman datos, Notion o dependencias nuevas).
- Un check que falla se arregla en el código, nunca aflojando el workflow o los tests.

## Git

- Las ramas, también las de los worktrees, se llaman `<tipo>/<tema-corto>`: `feat/`, `fix/`, `docs/`, `test/`, `refactor/` o `chore/`. **Nunca `claude/`.**
- La app crea las ramas de sesión con prefijo `claude/`: renombrarlas (`git branch -m <tipo>/<tema-corto>`) antes de commitear o pushear. Si ya están pusheadas o tienen PR, preguntar antes.

## Worktrees y entornos

Para que varias sesiones trabajen a la vez sin pisarse:

- **Nunca usar el Python global de la computadora.** Todo corre con el de una `.venv` del proyecto (`backend/.venv/Scripts/python.exe`); nada de `python` o `pip install` a secas.
- Un worktree que **no cambia dependencias** usa la `backend/.venv` y el `frontend/node_modules` de la carpeta principal, llamándolos por su ruta. Mejor sin junctions; si se crea una, la quita quien la creó antes de borrar el worktree (`git worktree remove --force` ya vació una vez la `.venv` principal).
- Un worktree que **cambia dependencias** (un paquete de Python o de npm) arma su propio entorno: su `backend/.venv` desde `backend/requirements.lock.txt` y su `node_modules` con `npm ci`. Así el entorno principal no recibe nada que todavía no esté en main.
- `backend/.env` y, si hace falta, `db.sqlite3` se copian al worktree, no se enlazan.
- Al terminar, comprobar que la carpeta principal sigue teniendo `backend/.venv/Scripts/python.exe` y `frontend/node_modules/vite/package.json`.

## Fuentes de datos

- **Natural Earth:** países y provincias. Dominio público.
- **IGN (Instituto Geográfico Nacional de Argentina):** departamentos, partidos y comunas, con código INDEC.
  - Se descarga por WFS desde la página Capas SIG.
  - Su licencia permite el uso y la redistribución gratuita con estas condiciones:
    - citar *"FUENTE: Instituto Geográfico Nacional de la República Argentina"*;
    - mencionar la fecha de los datos originales (geometría modificada por última vez el 11/11/2019);
    - no sugerir que el IGN avala el proyecto.
- **GADM:** descartado para los datos que se commitean. Su licencia es solo para uso no comercial y prohíbe redistribuir.
- **historical-basemaps:** fronteras históricas.
- **flag-icons** (MIT): banderas de los países. `npm run banderas` las copia a `frontend/public/banderas/` con el código del mapa (`ARG.svg`), usando el `iso_a2` que `descargar_natural_earth` deja en `paises.geojson`, y escribe la lista en `src/banderasDisponibles.ts`. Los países sin ISO (Somalilandia, Bir Tawil) quedan sin bandera.
- **Wikidata y Wikimedia Commons:** de qué ítem es cada entidad y sus banderas con fechas. Cada imagen trae su licencia y autor de Commons, que se muestran con ella. No se commitean: las baja `descargar_banderas`.
- **Nominatim:** geocodificación, si hace falta.
- **API de Notion:** base Destinations del Travel Planner.
