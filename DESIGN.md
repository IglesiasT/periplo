---
name: Periplo
description: Mapa y diario de viajes personal, pintado como un atlas del siglo XIX coloreado a mano.
# Los valores de abajo son una copia de referencia del tema Atlas de gabinete.
# La fuente de verdad es frontend/src/tema/atlas.ts: si no coinciden, manda el código.
colors:
  papel: "#f3ebda"
  papel-hondo: "#e8dcc2"
  papel-claro: "#fbf7ee"
  borde: "#c9b48e"
  linea: "#dccbaa"
  tinta: "#2b2117"
  tenue: "#6b5a43"
  sepia: "#7c6a50"
  carmin: "#a8382c"
  carmin-oscuro: "#7e2a21"
  indigo: "#3e5c76"
  aguada: "#c6d4cc"
  tierra: "#eee4ce"
  ok: "#4f6b3a"
  frontera-provincia: "#bfae8c"
  rotulo-pais: "#4f4232"
  rotulo-provincia: "#3b2f22"
  rotulo-agua: "#4d6b63"
  aguada-ocre: "#ad8a3c"
  aguada-salvia: "#8ea26f"
  aguada-siena: "#b87459"
  aguada-pizarra: "#7896b3"
  aguada-malva: "#af89aa"
  aguada-verde-agua: "#628e87"
  aguada-tierra-de-sombra: "#b99378"
  aguada-rosa-viejo: "#986d74"
  aguada-oliva: "#7d8651"
  aguada-amarillo-paja: "#9d720a"
typography:
  display:
    fontFamily: "'IM Fell English SC', 'EB Garamond', Georgia, serif"
    fontSize: "38px"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.04em"
  headline:
    fontFamily: "'IM Fell English SC', 'EB Garamond', Georgia, serif"
    fontSize: "28px"
    fontWeight: 400
    lineHeight: 1.1
  title:
    fontFamily: "'IM Fell English SC', 'EB Garamond', Georgia, serif"
    fontSize: "18px"
    fontWeight: 400
    letterSpacing: "0.06em"
  body:
    fontFamily: "'EB Garamond', Georgia, serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'IM Fell English SC', 'EB Garamond', Georgia, serif"
    fontSize: "13px"
    fontWeight: 400
    letterSpacing: "0.04em"
  acotacion:
    fontFamily: "'IM Fell English', 'EB Garamond', Georgia, serif"
    fontSize: "16px"
    fontWeight: 400
  cifra:
    fontFamily: "'EB Garamond', Georgia, serif"
    fontSize: "54px"
    fontWeight: 500
    lineHeight: 1
    fontFeature: "'onum'"
rounded:
  none: "0px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  panel: "28px 24px"
components:
  boton:
    backgroundColor: "transparent"
    textColor: "{colors.tinta}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "6px 12px"
    height: "36px"
  boton-hover:
    backgroundColor: "{colors.papel-hondo}"
  boton-activo:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.papel}"
  boton-peligro:
    textColor: "{colors.carmin}"
  enlace:
    textColor: "{colors.carmin-oscuro}"
    typography: "{typography.acotacion}"
    padding: "0"
  volver:
    textColor: "{colors.tenue}"
    typography: "{typography.acotacion}"
    padding: "0"
  campo:
    backgroundColor: "transparent"
    textColor: "{colors.tinta}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "4px 2px"
  pestania:
    textColor: "{colors.tenue}"
    typography: "{typography.label}"
    height: "34px"
  pestania-activa:
    textColor: "{colors.tinta}"
  lente:
    textColor: "{colors.tinta}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "1px 7px"
  lente-activa:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.papel}"
  tarjeta-mapa:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
  panel:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta}"
    padding: "{spacing.panel}"
    width: "344px"
---

# Design System: Periplo

## Overview

**Creative North Star: "Atlas de gabinete"**

Periplo se ve como un atlas del siglo XIX coloreado a mano: papel crudo, tinta de grabador y aguadas. El mapa es la lámina y el panel es el texto que la acompaña, apoyado encima como otra hoja cuando se lo pide. La referencia de juego (los modos de mapa de Victoria 3) entra por la mecánica, con lentes, niebla y territorio que se pinta, y no por la estética de videojuego. Todo lo que el usuario toca parece impreso: filetes, versalitas, acotaciones en cursiva al margen.

La densidad es de libro, no de tablero. Hay pocos controles, separados por filetes finos y dobles en vez de cajas. El color está racionado: la tierra no visitada es papel, y el carmín se reserva para lo vivido. Así, abrir el mapa y verlo pintado es el momento que recompensa. Las épocas usan una paleta aparte, las diez aguadas, que nunca compite con el carmín de las visitas.

Periplo tiene **cinco temas intercambiables**: Atlas de gabinete (por defecto), Órbita, Consola, Cristal y Matriz. Este documento describe con valores el Atlas; los demás están resumidos en *Los otros temas*. Cada tema es un mundo propio: llena los mismos roles (ver *El contrato de temas* en Colors) y respeta las reglas marcadas como **invariantes**, pero el resto de las reglas de este documento son del Atlas y no se le imponen a los otros. Los valores pueden cambiar; los roles, no.

**Fuente de verdad.** Los hex, las fuentes y las medidas de este documento son una copia de referencia de `frontend/src/tema/atlas.ts` y de `index.css`. Si no coinciden, manda el código, y este documento se corrige.

**Key Characteristics:**
- Papel, tinta y aguadas; nada de blancos puros ni negros puros.
- Esquinas siempre rectas (0px) y bordes de 1px en tinta: piezas impresas, no tarjetas de app.
- Versalitas IM Fell para títulos y controles, EB Garamond para leer, cursiva IM Fell para las acotaciones.
- Plano: la profundidad son sombras duras desplazadas, sin difuminado.
- Carmín = lo vivido; índigo = lo deseado; aguadas = la historia.

## Colors

Una paleta de papel envejecido y tinta parda, con un solo acento cálido para lo vivido, un azul frío para lo deseado y diez aguadas apagadas para las épocas.

### El contrato de temas

Todo color sale del tema (`frontend/src/tema/`), nunca del CSS ni de los componentes. Cada clave de `ui` se convierte en una variable CSS (`papelHondo` → `--papel-hondo`). El mapa, que MapLibre pinta en canvas, recibe el tema en `crearEstilo(tema)`. Un tema nuevo es un archivo con un `Tema` completo y una línea en `TEMAS`. Los tests fallan si aparece un color fuera del tema.

Roles que todo tema llena (el tipo `Tema` en `tipos.ts`):

- `ui`: los colores del panel y los controles.
- `fuentes`: texto, título, cursiva, etiqueta, cifra y dos archivos de rótulos para el mapa.
- `mapa`: mar, tierra sin visitar, fronteras, resaltado, halo y rótulos.
- `estados`: visitada y deseo.
- **Al menos 10 aguadas** `[entintada, diluida]`.
- `forma`: tamaño base, radios, peso y caso de títulos y etiquetas, estilo de las aclaraciones, desenfoque del panel. Son variables CSS, igual que `ui`.
- `rasgos`: lo que cambia el layout o qué se dibuja: pestañas `filete`, `pastilla` o `caja`, sello `lacre` o `disco`, rosa de los vientos sí o no. También cómo se enmarca la imagen exportada: `lamina` `cartela` o `hud`.
- `textura`: la superficie del tema, además de sus colores (`tema/textura.ts` la arma con el color del tema). Va como una imagen quieta encima del mapa, debajo de los controles: `grano`, `vineta`, `reticula`, `trama` o `ninguna`, con su opacidad sobre el mapa y sobre el panel, su mezcla y, si se quiere, un filete doble alrededor del mapa. No va en la lámina exportada.
- `globo`: el mar y la tierra del globo de los errores. Después de cambiar un tema, `npm run pantallas`.
- `voz`: los textos que dependen de la personalidad del tema.

Los ornamentos que son solo de un tema van al final de `index.css`, bajo `:root[data-tema='…']`. Los tests también fallan si el texto no se lee sobre el papel o si lo visitado no se separa de la tierra.

### Los otros temas

Cada uno resuelve los mismos roles con otro mundo. Al trabajar en uno de ellos, sus decisiones mandan sobre las del Atlas: no hay que llevarlos hacia el papel, la serif ni las esquinas vivas.

| Tema | Mundo | Letra | Forma | Rasgos | Textura |
|---|---|---|---|---|---|
| **Órbita** | La Tierra de noche vista desde un satélite: lo visitado se enciende, lo demás queda a oscuras. | Geist Sans, etiquetas en mono | Radios de 14px, panel translúcido con desenfoque | Pestañas en pastilla, sello disco, sin rosa | Viñeta oscura en los bordes, como la Tierra que se curva |
| **Consola** | Una sala de control: grafito, una señal verde lima, retícula. | JetBrains Mono en todo | Radios de 2px, sin desenfoque | Pestañas en caja, sello disco, sin rosa | Retícula de 48px en lima, muy tenue |
| **Cristal** | Un mapa claro de app actual, con el panel esmerilado flotando encima. | Figtree en todo | Radios de 20px, marcas redondas, desenfoque fuerte | Pestañas en pastilla, sello disco, sin rosa | Ninguna: la profundidad son tres alturas de sombra (chips, tarjetas, panel) |
| **Matriz** | Blanco, negro y un solo rojo, con títulos y cifras en matriz de puntos. | Doto para títulos y cifras, Geist Sans para leer, Geist Mono para etiquetas | Paneles rectos, controles en pastilla, marcas redondas | Pestañas en pastilla, sello disco, sin rosa | Trama de puntos cada 6px |

Los valores exactos de cada uno están en su archivo de `frontend/src/tema/`.

### Primary
- **Carmín de lacre** (`carmin`): lo vivido. Es el relleno de lo visitado en el mapa, la marca de un viaje hecho, la barra de avance, el lacre de los sellos de logros, la punta norte de la rosa de los vientos y el anillo de foco. Tiene una variante **Carmín seco** (`carmin-oscuro`) para texto sobre papel: enlaces, el año de la época, errores.

### Secondary
- **Índigo de plan** (`indigo`): el deseo. En el mapa y en la lista va **solo como contorno** (1.2px en el mapa, 1.5px en la marca de la lista) y nunca como relleno.

### Tertiary
- **Las diez aguadas** (`aguada-ocre` … `aguada-amarillo-paja`): las entidades históricas de cada época, cada una con su par diluido. Son de familias de color distintas a propósito, para que dos vecinas nunca se confundan, y ninguna es un rojo puro, para no confundirse con el carmín.

Cada tema saca sus aguadas de su propio mundo, no de una rueda de colores común: pigmentos apagados en el Atlas, luces sobre la noche en Órbita, fósforos sobre grafito en Consola, tonos suaves en Cristal y grises teñidos en Matriz. *(Invariante entre temas, y los tests lo controlan:)* ninguna entintada se acerca a lo visitado ni al deseo (ΔE OKLab ≥ 0,10), lo pisado se separa de lo no pisado de la misma entidad (contraste ≥ 1,9 en temas claros y ≥ 3,5 en oscuros), la diluida se separa de la tierra (ΔE ≥ 0,04) y dos aguadas vecinas no se confunden (ΔE ≥ 0,04 entre entintadas y ≥ 0,02 entre diluidas).

### Neutral
- **Papel crudo** (`papel`): fondo del panel, de las tarjetas sobre el mapa y de los popups. Es el color del documento.
- **Papel hondo** (`papel-hondo`): hover de botones y fondo de avisos.
- **Papel claro** (`papel-claro`): el paspartú de las fotos.
- **Tierra sin pintar** (`tierra`): la tierra no visitada en el mapa. Es la "niebla de guerra" del atlas.
- **Aguada de mar** (`aguada`): el mar y la pantalla de carga.
- **Tinta de grabador** (`tinta`): texto, bordes de controles, botón activo, trazo del resaltado.
- **Tinta tenue** (`tenue`): texto secundario, pestañas inactivas, rótulos de campos.
- **Sepia** (`sepia`): fronteras de país, filetes dobles, acotaciones de origen ("· Notion").
- **Borde** y **línea** (`borde`, `linea`): filetes del panel, de mayor a menor peso.
- **Verde de confirmación** (`ok`): solo para mensajes de "guardado".

### Named Rules
**The Lacre Rule.** El carmín significa "estuve ahí". No se usa para decorar ni para llamar la atención sobre algo que no sea lo vivido, salvo el foco de teclado y los errores (en carmín seco).

**The Deseo Hueco Rule.** Un deseo nunca se rellena: es tierra sin pintar con contorno índigo, en el mapa, en la leyenda y en la lista. *(Invariante entre temas.)*

**The Two Palettes Rule.** Las visitas y las épocas no comparten paleta. Mirando un año mandan las aguadas, y las fronteras internas de hoy se atenúan.

## Typography

**Display Font:** IM Fell English SC (con EB Garamond y Georgia como respaldo)
**Body Font:** EB Garamond (con Georgia)
**Acotación:** IM Fell English en cursiva (con EB Garamond)

**Character:** Versalitas de imprenta antigua para lo que abre una sección (pestañas y títulos de sección) y para los títulos de lo abierto, y una Garamond de libro para todo lo demás: lo que se lee, los botones y los rótulos. La cursiva Fell hace de nota al margen: es la voz del cartógrafo. Las fuentes se sirven desde `node_modules` (@fontsource), sin pedirle nada a Google, y el mapa rasteriza sus propios archivos de versalitas y cursiva.

### Hierarchy
- **Display** (400, 38px, 1, 0.04em): el título "Periplo" en la cabecera del panel.
- **Headline** (400, 28px, 1.1): el nombre de lo abierto, sea un viaje, una ficha o un logro.
- **Title** (400, 18px, 0.06em, versalitas): los títulos de sección dentro del panel; también los títulos dentro de una ficha (19px) y el nombre en un popup.
- **Body** (400, 16px, 1.5 en fichas): texto corrido, filas de listas y campos. Los nombres en las listas van a 18px y peso 500.
- **Label** (400, 14px, 0.05em, versalitas): solo las pestañas. Junto con los títulos de sección son lo único en la letra de etiqueta; `tema.test.ts` falla si otra regla la usa.
- **Botón** (Garamond 500, 15px, sin espaciado): todos los botones del panel y de los modales.
- **Rótulo** (Garamond 400, 13–14px, en `tenue`, minúscula): rótulos de campo, el mes en la línea de viajes, las etiquetas de cifras, el pie del panel, los nombres de los chips y las opciones de Exportar. Acompaña a un dato sin pedir atención.
- **Acotación** (cursiva, 13–16px): lemas, "← volver", enlaces, estados vacíos, el nombre de la época, la fuente de los datos.
- **Cifra** (500, 72px, numerales de estilo antiguo): la cifra de países en Números, **la única cifra grande de la pantalla**. En las otras pestañas la cabecera dice "4 de 256 países" en una línea de 14px, con la cifra en tinta y lo demás en `tenue`; en Números esa línea no va. Las cifras chicas van a 19px, los años de la línea de viajes a 20px en la letra de cifras, y todos con `oldstyle-nums`.

### Named Rules
**The Versalitas Rule.** Las versalitas (en otros temas, las mayúsculas espaciadas de `casoEtiqueta`) van solo en las pestañas y los títulos de sección: si todo las lleva, compiten entre sí y nada se distingue. Botones, rótulos y texto corrido van en la letra de leer. *(Invariante entre temas, y los tests lo controlan.)*

**The One Figure Rule.** Una sola cifra grande por pantalla: los países, en Números. Las demás cifras son chicas o van dentro de una frase.

**The Old-Style Numerals Rule.** Las cifras y los años usan numerales de estilo antiguo, como en un libro impreso.

**Rótulos del mapa.** Los países y las provincias van en versalitas, con espaciado proporcional al área. El agua va en cursiva, en `rotulo-agua`. Todos los rótulos llevan un halo de papel al 85% (`velo`, 1.6px).

## Layout

**El mapa ocupa toda la ventana**, en todos los temas, y todo lo demás flota encima, cada pieza en un lugar fijo:

- **Panel:** 344px de ancho, a 16px de los bordes arriba, abajo y a la izquierda (padding 22px × 20px, scroll propio). En el Atlas es una lámina apoyada: filete de tinta y sombra dura, sin desenfoque. Lo que tapa (376px) es el padding del mapa, así el centro y los encuadres caen en lo que se ve.
- **Inicio vacío:** la app arranca con el panel plegado en una **cartela** arriba a la izquierda, "Periplo · 4 países". Se abre con un click, o solo si la URL trae algo elegido o se elige una región en el mapa. No se recuerda entre visitas.
- **Barra del pie:** centrada en lo que se ve del mapa, una fila de chips: Época (reloj y año), Mi periplo, Vista (ícono de capas) y Exportar (ícono), y al final la leyenda. Lo que se despliega (el slider de años, la repetición) sube como tarjeta de `min(420px, …)`; el menú de lentes abre hacia arriba.
- **Leyenda:** una tira chica al final de la barra, al 50% de opacidad hasta que se le pasa el mouse. Se va mientras hay una tarjeta abierta y mirando un año.
- **Panel de entidades de la época:** abajo a la izquierda, al lado del panel. Mide hasta 320px de ancho, ocupa como máximo el 45% del alto y tiene scroll propio.
- **Créditos y escala:** abajo a la derecha; los créditos en un renglón al ras del borde, debajo de la barra.
- **Rosa de los vientos:** abajo a la derecha, decorativa.
- **Controles de zoom de MapLibre:** arriba a la derecha, recuadrados en tinta.

Los íconos de la barra (`components/Iconos.tsx`) son trazos de 1,6 en `currentColor`, en `tenue` y en tinta con hover; cada botón lleva su nombre en `aria-label` y `title`.

El ritmo sale de una escala corta de 4px (4 · 8 · 12 · 16 · 24). Las secciones del panel se separan con 26px arriba y 8px abajo; las filas de lista, con filetes de 1px en `linea` y 8–10px de aire. Las pestañas (Viajes · Logros · Fichas · Números) ocupan todo el ancho, en partes iguales.

**En el celular** (hasta 640px de ancho; la referencia es un iPhone 17, 402×681 en Safari). Es para leer, muchas veces para mostrárselo a alguien. Desde 641px, también acostado, vale el layout de arriba.

- **Panel:** una hoja que sube desde abajo, de borde a borde, con tres alturas: **cerrada** (56px, "Periplo · 4 países"), **media** (la mitad, siempre la primera al abrir) y **entera** (deja 44px de mapa). Se cambia con un toque en la manija, arrastrándola o con la ×. No lleva el encabezado ni el asa del costado, y el selector de tema va al final de lo que se lee.
- **Tocar una región** abre su ficha a media altura y acerca el mapa a ella, en la mitad que queda a la vista.
- **Chips:** una fila de 44px encima de la hoja cerrada: Época, Mi periplo, Personajes y Vista. Con la hoja abierta se van. Las tarjetas y los menús ocupan el ancho de la barra. La leyenda va adentro de Vista.
- **Época:** sus entidades arrancan plegadas en su título, arriba a la izquierda.
- **No van:** el zoom, la escala, la rosa (el mapa no gira), Exportar ni la vitrina. Los créditos quedan plegados en su ⓘ, arriba a la derecha: el IGN pide que estén.
- **El mapa arranca** en el país del que más provincias se visitaron, porque el mundo entero no entra.
- Todo lo que se toca mide 44px (36px adentro de una tarjeta), y se respeta lo que tapan la muesca y la barra del iPhone (`env(safe-area-inset-*)`).

## Elevation & Depth

Es un sistema plano, como el papel. No hay sombras difuminadas. La profundidad se marca de tres maneras: con bordes de 1px en tinta alrededor de lo que flota sobre el mapa, con el cambio de tono entre `papel` y `papel-hondo`, y con **sombras duras desplazadas** que imitan una lámina montada sobre otra.

### Shadow Vocabulary
- **Lámina montada** (`box-shadow: 3px 3px 0 var(--sombra)`): popups del mapa, el panel, la cartela, los chips y las tarjetas de la barra (`sombraTarjeta`).
- **Copia pegada** (`box-shadow: 2px 2px 0 var(--linea)`): las fotos, con paspartú de 4px en `papel-claro` y borde en `borde`.
- **Tres alturas:** los chips llevan `sombraTarjeta`, las tarjetas que se despliegan `sombra` y el panel `sombraPanel`. En el Atlas las tres son la lámina montada; en Cristal crecen de una a otra.
- **Grano de papel** (`textura`): ruido de `feTurbulence` en tinta, en `multiply`, al 12% sobre el mapa y al 6% en el panel, la cartela y las tarjetas. Es la textura del papel, no una sombra: no despega nada.
- **Filete de lámina:** un filete doble de 3px en sepia, a 8px del borde del mapa, por encima del grano y debajo de los controles.
- **Halo de papel** (en el mapa, `line-width` 6, `blur` 1.5, `opacity` 0.85): pasa por debajo del trazo de 2px en tinta del resaltado, para que lo elegido se lea sobre cualquier relleno.

### Named Rules
**The Hard Shadow Rule.** Si algo necesita despegarse del papel, se desplaza con sombra dura de 2–3px y 0 de difuminado. Nunca una sombra suave ni un `backdrop-filter`.

## Shapes

Todo es rectángulo de esquinas vivas (`border-radius: 0`), incluidos los controles de MapLibre, que se sobrescriben. La forma la dan los filetes:

- **Filete doble** (`3px double` sepia): abre las pestañas y el bloque de estadísticas, como el encabezado de una sección de atlas.
- **Filete simple** de 1px, en `borde` para los marcos y en `linea` para separar filas.
- **Subrayado como campo:** los inputs son una línea de tinta de 1px abajo. El textarea es la excepción: lleva un recuadro en `borde` sobre `campo`.

Las únicas formas curvas son los ornamentos de atlas: la rosa de los vientos, los sellos de lacre de los logros (un anillo con estrella y un arco de avance en carmín) y los círculos de las fotos en el mapa. Los personajes son rombos, para no confundirse con ellas: llenos si estuviste en esa provincia, huecos si no, con el apellido al lado en la cursiva del tema.

## Components

### Buttons
Tinta sobre papel, en la Garamond de leer. Se leen como cajetines impresos por el marco, no por la letra.
- **Shape:** rectángulo de esquinas vivas (0px), borde de 1px en tinta, alto mínimo de 36px.
- **Por defecto:** fondo transparente, Garamond 500 a 15px, sin espaciado.
- **Hover:** fondo `papel-hondo`.
- **Activo / submit:** se entinta (fondo `tinta`, texto `papel`).
- **Peligro:** borde y texto en carmín, empujado al final de la fila de acciones.
- **Deshabilitado:** opacidad 0.5.
- **Botones-texto** (`volver`, `enlace`): sin borde ni fondo, en cursiva Fell de 16px. "Volver" va en `tenue` y el enlace en `carmin-oscuro`; ambos pasan a tinta con hover.

### Navigation: pestañas
- Una fila de versalitas de 14px debajo de un filete doble sepia, en cuatro partes iguales.
- **Inactiva:** en `tenue`. **Activa:** en tinta, con una raya de 2px abajo.
- **Foco:** contorno de 2px en carmín, hacia adentro.

### Lentes (signature)
Plegadas son un chip con el ícono de capas en la barra del pie; abren hacia arriba un menú con las cuatro, cada una con su explicación. Son radios de verdad: se recorren con las flechas y los lectores de pantalla los anuncian.
- Versalitas de 13px, borde de 1px en `borde` y padding de 1px × 7px.
- **Hover:** el borde pasa a tinta. **Activa:** se entinta. **Foco:** contorno de 2px en carmín.

### Selector de época (signature)
Plegado es un chip con un reloj y el año; abierto, una tarjeta en tinta sobre papel que sube desde la barra del pie:
- **Cabecera:** el rótulo "Época" en versalitas y el año en versalitas de 22px y `carmin-oscuro`. El nombre del período va en cursiva, alineado a la derecha.
- **Mandos:** botones cuadrados de 26px (reproducir, ‹, ›) y un slider con `accent-color` carmín.
- **Plegado:** el "antes" se pliega con un enlace en cursiva subrayado.

### Inputs / Fields
- **Estilo:** solo una línea de tinta de 1px abajo, fondo transparente y Garamond de 16px. El rótulo va arriba, en versalitas de 14px y `tenue`.
- **Textarea:** recuadro de 1px en `borde`, fondo `campo` (blanco al 35%) y texto en cursiva.
- **Deshabilitado:** lo que manda Notion se lee como texto impreso. Pierde la línea y la flecha del select, y conserva la opacidad completa.
- **Error:** texto de 14px en `carmin-oscuro`. **Guardado:** cursiva de 14px en `ok`.

### Tarjetas sobre el mapa
La leyenda, el panel de época, el selector y los popups comparten el mismo marco: papel, borde de 1px en tinta, 0px de radio y padding de 12px × 16px. Los popups suman la sombra de lámina montada y no muestran la flecha.

### Listas
Las filas de viajes, visitas, logros y entidades se separan con filetes de 1px en `linea`. Cada viaje lleva una **marca** de 13px: relleno carmín si ya fui, contorno índigo si es un plan, igual que en el mapa. Los objetivos de un logro son cuadraditos de 8px que se rellenan de carmín al cumplirse.

### Sellos de logros (signature)
Son lacres SVG: un disco carmín con anillo y estrella de papel cuando el logro está cumplido, y un arco de avance carmín sobre una pista en `linea` mientras está en curso.

### Cifras
La cifra de países va a 72px y peso 500, con numerales antiguos y una acotación en cursiva al lado. Debajo van tres cifras chicas en grilla y barras de 3px (pista en `linea`, avance en carmín).


### Lámina exportada (signature)
La imagen que se comparte (PNG de 2160 px de lado corto). Arriba el mapa, rendido 1,5 veces más grande que en pantalla para que los rótulos se lean en un teléfono; abajo un pie con el título, una acotación (`cursiva`), la leyenda en una fila y la atribución en `tenue`, con "Periplo" a la derecha.
- **Cartela** (Atlas, Órbita, Cristal): marco doble en `marco`, filete en `borde` alrededor del mapa y rosa de los vientos si el tema la tiene.
- **HUD** (Consola, Matriz): esquinas en ángulo en `carmin`, el título en `carmin-oscuro` y la acotación en `cifra`.
- Sin nada elegido, el título es `voz.tituloLamina` de cada tema.
### El globo (signature)
Cuando algo falla aparece un globo terráqueo con cara (`frontend/src/globo/Globo.tsx`), y su escena dice qué pasó. Es la mascota de los errores y de nada más: el ícono de la app sigue siendo la brújula.

| Escena | Qué pasó | Dónde |
|---|---|---|
| `caido`: se soltó del soporte y se rajó | Un error que nadie esperaba se llevó la app entera | Pantalla entera |
| `perdido`: con una bandera de pregunta | La dirección no existe, o por ahí no se pasa | Pantalla entera |
| `enfermo`: termómetro y bolsa de hielo | El servidor contestó con un error | Pantalla entera y aviso del mapa |
| `caja`: a medio desembalar | La app no llegó a abrirse, o falta compilarla | Pantalla entera |
| `dormido` | El servidor no responde | Aviso del mapa y pantalla entera |
| `curita` | Se rompió una zona y el resto sigue andando | Tarjeta de la zona y aviso del mapa |

- **Colores:** trazo en `tinta`, mar y tierra en `tema.globo`. El acento (`carmin`) va en un solo detalle de la escena: la rajadura, la bandera, el termómetro.
- **La cara** va sobre el Atlántico, con América y África de mejillas. La tierra sale de las fronteras del mapa (`npm run globo`).
- **El texto** dice qué pasó y qué hacer, en ese orden, y si lo escrito está a salvo. El chiste va en el título; la explicación es seria. El mensaje técnico, solo en "Detalle técnico".
- **Lo que no lleva globo:** un error en un renglón del panel o de un formulario, y el aviso flotante.

## Motion

Poco y con sentido: el movimiento celebra lo vivido o acompaña un cambio, nunca decora. Todo se apaga con `prefers-reduced-motion`.

- **Tinta:** lo que se pinta entra de a una región, con un pulso que se apaga (`tinta.ts`). Al marcar, sale del click como una **onda**: un anillo del color de lo vivido que se abre y se apaga en 0,8 s. Un deseo o un "no fui" no se celebran.
- **Cartel de logro:** un logro recién completado aparece arriba al centro, con el sello del tema, el nombre y "Ver en la vitrina". Se va solo a los 5 segundos. Al abrir la app no celebra lo que ya estaba completo.
- **Respiración:** el halo del viaje elegido se ensancha y se angosta cada 2,8 s. Lo anima MapLibre con `line-width-transition`; con la pestaña oculta se queda quieto.
- **Cambio de tema:** la pantalla de carga tapa el mapa viejo y se desvanece en 0,6 s cuando el nuevo está listo.
- **Cifras y aperturas:** los países cuentan al cambiar, y las tarjetas y el panel entran con un fundido corto.

## Do's and Don'ts

Las reglas sobre el tema, los deseos y el mapa valen para todos los temas. Las de forma (esquinas, sombras, desenfoque, blanco y negro puros, el uso del carmín) son del Atlas: cada tema define las suyas en su archivo.

### Do:
- **Do** sacar cada color y cada fuente del tema activo: `var(--papel)` en el CSS, `tema.mapa.*` en el estilo del mapa.
- **Do** dar a cada tema nuevo los roles completos de `Tema`, con al menos 10 aguadas sacadas de su propio mundo, que no se parezcan al color de lo visitado ni al del deseo.
- **Do** separar con filetes (1px, o 3px dobles para abrir una sección) en vez de cajas o fondos.
- **Do** escribir las notas, los estados vacíos y los vínculos de vuelta en cursiva Fell, como acotaciones al margen.
- **Do** mantener el foco de teclado visible con un contorno de 2px en carmín.
- **Do** llevar la gramática del mapa a todo lo que lo representa: la marca de la lista y la leyenda repiten exactamente el relleno o el contorno del mapa.

### Don't:
- **Don't** escribir un hex, un `rgb()` o un nombre de fuente en el CSS o en un componente; los tests lo rechazan.
- **Don't** redondear esquinas ni usar sombras difuminadas, vidrio esmerilado o gradientes.
- **Don't** rellenar un deseo, ni rayarlo: es solo un contorno índigo.
- **Don't** usar el carmín para algo que no sea lo vivido, el foco o un error.
- **Don't** usar blanco puro ni negro puro; el papel y la tinta son siempre cálidos.
- **Don't** tapar el mapa: el panel arranca plegado y se abre cuando se lo pide; las tarjetas flotantes son chicas y van en las esquinas o en la barra del pie.
