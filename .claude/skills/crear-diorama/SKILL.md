---
name: crear-diorama
description: Diseña el diorama en 3D de uno o varios logros de la vitrina de Periplo, con un agente por logro trabajando en paralelo - arma el encargo, cada agente escribe su archivo y se mira en capturas de los 5 temas con avance simulado, y Tomás aprueba antes de que se sumen. Usar cuando el usuario pide "hacé el diorama de Roma", "armá los dioramas que faltan", "rediseñá el diorama de Asiria" o suma un logro nuevo que todavía va tapado.
---

# Crear dioramas para la vitrina

Un diorama es un archivo, `frontend/src/vitrina/dioramas/<id>.ts`. Vos coordinás: hacés el encargo, mirás las capturas y sumás los archivos. Los agentes diseñan, uno por logro. **Tomás decide**: nada se commitea ni se abre un PR sin que haya visto las capturas.

Los comandos se corren desde `frontend/`.

## 1. Los objetivos

Un diorama se arma sobre los objetivos del logro, y los de una nación formable dependen de la base. Ver los de verdad (desde `backend/`, con el Python de la `.venv` del proyecto):

```
python manage.py shell -c "from mapa.logros import calcular_logros; [print(l['id'], [(o['nombre'], o['contenedoras'] or o['regiones'][:1]) for o in l['objetivos']]) for l in calcular_logros() if l['id'] in ('roma',)]"
```

Tienen que coincidir, en el mismo orden, con `OBJETIVOS` en `src/vitrina/simulado.ts`, que es lo que usan los tests y las capturas. Si el logro no está o cambió, corregirlo ahí **antes** de lanzar a nadie: `enPaises(...)` para una nación formable, `regiones(...)` para el resto.

## 2. El encargo

Una idea por logro, en dos o tres frases: qué se ve de lejos y qué le toca a cada objetivo. Mirar antes los que ya existen y pensar todos los encargos juntos, porque se ven uno al lado del otro.

| Objetivos | Qué funciona |
|---|---|
| hasta ~8 | una escena por objetivo, alrededor de algo grande (`patagonia`, `litoral`) |
| ~8 a 14 | un mapa en relieve con un emblema por país (`sudamerica`), o un recorrido (`ruta_de_la_seda`) |
| más de 14 | **un solo monumento hecho de partes**, una por país (`asiria` lo hace con un zigurat): los arcos de un anfiteatro, las torres de una muralla. Se construye a medida que se viaja |

- **Que no se repitan.** Dos imperios que comparten países (los Reich, los Habsburgo y Austria-Hungría) necesitan siluetas distintas, y cada uno su época.
- **Que se reconozca de lejos** por la forma: tres de los cinco temas no usan los colores del diorama.
- **Lo que tiene víctimas no se festeja.** Un logro completo lleva latón, lacre y anillos, así que el diorama del Tercer Reich no puede ser un monumento al régimen: ni esvásticas, ni águilas, ni su arquitectura. Va lo que dejó y cómo se lo recuerda: ruinas, memoriales, la liberación. Lo mismo vale para cualquier otro régimen o matanza.

## 3. Un agente por logro

Lanzar un agente `disenador-dioramas` por logro, **todos en el mismo mensaje**, para que trabajen en paralelo. Van en este mismo worktree, sin `isolation`: cada uno escribe solo su archivo y las capturas prenden su propio servidor, así que no se pisan. Si el tipo de agente no aparece (se definió en esta sesión), usar `general-purpose` y pedirle que primero lea y siga `.claude/agents/disenador-dioramas.md`.

A cada uno pasarle solo:

- el `id` del logro, su nombre y su descripción;
- los objetivos, en orden, con el código y el nombre;
- la idea del encargo, y qué siluetas ya están tomadas por los otros.

Mientras trabajan, no tocar `piezas.ts`, `mapa.ts`, `simulado.ts` ni `estilos/`: los usan todos.

## 4. Mirar y devolver

Cuando vuelve uno, correr `npm run dioramas -- <id> --vueltas` y **abrir los PNG**: `capturas/<id>/hoja.png`, y la fila de un tema si algo no se distingue. No alcanza con lo que cuenta el agente. Preguntas:

- **De lejos**, ¿se sabe qué es?
- En `nada`, ¿se entiende qué falta, en los 5 temas?
- En `mitad`, ¿se distingue lo cumplido de lo que no?
- ¿Aprovecha el alto? ¿Algo tapa a lo de atrás, flota o se atraviesa?
- ¿Se parece demasiado a otro?

Lo que esté mal vuelve **al mismo agente** (`SendMessage`), con lo que se ve y dónde ("en Matriz los arcos del fondo son una mancha"), no con la solución. Hasta dos vueltas: si sigue mal, el problema suele ser la idea, y se le cuenta a Tomás.

## 5. Sumarlos

Esto lo hacés vos, al final y de una vez, porque es el único archivo que comparten: el `import` y la línea en `DIORAMAS`, en `src/vitrina/dioramas/index.ts`. Con eso los tests ya los revisan (`npx vitest run src/vitrina`).

Después `python verificar.py` desde la raíz, y abrir la pestaña Logros en la app: es la única forma de ver los nuevos al lado de los demás y con el avance de verdad.

## 6. Mostrarle a Tomás

La hoja de cada uno, con una línea sobre la idea y lo que no te convence. **Frenar y esperar su OK.** El PR va con la skill `abrir-pr`.

## Cuándo frenar y preguntar

- Hace falta cambiar algo que usan todos los dioramas (`piezas.ts`, `mapa.ts`, un estilo).
- Los objetivos de la base no son los que dice `backend/mapa/logros.py`.
- La idea toca algo sensible y el punto 2 no alcanza para decidir.
