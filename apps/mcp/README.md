# El catálogo de BE para un asistente (MCP)

Deja que un asistente, como Claude, busque en el catálogo de BE con palabras: «ejercicios de espalda sin máquinas», «un almuerzo con 40 g de proteínas y sin lácteos», «cuánto suman estas tres comidas».

Si se le abre la puerta, también **guarda rutinas y planes de comidas** como plantillas del profesional: «armame una rutina de tres días con mancuernas y guardala».

Lo que puede leer y lo que puede escribir son listas cerradas en `src/be.mjs`, y una prueba las fija (DL-255 y DL-256). Lo de una persona va en otra lista, apagada, que solo anda con la muestra (DL-257).

| Herramienta | Qué trae |
|---|---|
| `buscar_ejercicios` | Por nombre, grupo, músculo, movimiento, lo que hay o lo que se quiere evitar |
| `buscar_alimentos` | Calorías y macronutrientes cada 100 g o 100 ml |
| `buscar_recetas` · `ver_receta` | El Recetario de BE, por porción |
| `ver_plantillas_de_entrenamiento` | Las Plantillas de BE, con sus fases y sesiones |
| `calcular_comidas` | Lo que suman unas comidas, con la cuenta de BE |

Con `BE_MCP_GUARDAR=si` se suman:

| Herramienta | Qué hace |
|---|---|
| `revisar_rutina` · `revisar_plan_de_comidas` | Muestran cómo quedaría y qué falta corregir. No guardan |
| `guardar_rutina` | La deja en preparación: el profesional la termina de guardar en BE |
| `guardar_plan_de_comidas` | La guarda como plantilla, o como versión nueva de una que ya existe. Con `a_medias` la deja en preparación, aunque le falten opciones o alimentos (DL-266) |
| `ver_mis_plantillas` | La lista, o el contenido de una para cambiarle algo |

Nunca publica una rutina, no asigna planes, no archiva ni borra plantillas. Un plan de comidas a medias se cierra solo cuando ese mismo plan ya quedó guardado entero como plantilla. Si en BE hay algo que desde acá no se puede volver a escribir (cargas en libras, aproximaciones, series distintas entre sí), no la toca y lo dice.

Con `BE_MCP_CASOS=muestra` se suman los casos, **solo con las personas inventadas de la muestra**:

| Herramienta | Qué hace |
|---|---|
| `elegir_caso` | Le pregunta al profesional, en su pantalla, con quién trabajar. Al asistente le llega un código |
| `ver_caso` | Cómo viene ese caso en seis semanas o, si se pide, su rutina o sus comidas vigentes, y qué grupos de alimentos tiene que evitar. Pasa por `src/filtro.mjs` |
| `preparar_revision` | Los datos numerados de un área, cada uno con el gráfico de BE que lo muestra. Pide también `BE_MCP_GUARDAR=si` |
| `dejar_revision_en_borrador` | Deja el borrador de la revisión, con confirmación del profesional. Cada hallazgo cita sus datos; un número que no está ahí no pasa. No registra, no decide y no pisa un borrador del profesional |
| `recordar_quien_es` | Le muestra al profesional a quién corresponde un código |

El programa donde se usa tiene que poder mostrar esa ventana (en el protocolo, *elicitation*). Con cualquier cuenta que no termine en `.invalid`, o fuera de un entorno de prueba, no lee nada. El filtro **no** vuelve anónimo el dato: para una persona real falta lo que dice DL-257.

## Cómo se arranca

Necesita Node 20 o más y una **clave de conexión** (DL-262): se crea en BE, en Cuenta, «Conectar un asistente». No es la contraseña, dura 90 días, llega solo al catálogo y a las plantillas propias, y se quita cuando uno quiere. Sirve también para quien entra con Google.

```sh
cd apps/mcp
npm ci
BE_MCP_API=https://…/api/v1 BE_MCP_LLAVE=be_conexion_… npm start
```

Para que también guarde, se suma `BE_MCP_GUARDAR=si`, con una clave que pueda guardar.

Contra una API que todavía no tenga DL-262, y para los casos de la muestra, se entra con `BE_MCP_CORREO` y `BE_MCP_CLAVE`. Si están las dos cosas, vale la clave de conexión, y los casos quedan apagados.

Contra una API que todavía no tenga DL-266 todo anda igual, menos dejar comidas a medias: lo dice y no guarda nada.

La clave va por el entorno y no se escribe en ningún archivo del repositorio. Esta carpeta tiene su propio `package-lock.json` y queda afuera de los `workspaces`: instalarla o cambiarla no toca la API, la web ni la app.

## Pruebas

Necesitan Node 22 y el dominio compilado (`npm run build:domain` en la raíz).

`npm test`: los nombres, los contratos y las cuentas contra los del dominio; los filtros, el ingreso, el guardado y el proceso entero por entrada y salida estándar, contra una API de mentira.

## Lo que no hace

- No distingue alérgenos: BE no los registra. «Sin lácteos» mira el grupo y el nombre, y lo avisa en cada respuesta.
- No ofrece lo sembrado como demostración.
- No propone kilos. Guarda solo los que el profesional dicta (DL-271), en kg y para todas las series o uno por serie; con % RM no van, porque salen del 1RM de cada persona. Los de una persona real no salen nunca (`filtro.mjs`).
- Con una sola receta, la opción queda en BE como esa receta, con sus pasos y su foto (DL-258). BE guarda una por opción: con más de una, entran como sus ingredientes. **Necesita una API que ya tenga DL-258**; si no, BE rechaza la plantilla.
- Con correo y contraseña no entra con Google ni pide el segundo factor. Con una clave de conexión no hace falta.
