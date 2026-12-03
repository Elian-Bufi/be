# WP-ABM-ALIMENTOS · el catálogo de alimentos de BE en Administración (DL-210)

**Pedido de Dirección del 2026-12-02:** «Cada cosa del Catálogo de BE debería tener un ABM bien hecho. También debería
aparecer un ABM de alimentos, por las dudas.» La auditoría del 2/12 (`C:\elian\artefactos\abm-catalogo\AUDITORIA.md`)
encontró que «Alimentos» solo revisaba las cargas a mano de los profesionales. Este paquete agrega el ABM del catálogo de
alimentos de BE, con las mismas piezas que el de Ejercicios (DL-207).

**DL nueva: DL-210.** DL-208 y DL-209 están tomadas en otra rama (perfil y registro diario); DL-212 es la del encargo B
(Recetario, Ejercicios y Plantillas de BE). El texto de la DL va al final, para que lo sume quien integra a
`docs/DEUDA_LEGAJO.md`.

**Sin cambios en `prisma/schema.prisma` ni migraciones.**

## Qué entra

| Origen | Cómo se reconoce | Nombre | Valores | Base | Grupo, medidas, otros nombres | Fuente | Baja / alta |
|---|---|---|---|---|---|---|---|
| Tabla oficial (USDA SR Legacy) | `procedencia.fuenteExterna.provider = USDA_FDC_SR_LEGACY` | ✔ (copia la fuente externa y la correspondencia) | ✘ | ✘ | ✔ | solo lectura | ✔ |
| Canon de BE | fila en `alimento_del_canon` | ✔ | ✔ con la fuente de los nuevos | ✘ después del alta | ✔ | ✔ (va en cada versión) | ✔ |
| Open Food Facts | ítem externo del proveedor | ✔ (copia la fuente externa) | ✘ | ✘ | ✔ | solo lectura | ✔ |
| Demostración (solo `test` y desarrollo) | `BE_SYNTHETIC_SEED` | ✘ | ✘ | ✘ | ✘ | — | ✔ |

Las cargas a mano de los profesionales **no entran**: son de quien las cargó (NUA-D14). Se siguen revisando en «Parecidos» y
«Cargas a mano». El alta siempre crea un alimento del canon.

## Operaciones (familia ALI, ya declarada para DL-180)

| ID | Método y ruta | Qué hace |
|---|---|---|
| API-ALI-10 | `POST /admin/food-catalog/query` | La lista, con `q` (también por los otros nombres), `state` (AVAILABLE, RETIRED o ALL), `origin`, `group`, `limit` y `cursor` |
| API-ALI-11 | `GET /admin/food-catalog/{catalogItemId}` | Uno, con `history`, `equivalentOf` y `recipeBookUses` |
| API-ALI-12 | `POST /admin/food-catalog` | El alta, en el canon (Idempotency-Key) |
| API-ALI-13 | `POST /admin/food-catalog/{catalogItemId}/changes` | Cada campo presente reemplaza al vigente, contra `expectedVersion` (Idempotency-Key) |
| API-ALI-14 | `POST /admin/food-catalog/{catalogItemId}/availability` | `RETIRE` (con `reason` opcional) o `REINSTATE` (Idempotency-Key) |

Todas con `SESSION_MFA` (la sesión administrativa con el segundo factor vigente y el rol administrativo). La base exige el
rol vigente al escribir en `alimento_del_canon`.

## Reglas (ABA-R01 a R10)

- **ABA-R01 · El alta** crea un elemento `CONTROLLED_IMPORT` sin profesional, su versión 1 `DISPONIBLE` (con
  `procedencia.canon.fuente`), su fila en `alimento_del_canon`, su grupo y sus medidas sin autor, y sus otros nombres con
  origen `SIEMBRA_DE_BE`. La procedencia de cada fila lleva `carga: CURADURIA_BE`, `via: ADMINISTRACION`, el
  `administradorId` y el nombre administrativo, como DL-207.
- **ABA-R02 · Los valores**: cada 100 g o cada 100 ml (la base se elige en el alta y no cambia: `REFERENCE_AMOUNT_FIXED`);
  energía, proteínas, carbohidratos y grasas obligatorios y no negativos; la fibra opcional (sin ella, «sin dato», nunca
  cero). Un macronutriente no pasa de 100 g cada 100 g (150 cada 100 ml); proteínas, carbohidratos y grasas no suman más de
  101 g cada 100 g (150 cada 100 ml); la fibra no pasa a los carbohidratos totales; la energía no pasa de 900 kcal. Los
  carbohidratos son los totales por diferencia, con la fibra incluida (la convención de USDA), y la ayuda del formulario lo
  dice. La energía que no se condice con los macronutrientes (Atwater, la regla de la curaduría del catálogo base) es un
  aviso en el website que se puede confirmar, no un error.
- **ABA-R03 · El nombre no se repite** entre los alimentos de BE disponibles (sin tildes, mayúsculas ni espacios de más),
  en el alta, al renombrar, al volver a dar de alta y en «Sumar al canon» (API-ALI-09), siempre dentro del cerrojo
  `pg_advisory_xact_lock(hashtext('catalogo-de-alimentos-de-be:nombres'))`, tomado después del alimento: 422
  `NAME_ALREADY_IN_CATALOG`. Es lo que la revisión de #354 dejó pendiente en CEJ-04 y CEJ-05.
- **ABA-R04 · Lo que el origen no deja cambiar** es 422 con su ruta: `COMPOSITION_LOCKED_TO_SOURCE` (los valores de la
  tabla oficial y de Open Food Facts, RF-060) y `NOT_EDITABLE_FOR_ORIGIN` (la fuente fuera del canon; todo en la
  demostración). La respuesta dice qué se puede cambiar (`editable`), para que el website no lo deduzca.
- **ABA-R05 · Los cambios son historia por adición**: el nombre, los valores y la fuente, una versión nueva sucesora de la
  vigente (la de la tabla oficial y la de Open Food Facts copian `fuenteExterna`, `correspondencia` y `recurso`: de eso
  dependen «Verificado» y el origen de la fila); el grupo y las medidas, la fila siguiente sin autor; los otros nombres, un
  retiro («Lo quitó Administración») y nombres nuevos. Lo igual no agrega nada. Cambiar los valores del canon pide la fuente
  de los nuevos (`SOURCE_REQUIRED`). El grupo se cambia pero no se quita (no hay «sin grupo» en el pedido).
- **ABA-R06 · La fuente vigente del canon** es la de su versión vigente (`procedencia.canon.fuente`); la fila de
  `alimento_del_canon` es la del alta y no cambia. Lo sumado antes de DL-210 usa la del alta. «Sumar al canon» ya la escribe
  también en la versión.
- **ABA-R07 · La baja** es una versión `RETIRADO` con el mismo nombre, los mismos valores y la misma fuente, con el motivo
  si se escribió; **volver a darlo de alta**, una `DISPONIBLE`. El mismo estado: 422 `INVALID_STATE_TRANSITION`. Dado de
  baja, no se cambia.
- **ABA-R08 · Lo que ya lo usa**: los planes activados, las recetas y los registros conservan la versión que citaban
  (REG-06-101). Un borrador que lo usa se sigue guardando, pero validar lo señala y no se activa. Deja de aparecer en el
  buscador del profesional, entre los verificados (API-ALI-07) y como equivalente sugerido de las cargas a mano.
  **Vuelto a dar de alta, se cita de nuevo** en una receta: desde DL-210, `versionesCitables` mira si la versión vigente está
  retirada (antes, cualquier versión retirada de la historia; para una carga a mano es lo mismo, porque su retiro no vuelve).
- **ABA-R09 · Concurrencia e idempotencia**: cada escritura toma el alimento con `FOR NO KEY UPDATE`, va contra la versión
  que se vio (`v` y la cantidad de versiones, grupos, medidas, nombres y retiros de nombres: 409 `VERSION_CONFLICT`) y lleva
  su clave de idempotencia. Todo queda auditado (recurso `ElementoDeCatalogoNutricional`, UC-P10), sin los textos.
- **ABA-R10 · `autor_id` NULL** en las versiones, el grupo y las medidas quiere decir «BE»: por una migración o, con
  `procedencia.via = ADMINISTRACION`, por Administración. Que la base lo distinga con su propio campo y una guardia del rol
  queda como mejora a decidir (requiere el schema).

## La pantalla (`/admin/foods`)

- Tres vistas, con la vista en la dirección (`?vista=`): **«Catálogo de BE»** (por omisión), «Parecidos» y «Cargas a mano»
  (antes «Uno por uno»).
- La barra: el buscador, «Mostrar» (Disponibles, Dados de baja, Todos), Origen, Grupo y «Nuevo alimento».
- La fila: la miniatura de los catálogos de Administración con el ícono del grupo, el nombre, la etiqueta del origen, los
  valores en un renglón, el grupo, las medidas, «Dado de baja» y «Editar» (o «Ver», en la demostración) o «Volver a dar de
  alta».
- El formulario en la página: nombre, base (solo en el alta), los cinco valores con la energía esperada en vivo, grupo,
  medidas, otros nombres y fuente (editable en el canon; de solo lectura en la tabla oficial y en Open Food Facts, con
  «Crear uno del canon a partir de este»). Debajo, **Historia** (qué, quién y cuándo) y **Lo usan** (lo que conserva su
  versión, las equivalencias y las recetas del Recetario de BE, con si citan la versión de hoy). «Dar de baja» con el
  diálogo de la página, que avisa si es el equivalente de cargas a mano y pide un motivo opcional.
- Después del alta, el formulario queda abierto en edición; lo hecho, en el renglón fijo (RP-19).
- Cargando, el error con «Reintentar» y los dos vacíos. «Ver más» en todas las listas.
- La revisión de las cargas a mano pasa al renglón fijo, «Reintentar», «Ver más» y la miniatura; «Sumar al canon» marca el
  nombre repetido en su campo y ofrece «Abrirlo en el catálogo».
- El menú «Catálogo de BE» dice «Alimentos · Darlos de alta, cambiarlos o darlos de baja; revisar las cargas a mano».

## Pruebas

| ID | Dónde | Qué |
|---|---|---|
| TEST-ABA-D01 a D06 | `packages/domain/src/contratos-catalogo-de-alimentos.test.ts` | Las cinco operaciones; los esquemas; los límites; Atwater; lo editable por origen; los textos |
| TEST-ABA-01 a 10 | `test/integration/catalogo-de-alimentos-de-be.int-spec.ts` | Alta con todo; validaciones; nombres repetidos (alta, renombre, reactivación, «Sumar al canon», a la vez); cambios por adición; la tabla oficial renombrada sigue «Verificado»; baja y alta de nuevo con el plan, la receta, el registro y el borrador; permisos; demostración fuera de `test`; la lista; la auditoría |
| TEST-CT ALI-10 a 14 | `test/integration/contrato.int-spec.ts` | Éxitos y errores declarados |
| TEST-ABA-WEB-01 a 05 | `apps/web/test/catalogo-de-alimentos-de-be.test.mjs` | El alta, el cambio, la energía, la pantalla y la revisión |

## A qué prestar atención

1. **«Lo pendiente» del inicio** lleva a `/admin/foods`, que ahora abre el catálogo: las cargas sin revisar están a un toque,
   en «Cargas a mano». Si se prefiere, el enlace puede llevar `?vista=cargas` (está en `lo-pendiente.ts`, fuera de este
   paquete).
2. **Open Food Facts dado de baja**: si un profesional vuelve a importar el mismo producto, la importación apunta al mismo
   elemento (DL-141 D-1) y lo encuentra dado de baja. Hay que verificar en `integraciones` que lo diga y no lo reactive solo.
3. **`semilla-del-recetario.ts`** sigue mirando «cualquier versión retirada» para la siembra del Recetario: no cambia nada
   hoy (la siembra ya corrió), pero si se vuelve a sembrar con un alimento vuelto de alta, lo saltearía.
4. **El kit común del catálogo** (barra, estados, historia) que arma el encargo B: esta pantalla usa las clases existentes;
   pasarla al kit es un paso corto de unificación al integrar.

## Texto de DL-210 para `docs/DEUDA_LEGAJO.md`

> ## DL-210 — El catálogo de alimentos de BE en Administración: alta, cambios y baja
>
> **Origen:** pedido de Dirección del 2026-12-02 («cada cosa del Catálogo de BE debería tener un ABM bien hecho; también
> debería aparecer un ABM de alimentos»). **Estado:** integrada, a ratificar.
>
> **Qué decide.** Administración da de alta alimentos en el canon de BE, cambia los alimentos de BE (la tabla oficial, el
> canon y lo importado de Open Food Facts) y los da de baja o los vuelve a dar de alta, sin borrar nada (API-ALI-10 a 14,
> familia ALI de DL-180, con la autorización de WP-ADMINISTRACION). Las cargas a mano de los profesionales siguen siendo de
> quien las cargó (NUA-D14) y no entran.
>
> **Reglas.** ABA-R01 a R10 de `docs/paquetes/WP-ABM-ALIMENTOS.md`: el alta en el canon; los límites de los valores y la
> base fija; el nombre que no se repite entre los disponibles, con un cerrojo, también al renombrar, al reactivar y en
> «Sumar al canon»; lo que el origen no deja cambiar (RF-060: los valores de la tabla oficial y de Open Food Facts son los de
> su fuente); la historia por adición, que copia la fuente externa y la correspondencia; la fuente vigente del canon en cada
> versión; la baja como versión RETIRADO; lo que ya lo cita conserva su versión (REG-06-101), y un alimento vuelto de alta se
> cita de nuevo.
>
> **Sin cambios de schema.** `autor_id` NULL en las versiones, el grupo y las medidas pasa a querer decir «BE, por migración
> o por Administración»; la diferencia está en `procedencia.via`, como en DL-207. Que la base lo distinga con su propio
> campo queda como mejora a decidir.
>
> **Qué no decide.** Sumar nutrientes (sodio, azúcares, saturadas): `ComposicionSchema` es estricto y lo leen la API, el
> cálculo y los clientes instalados; queda para Dirección.
