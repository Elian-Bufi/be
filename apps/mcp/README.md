# El catálogo de BE para un asistente (MCP)

Deja que un asistente, como Claude, busque en el catálogo de BE con palabras: «ejercicios de espalda sin máquinas», «un almuerzo con 40 g de proteínas y sin lácteos», «cuánto suman estas tres comidas».

**Solo lee, y solo el catálogo.** No tiene forma de pedir personas, planes ni registros, y no guarda nada en BE. La lista de lo que puede pedir está cerrada en `src/be.mjs` y una prueba la fija (DL-255).

| Herramienta | Qué trae |
|---|---|
| `buscar_ejercicios` | Por nombre, grupo, músculo, movimiento, lo que hay o lo que se quiere evitar |
| `buscar_alimentos` | Calorías y macronutrientes cada 100 g o 100 ml |
| `buscar_recetas` · `ver_receta` | El Recetario de BE, por porción |
| `ver_plantillas_de_entrenamiento` | Las Plantillas de BE, con sus fases y sesiones |
| `calcular_comidas` | Lo que suman unas comidas, con la cuenta de BE |

## Cómo se arranca

Necesita Node 20 o más y una cuenta profesional con Nutrición y Entrenamiento habilitados.

```sh
cd apps/mcp
npm ci
BE_MCP_API=https://…/api/v1 BE_MCP_CORREO=… BE_MCP_CLAVE=… npm start
```

La clave va por el entorno y no se escribe en ningún archivo del repositorio. Esta carpeta tiene su propio `package-lock.json` y queda afuera de los `workspaces`: instalarla o cambiarla no toca la API, la web ni la app.

## Pruebas

`npm test`: los nombres contra los del dominio, los filtros, el ingreso y el proceso entero por entrada y salida estándar, contra una API de mentira.

## Lo que no hace

- No distingue alérgenos: BE no los registra. «Sin lácteos» mira el grupo y el nombre, y lo avisa en cada respuesta.
- No ofrece lo sembrado como demostración.
- No entra con Google ni pide el segundo factor.
