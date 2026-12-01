# WP-RESUMEN-Y-REVISIONES · El Resumen y las Revisiones de cada área, la silueta en el resumen de Antropometría

**Estado:** PLAN, para auditar antes de programar (Dirección, 30/11). Nada de esto está programado todavía. Los IDs
(`RR-xx`) son los del paquete; las decisiones (`RR-Dxx`), a ratificar.

**Origen.**
- Elián pidió el 30/11 rediseñar Nutrición › Resumen y Nutrición › Revisiones con un análisis de ChatGPT: el Resumen
  responde «¿cómo está la persona hoy?» y las Revisiones, «¿cómo llegamos hasta acá?».
- Pidió llevar lo mismo a Entrenamiento y usar en los resúmenes de Antropometría la silueta que ya usa la lámina.
- **Plazo** (fechas de 2026: el lunes es 30/11):
  - integrado el **miércoles 2/12 a la noche**;
  - el **jueves 3/12** queda para arreglos chicos de lo ya integrado, la certificación de Dirección y el ensayo;
  - nada visual de riesgo se integra después del jueves a la noche;
  - el simulacro es el **viernes 4/12**.

**La base del plan.**
- Es `main` (`c90695bf`) **más** la rama `ux/sofisticado-3` (`7030b28d`), ya verificada (npm test de la raíz y 41/41 recorridos) y pendiente de integrar.
- Esa rama toca archivos que este plan también toca:
  - `nutrition/resumen.tsx` (las filas con `datos--alineados`);
  - `nutrition/revisiones.tsx` y `training/revisiones.tsx` (la lista unida, «Aplicada el …»);
  - `anthropometry/evolucion.tsx` (abre con el peso o la cintura);
  - `seguimiento/preguntas.tsx`, `historia-anterior-en-pantalla.tsx`, `workspace.tsx` y `globals.css`.
- El plan se programa encima de esa rama.

**Quién integra y cuándo.**
- Otra máquina integra los pedidos con la CI en verde: unos 25 minutos de pruebas unitarias y 41 recorridos de navegador.
- Mientras se recarga la muestra del tutor en test, no se integra nada.

**Los IDs declarados** (la numeración salta por sección, a propósito):
- RR-01 a RR-08 (Resumen);
- RR-10 a RR-14 (Revisiones);
- RR-20 y RR-21 (Plan y revisión nueva);
- RR-30 a RR-33 (la silueta);
- RR-40 y RR-41 (Entrenamiento);
- las decisiones RR-D1 a RR-D4.

**El criterio del paquete: una sola fuente de verdad.**
- Cada número nuevo sale de una función que ya existe y ya está probada, en `packages/domain` o en `apps/web/src/app/pro/advisees/**`, nunca de una copia.
- Si una pantalla muestra un dato que otra ya muestra, usa la misma función. Si mañana cambia esa función, cambian las dos juntas y nada se rompe.
- **No hay operaciones nuevas en la API, ni migraciones, ni cambios en lo que lee la APK** (DL-152). Todo sale de lecturas que el website ya hace.

**Lo que no cambia.**
- El legajo (`docs/legajo/**`) no se edita.
- Las reglas de pantalla ratificadas:
  - **ubicar, no calificar**: nunca «cumplimiento» ni «adherencia», tampoco en negación (B05);
  - **un porcentaje siempre con su base y el número real** (decisión del 18/11);
  - **una cobertura no lleva porcentaje** (GUIA-UX-UI);
  - **lo registrado se muestra al lado del objetivo, sin restar** (DL-153);
  - **no hay anillos con macros en gramos** (DL-163 D-10, TB-22);
  - **«Sin registro» nunca es un cero**;
  - **dos áreas superpuestas no prueban una causa**.

---

## 0. Lo que ya existe y en qué se apoya cada pieza

| Pieza existente | Dónde | La usan |
| --- | --- | --- |
| El marco del área (cabecera, chip de acceso neutro, pestañas, «Contexto», «Hay datos nuevos») | `apps/web/src/app/pro/advisees/marco-del-area.tsx` | todas |
| La lectura del contexto de la revisión (API-NUT-17): `previousReviews` sin paginar, `pendingReview`, `descriptiveContrast.days` de 7 días | `nutrition/resumen.tsx:77-82`; `packages/domain/src/contratos-nutricion.ts:523-637`; `apps/api/src/nutricion/revisiones.service.ts:147-163` | RR-01, RR-03, RR-12 |
| La fila «Última revisión» de Entrenamiento | `training/resumen.tsx:332-347` | RR-01 |
| La tira del objetivo de la ficha (íconos, gramos, `energy_share`) | `seguimiento/tira-del-objetivo.tsx` | RR-02 |
| La línea del objetivo con el % y su base («Proteínas 79 g · 18 % de las 1.750 kcal») | `nutrition/suma-de-los-rangos.tsx:118-169` (`KcalDelObjetivo`); `nutrition/planificacion.ts:470-487` | RR-02 |
| La cobertura de la ficha («X de N días con algún registro») y `textoDelPrimerPlan` | `packages/domain/src/sintesis-del-resumen.ts:280, 418-425` | RR-03 |
| Los pendientes cerrados de la ficha (REVISION_SIN_APLICAR, PROXIMA_REVISION, BORRADOR_SIN_ACTIVAR…) | `packages/domain/src/sintesis-del-resumen.ts:164-202`; también los usa «De a una» (`apps/web/src/app/pro/cajon-de-a-una.tsx`) | RR-04 |
| La media de los días con valor (DL-153 D-1) y los escalones del objetivo por fecha (API-PRJ-01 `objectiveSteps`) | `seguimiento/series-del-analisis.ts:397-443`; `packages/domain/src/contratos-analisis.ts:270-345` | RR-05 |
| La tira «Comidas del plan» de Registros (comida × día, con formas) | `graficos/nutricion/indicado-y-registrado-por-dia.ts:66-87`; `nutrition/registros.tsx:82-83,166` | RR-06 |
| Lo que creó una revisión aplicada (`createdPlanId`, `createdObjectiveVersionId`, `processStateAfter`) y abrir una versión por su id | `contratos-nutricion.ts:584-593`; `aplicar-la-revision.ts:40-46`; `VersionDeLaEvidencia` en `nutrition/revisiones.tsx:520-543` | RR-10 |
| Abrir y enfocar una revisión pedida (`revision=`) | `useLaRevisionPedida`, `retorno-y-preparacion.tsx:41-50` | RR-01, RR-11, RR-12 |
| La Línea de tiempo de la ficha (planes, objetivos, revisiones, tomas; vista «Hitos») | `seguimiento/linea-de-tiempo.tsx`; `seguimiento/registro-original.tsx` | RR-11, RR-12 |
| «Patrones»: GR-11 (versiones como franjas), GR-12 (kcal con el objetivo como escalón), GR-13 (macros), «Alineadas» | `graficos/patrones/**`; `graficos/nutricion/temporadas.ts` | RR-13 |
| Analizar «¿Qué cambió entre dos etapas?» con parámetros en la dirección | `seguimiento/etapas.tsx`; `seguimiento/estado.ts:357-392` | RR-14 |
| El comparador de versiones de «Antes de activar» | `comparar-versiones.ts:281-309` (`compararNutricion`, `compararEntrenamiento`); tope de 5 en `antes-de-activar.ts:97` | RR-20 |
| La revisión en preparación (3 pasos, 6 resultados cerrados) | `revision-en-preparacion.tsx`; `nutrition/revisiones.tsx:179-435` | RR-21 |
| **La lámina:** composición pura de una toma y de una serie de tomas sobre la figura, y su dibujo en SVG | `packages/domain/src/lamina.ts:507` (`componerMedicion`), `:836` (`componerSerie`), `figura-de-lamina.ts`; `anthropometry/lamina-dibujo.tsx` (`LaminaSvg`); `anthropometry/lamina.tsx` | RR-30 a RR-33 |
| La evolución de las últimas tomas en pares (TB-50) | `seguimiento/evolucion-de-las-tomas.ts`, `…-en-pantalla.tsx` | RR-31 |

---

## 1. Nutrición › Resumen («¿Cómo está la persona hoy?»)

Archivo principal: `apps/web/src/app/pro/advisees/nutrition/resumen.tsx`. Las filas nuevas van en «Estado del seguimiento» (`datos datos--alineados`), no como tarjetas sueltas: la pantalla mantiene un solo punto fuerte.

### RR-01 · «Última revisión»
- **Qué se ve:** «Última revisión: Mantener · 18 nov 2026 · aplicada el 18 nov · Próxima acción: Seguir con el plan y revisar en cinco semanas.»
  - Sin aplicar, dice «sin aplicar».
  - Con Finalizar, dice «Cierre: …» en lugar de «Próxima acción», como `nutrition/revisiones.tsx:479`.
  - Sin revisiones: «Todavía no hay revisiones.»
  - El botón «Ver la revisión» abre Revisiones con `revision=<id>`, que ya la busca, la enfoca y muestra su «Aplicar».
- **Cómo:**
  - El dato es `contexto.previousReviews[0]`, de la lectura API-NUT-17 que la pantalla ya hace.
  - Los rótulos salen de `ETIQUETA_DE_RESULTADO` (`copy-nutricion.ts:26`) y la navegación usa `ir({ vista: 'revisiones', revision })`.
  - La fila cuelga de la misma lectura que «Seguimiento nutricional»: si falla, dice «No se pudo leer.», como hoy, y el recorrido `faltaUnaParte` lo sigue viendo.
- **Entrenamiento, en el mismo commit:** la fila existente (`training/resumen.tsx:332-347`) suma «aplicada / sin aplicar», «Cierre» para Finalizar y `revision=` en «Ver revisiones».
- **Pruebas:**
  - una unitaria por cada estado (aplicada, sin aplicar, cierre, ninguna);
  - un paso nuevo de recorrido: desde el Resumen, «Ver la revisión» abre y enfoca esa revisión.

### RR-02 · El objetivo con la tira de la ficha y su versión
- **Qué se ve:**
  - El título: «Objetivo · versión 4, vigente desde el 23 jul 2026».
  - Las filas «Requerimiento energético» y «Proteínas · carbohidratos · grasas» pasan a ser la tira de la ficha: Calorías 1.950 kcal · Carbohidratos 228 g · Grasas 62 g · Proteínas 120 g, con sus íconos.
  - Debajo, **visible** (no detrás del «?»), cada macro con su % y su base: «Proteínas 120 g · 25 % de las 1.950 kcal».
  - Si los gramos no cierran con las kcal, el aviso «no coinciden» que ya existe.
  - Siguen igual «Objetivo declarado por el profesional», «Fundamento», «Referencia y cálculo» e «Historia del objetivo (N versiones)».
- **Cómo:**
  - `TiraDelObjetivo`, más la variante **no compacta** de `KcalDelObjetivo` (su lista visible `data-porcentajes-del-objetivo`; la compacta esconde el % detrás del «?»).
  - Los objetivos se leen con `todasLasPaginas` **dentro de la misma lectura parcial**, no con un quinto hook. Así el número de versión es correcto y, si la lectura falla, dice «No se pudo leer».
  - Se conserva `objetivos.ok`, porque el recorrido `sinSaltos` espera «Nueva versión de objetivo».
  - De paso arregla un error: un objetivo declarado como proporción de las kcal (`energy_share`) hoy se imprime con «g» (`resumen.tsx:268-271`).
- **Pruebas:**
  - unitarias con un objetivo en gramos, uno en proporción y uno que no cierra;
  - las guardias de vocabulario (T13, NUP-08), que ya pasan esas piezas en el editor y la ficha.
- **Por qué no la dona de la propuesta:** choca con DL-163 D-10 y TB-22 («con gramos no se dibuja»). La tira, con el % y su base, dice lo mismo y ya cumple.

### RR-03 · «Registros de comida», con la misma cuenta que la ficha
- **Qué se ve:** «Últimos 7 días (24 al 30 nov): 5 de 7 días con algún registro · 2 sin registros · hoy, en curso.» Si el plan empezó adentro del período, se agrega «El plan rige desde el 27 nov». Nunca un «%». El botón «Ver registros» abre Registros con el mismo período.
- **Cómo:**
  - Se extrae a una función de dominio la cuenta que hoy hace la ficha (`sintesis-del-resumen.ts:418-425`): N son todos los días del período, hoy incluido, y los días antes del plan se explican con `textoDelPrimerPlan`.
  - La ficha y el Resumen llaman a **esa** función. Así nunca hay dos denominadores detrás de la misma frase (lo marcó la crítica del plan).
  - El período es el de la lectura API-NUT-17 y se escribe en la fila, para que no se confunda con el de la ficha.
  - El archivo nuevo se suma a la lista `DOMINIOS` de `scripts/copy-pantallas.test.cjs`, así la guardia de vocabulario lo lee.
- **Pruebas:**
  - unitarias: sin registros, con el plan empezado en el medio, con hoy en curso y sin plan vigente;
  - una aserción que verifica que no aparece «%».

### RR-04 · «Pendientes», los mismos que la ficha
- **Qué se ve:** la lista cerrada que ya calcula la ficha, con sus verbos fijos y sin colores de alarma:
  - «Revisión sin aplicar» → «Aplicar»;
  - «Próxima revisión: domingo 6 dic, en 6 días»;
  - «Plan en borrador desde el … → Seguir el borrador».

  Vacía: «Nada pendiente con lo registrado.»
- **Cómo:**
  - `sintesisDelResumen` con los datos de API-DSH-03, que el marco del área ya lee (`marco-del-area.tsx:199, 217-231`) pero hoy solo guarda `domains`.
  - El marco pasa a exponer el `resumen` por un contexto **con un estado de error propio**: si la lectura falla, la sección dice «No se pudo leer», nunca «Cargando…» para siempre.
  - La ficha, «De a una» y el Resumen del área usan la misma función, así los tres coinciden.
- **Riesgo:** toca el marco que comparten las cuatro áreas, aunque el cambio solo agrega. Se prueba en las cuatro.

### RR-05 · Lo registrado al lado del objetivo, sin restar
- **Qué se ve:** «1.870 kcal por día de media · con 22 de 30 días · 3 sin registro · 5 con cantidades faltantes · hoy no cuenta», al lado de «Objetivo del profesional: 1.950 kcal por día».
  - Lo mismo por macro.
  - Si el objetivo cambió dentro del período, va un tramo por escalón, cada uno con el objetivo que regía.
  - Va con «Cómo se calcula» y «Ver en Registros».
- **Cómo:** `resumirPeriodo` (la media de los días con valor, DL-153 D-1 ratificada) sobre la serie de API-PRJ-01, con los `objectiveSteps` de cada fecha.
- **Por qué sin «−80 kcal» ni «En objetivo»:** DL-153 («ni distancia a un objetivo», «ni como cumplimiento del objetivo»). Además, el registro incompleto haría leer la diferencia como «comió menos».

### RR-06 · Comida × día
- **Qué se ve:** la tira «Comidas del plan» de Registros, en chico:
  - las filas son las comidas del plan (no una lista fija desayuno…cena) y las columnas, los días;
  - formas, no colores: con la opción del plan, comida diferente, sin registro, sin plan vigente, día tipo sin determinar y hoy en curso;
  - las marcas «Sin confirmar» y «Distinta de lo indicado»;
  - cada día lleva a Registros con `desde=hasta=<día>`;
  - una tabla equivalente para el lector de pantalla.
- **Cómo:** `comidasDelDia` y `tiraDeLasComidas` (`indicado-y-registrado-por-dia.ts:66-87`) sobre los 7 días de API-NUT-17, con el componente de Registros en una variante compacta.
- **Por qué sin el ✓ verde «Según plan»:** se lee como cumplimiento.

### RR-07 · «Última toma» (Antropometría, si hay acceso)
- **Qué se ve:**
  - Con acceso a Antropometría, la silueta compacta de RR-30: la última toma contra la anterior sobre el cuerpo.
  - Con el **resumen compartido** (un nutricionista que no mide; DL-176), una fila: «Última toma: 28 nov · Peso 71,4 kg · Masa grasa 14,2 kg (Durnin y Womersley) · Calculado», sin la figura, porque las masas no tienen un sitio en el cuerpo.
  - Sin acceso, nada.
  - El botón «Ver la evolución» abre Antropometría › Evolución.
- **Cómo:** RR-30 con las lecturas que ya usa la lámina (API-ANT-04) o la del panel «Contexto › Cuerpo» (`contexto/panel.tsx:397-463`) para el resumen compartido. Cada lectura queda en «Quién miró», como hoy.

### RR-08 · El Resumen a todo el ancho, en dos columnas
- **Qué se ve:**
  - desde 80 rem de contenedor: «Estado del seguimiento», «Pendientes» y «Registros» a la izquierda, y «Objetivo» y «Última toma» a la derecha;
  - debajo, las acciones, con un solo botón lleno;
  - en un contenedor angosto, una columna.
- **Cómo:**
  - una *container query* sobre el contenedor de la vista (no sobre la ventana);
  - un ancho máximo para los formularios que se abren adentro;
  - el patrón de grilla de `.antes-de-activar` (`globals.css:1181`).
- **Riesgo:** es el cambio visual de más riesgo. Va en un commit propio, que se puede sacar solo. Un paso de recorrido mide que la pantalla no se desplace de costado en los seis anchos de escritorio. Lleva capturas en Claro y Azul noche.

---

## 2. Nutrición › Revisiones («¿Cómo llegamos hasta acá?»)

Archivos: `nutrition/revisiones.tsx`, `training/revisiones.tsx`. La lista compacta que aprobó Dirección el 30/11 sigue siendo la base.

### RR-10 · Lo que dejó una revisión aplicada
- **Qué se ve:**
  - Debajo de «Aplicada el …», en pasado:
    - «Al aplicarla se preparó una versión nueva del plan en borrador» + «Ver esa versión»;
    - «Al aplicarla se emitió una versión nueva del objetivo» + «Ver el objetivo»;
    - «Al aplicarla se cerró el seguimiento. La historia se conserva.»
  - Nada para Mantener ni para Reprogramar revisión.
- **Cómo:**
  - el enlace abre **esa** versión por su id, en el panel, con `consultarPlan` y `VersionDeLaEvidencia`, no la pestaña Plan (que mostraría el borrador o la versión de hoy);
  - si la versión ya no existe o no se ve, lo dice;
  - en las dos áreas.

### RR-11 · Llegar a la revisión justa
- «Ver en Nutrición · Revisiones» de la Línea de tiempo (`registro-original.tsx:43,47`) y «Desde la revisión del …» de la tarjeta de la ficha (`resumen-area.tsx:503-507`) pasan `revision=<id>`.

### RR-12 · Historia del seguimiento
- **Qué se ve:**
  - Arriba de la lista, una línea de tiempo con las evaluaciones, las versiones del objetivo, las activaciones de plan y las revisiones, con filtros: Todos, Objetivos, Planes, Revisiones y Evaluaciones.
  - Las revisiones «Mantener» seguidas se agrupan en un renglón que se abre: «7 revisiones · Mantener · may–nov · todas aplicadas». Si alguna está sin aplicar, el grupo lo dice. Un `revision=` abre su grupo.
  - Solo se dibujan las relaciones que se pueden reconstruir: la revisión que creó un plan (`createdPlanId`) y el objetivo que cita una evaluación (`objective.evaluationId`). Ninguna flecha entre hechos que solo están cerca en el tiempo.
- **Cómo:**
  - una función pura nueva en `packages/domain` (con pruebas) que une las cuatro lecturas que el Resumen ya hace;
  - los objetivos y los planes, con todas las páginas;
  - `previousReviews` no tiene páginas.
- **Por qué no «rutinarias»:** el grupo dice qué son («Mantener»), no las califica.

### RR-13 · La estrategia en el tiempo
- **Qué se ve:** plegado arriba de la historia, el gráfico de «Patrones», «Alineadas», en el año:
  - las versiones del plan como franjas neutras («Plan v3 · desde el 2/9»);
  - el objetivo de kcal como escalón (GR-12);
  - los macros (GR-13).

  El peso aparece solo a pedido y con acceso, con «Coinciden en el tiempo; esto no prueba que una cosa cause la otra.».
- **Cómo:** el componente de «Patrones» (`PatronesDelPlan`, que ya usan los dos editores) con un enfoque propio. No es un tercer motor de gráficos.
- **Por qué sin «Déficit / Mantenimiento» en las franjas:** el objetivo no tiene ese dato (ver RR-D3).

### RR-14 · Antes y después
- **Qué se ve:** en cada revisión aplicada y en cada activación, «¿Qué cambió entre la versión anterior y esta?», que abre Analizar › «¿Qué cambió entre dos etapas?» con esas dos versiones ya elegidas.
- **Cómo:** los parámetros de la dirección que Analizar ya lee (`seguimiento/estado.ts:357-392`).
- **A auditar:** esa pregunta muestra una columna «B − A». Hay que confirmar que es compatible con DL-153 (es una herramienta de Analizar ya existente, no del Resumen).

---

## 3. Plan y revisión nueva

### RR-20 · El historial del plan se abre y se compara
- **Qué se ve:** cada versión del «Historial» del plan se abre en solo lectura y tiene «Comparar con la anterior». La comparación tiene las filas de siempre más el cambio del objetivo, sin el tope de cinco («Ver todo»). «Cambió el objetivo» o «Cambió el plan», sin juzgar si un cambio es «estratégico» u «operativo».
- **Cómo:**
  - `compararNutricion` / `compararEntrenamiento` (`comparar-versiones.ts`), que hoy usa «Antes de activar» entre el borrador y la vigente;
  - el tope de 5 sale de `antes-de-activar.ts:97` y `cuadro-antes-de-activar.tsx:205` detrás de «Ver todo»;
  - los totales por día tipo, si entran, van como rango («de 1.850 a 2.420 kcal según lo que elija»), nunca como un número.

### RR-21 · Revisión nueva con la evidencia arriba
- **Qué se ve:**
  - En el primer paso de la revisión en preparación, un resumen de la evidencia del período, con las cuentas de RR-03 y RR-05 y sin nada elegido de antemano.
  - Después de «Registrar revisión», un segundo acto explícito: «Aplicar y abrir el borrador», en los resultados que crean un borrador.
  - Las seis decisiones siguen siendo las seis (INV-06-09, la API y la app):
    - «Cambiar objetivo y plan» es Cambiar objetivo más un borrador;
    - «Solicitar más información» es «Pedir información».
- **Cómo:** las funciones de RR-03 y RR-05; el aplicar de siempre (`aplicar-la-revision.ts`) y la navegación al editor.

---

## 4. Antropometría: la silueta en los resúmenes (pedido de Elián)

### RR-30 · La silueta compacta de las últimas tomas
- **Qué es:** la misma lámina de Antropometría en chico. La figura con cada sitio de la última toma y la anterior: el valor y la diferencia con su signo, en un solo color (ubica, no califica). Perímetros y pliegues, tren superior y tren inferior.
- **Cómo:**
  - `componerSerie` (`packages/domain/src/lamina.ts:836`, hasta 8 tomas; la serie no tiene cuerpo entero, por eso tren superior o inferior) y `LaminaSvg` (`anthropometry/lamina-dibujo.tsx`), que se escala al ancho;
  - los detalles de las tomas, con la misma lectura que usa la lámina (`useDetalles`, API-ANT-04);
  - un componente nuevo `SiluetaDeLasTomas`, sin lógica propia: compone con el dominio y dibuja con `LaminaSvg`.
  - Si mañana cambia la lámina, cambia también el resumen.
- **La figura (hombre o mujer):** la lámina la elige el profesional y no la guarda (DL-111). Ver RR-D1.

### RR-31 · En la ficha, tarjeta de Antropometría
- La silueta compacta (tren superior por omisión, con el cambio de tren) arriba de «Evolución en las últimas tomas» (TB-50, los pares que pidió Dirección el 7/11), que queda plegada debajo.
- «Composición de la última toma» sigue igual.

### RR-32 · Tocar un sitio abre su gráfico
- Cada sitio es un enlace a Antropometría › Evolución con esa métrica elegida.
- Hay que sumar `metrica=` a la dirección: hoy la métrica elegida vive en el estado de `anthropometry/evolucion.tsx` (`metricaPedida`). Se lee de la dirección con prioridad sobre la de omisión (peso o cintura).

### RR-33 · En Nutrición › Resumen
- Es RR-07.

---

## 5. Entrenamiento, con sus palabras

- **RR-40 · Resumen:** se reusan RR-01, RR-04 y RR-08.
  - Hay una fila «Sesiones registradas»: «12 sesiones registradas · 112 de 130 series indicadas, en 30 días». Suma `FilaDeSesion.registradas` y `planificadas` (`registros-de-entrenamiento.ts:298-300`). Las sesiones de registro rápido y las resumidas no se comparan serie por serie.
  - Nunca «volumen», «cumplimiento», «adherencia» ni «progresar» (`copy-entrenamiento.ts:305-344`); el «%» solo como «% RM».
- **RR-41 · Revisiones:** RR-10, RR-11 y RR-12, con `compararEntrenamiento` en RR-20.
  - El gráfico de RR-13 es el de cada ejercicio (carga y 1RM estimado con las versiones de fondo), que ya existe.
  - No hay una suma del plan entero, porque los ejercicios no se combinan.
- **Las piezas compartidas reciben como parámetros** la lista de términos del área y la unidad de cobertura (días en Nutrición, sesiones en Entrenamiento).

---

## 6. Lo que queda afuera, y por qué

| De la propuesta | Por qué no |
| --- | --- |
| La dona de macros | DL-163 D-10 / TB-22: con gramos no se dibuja un anillo. RR-02 dice lo mismo con la tira y el % con su base. |
| «Cobertura 87 %» | GUIA-UX-UI («una cobertura no lleva porcentaje») y DL-153. RR-03 lo cuenta. |
| «−80 kcal», «En objetivo», barras que se llenan | DL-153: ni distancia a un objetivo ni cumplimiento. RR-05 pone los dos números lado a lado. |
| ✓ verde «Según plan» | Se lee como cumplimiento. RR-06 usa formas. |
| «Evaluación nutricional antigua» | BE no decide qué es urgente (`accion-de-la-ficha.ts:8-16`); se dice la fecha. |
| «Activo» verde en la cabecera | En BE «Activo» es el acceso, neutro a propósito; el estado del seguimiento es otra fila. |
| Renombrar «Revisiones» a «Evolución y revisiones» | «Evolución» ya es la pestaña de Antropometría. |
| Dos decisiones nuevas en la revisión | Los seis resultados son cerrados (INV-06-09, API, app). |
| Escala de hambre de 1 a 10 | Dato de salud nuevo: DL, revisión legal y consentimiento. Hoy existe la pregunta categórica del formulario de inicio. |
| Etiqueta «Mantenimiento / Déficit» en el objetivo | Ver RR-D3. |

## 7. Decisiones a ratificar

- **RR-D1 · La figura de la silueta en los resúmenes:** hombre o mujer.
  - Propuesta: la del sexo con que se guardaron los cálculos de la última toma (`sexoGuardado`); sin cálculos guardados, un selector en la tarjeta, sin guardar.
  - Nunca se deduce de otro dato.
- **RR-D2 · La silueta en la tarjeta de la ficha va arriba de los pares de TB-50** (que quedan plegados), no en su lugar.
- **RR-D3 · «Tipo de objetivo» (Mantenimiento / Déficit / Superávit):** es un campo nuevo, declarado por el profesional, con una operación nueva y su DL; solo para el profesional (DL-152). Propuesta: después del 4/12. Mientras tanto, se muestran el «Fundamento» y el «Déficit de 300 kcal por día» donde lo guardó el calculador.
- **RR-D4 · Agrupar las revisiones «Mantener» seguidas (RR-12)**, con el texto del grupo como está arriba.

## 8. Pruebas y cómo se integra

- **Unitarias:** cada función nueva de dominio y de web, con sus casos borde (sin datos, sin acceso, falla de lectura, un objetivo en proporción, el plan empezado en el medio, hoy en curso).
- **Guardias de siempre:** vocabulario (T13, NUP-08, TEST-EE-22), contraste y enlaces.
- **Recorridos de navegador:** los 41 de siempre, más pasos nuevos:
  - desde el Resumen, «Ver la revisión» abre esa revisión;
  - una revisión aplicada dice lo que dejó y abre esa versión;
  - «Comparar con la anterior» en el Historial;
  - la silueta se dibuja en la ficha y un sitio abre su evolución;
  - el Resumen a dos columnas no se desplaza de costado en seis anchos.
- **Capturas:** las pantallas tocadas, en Claro y Azul noche, en 1280, 1536 y 1920, con la muestra del tutor.
- **Integración:**
  - dos pedidos: Resumen + RR-10/11, el martes 1/12 a la noche; el resto, el miércoles 2/12 a la noche;
  - cada pieza en su commit, para sacarla sola si algo no convence;
  - antes de etiquetar: el `npm test` de la raíz completo y los recorridos completos;
  - lo que no entre el miércoles 2/12 a la noche queda para después del 4/12, sin apuro; el jueves 3/12 solo se arregla
    lo ya integrado.

---

## 9. Mercado Pago (WP-SUSCRIPCIONES, ya programado, sin integrar)

Está en la rama `wp/suscripciones` (PR #344, sin etiqueta), con su documento `docs/paquetes/WP-SUSCRIPCIONES.md`. Lo que hace, en corto:

- **El modelo de precios de Dirección:**
  - por persona activa, por área y por mes, en bloques de 10;
  - Nutrición y Entrenamiento 4.000, Antropometría 3.000;
  - con el pack de las tres, Nutrición y Entrenamiento a 3.500 y Antropometría a 3.000;
  - con el prepago (3, 6 o 12 meses), Nutrición y Entrenamiento a 3.000 y Antropometría a 2.000;
  - plan gratuito hasta 3 personas.

  La tarifa es versionada y la cambia Administración. La API cotiza con la misma función que la pantalla y nunca le cree un monto al cliente.
- **Sin pago no se bloquea nada:** lo comercial va aparte de la habilitación y de la autorización. Administración «habilita, pero no mira»: ningún dato de salud.
- **Pantallas:**
  - «Tu suscripción» (`/pro/subscription`): elegir, pagar con Mercado Pago (el enlace y su QR) y dar de baja con un botón;
  - Administración › «Comercial» (`/admin/commercial`) y «Cuentas y permisos» (`/admin/accounts`).
- **Mercado Pago:**
  - suscripciones (`/preapproval`) en modo prueba;
  - notificaciones firmadas (`x-signature`), guardadas una vez y procesadas después;
  - BE consulta el recurso, no le cree al cuerpo;
  - la baja vale solo si Mercado Pago la confirma.

  Sin credenciales, un proveedor simulado con su página de pago de prueba.
- **Seguridad del dinero:**
  - fuera de producción, una cuenta que no se confirma como de prueba no cobra: falla cerrado (SUS-D23);
  - el comprador de prueba es obligatorio;
  - el token sin la clave de las notificaciones no arranca.
- **Pruebas:** dominio (17), API sin red (20), integración (23, con un Mercado Pago falso), website (10) y un recorrido de punta a punta.

**Cómo lo integraría:**
1. Dirección ratifica las decisiones SUS-D01 a D23 y confirma SUS-D12 (el pack y el prepago no se suman: rige el menor).
2. Se une main a la rama y se corre la verificación completa.
3. Se integra cuando Dirección lo confirme:
   - si es para el simulacro, a más tardar el jueves 3/12, después de la tanda visual;
   - si no, después del 4/12.

   Son pantallas nuevas que no tocan las existentes, y la migración es aditiva.
4. Elián configura Mercado Pago de prueba con su cuenta (§5 del documento): la aplicación, el vendedor y el comprador de prueba, el Access Token del vendedor, la URL de notificaciones y las tres variables en Render. Nada de eso va al repositorio.
5. Se prueba con la tarjeta de prueba `APRO`.
6. Para el simulacro: con Mercado Pago de prueba si quedó configurado; si no, con el simulado, que muestra el mismo camino.

**A auditar especialmente** (los supuestos de §4 del documento):
- la baja como `cancelled` o `canceled`;
- `finished` y `expired` como vencida;
- la confirmación de la cuenta de prueba con `GET /users/me` y `test_user`;
- el `init_point` con el vendedor de prueba;
- dónde se configuran las notificaciones de suscripciones.

---

## 10. La auditoría externa (30/11) y la ruta que quedó

La auditoría (ChatGPT, sobre `c90695bf`, `7030b28d`, `b0f61e55` y `6a212e60`) recortó el paquete. Lo verifiqué en el código.

**Afirmaciones del plan corregidas:**
- RR-03: la cuenta canónica es `coberturaNutricional` (`packages/domain/src/nutricion-del-analisis.ts:415`), que API-PRJ-01 ya devuelve (`apps/api/src/analisis/lectura-proyecciones.ts:134`). `sintesis-del-resumen.ts` solo la imprime.
- RR-10: el lector de la evidencia pide `planId`. Un objetivo necesita su propio destino. Además, el plan que deja una revisión aplicada es un **borrador**, y `VersionSoloLectura` supone una versión activada.
- RR-30: la lámina escalada a un tercio de 1536 deja el texto en unos 8,5 px. La silueta necesita un prototipo propio (cuerpo recortado y valores en HTML).
- RR-12: la fuente única de la historia es la Línea de tiempo del servidor, no una unión nueva en el navegador.

**Hecho** (rama `ux/resumen-revisiones`, un solo pedido junto con la tanda 3):

| Pieza | Qué hace | Prueba |
|---|---|---|
| RR-11 | La ficha y la línea de tiempo abren esa revisión (`revision=`), enfocada | TEST-RR-03 y el recorrido «evidencia» |
| RR-02 | El objetivo, cada macro con su unidad (`textoDelMacro`), más la cuenta compacta del editor | TEST-RR-02 |
| RR-01 | «Última revisión» en los dos Resúmenes, una sola pieza (`ultima-revision.tsx`) | TEST-RR-01 y el recorrido |
| RR-03 | Los registros de los últimos 7 días en el Resumen: la misma lectura, el mismo texto (`textoDeLaCobertura`) y el mismo rango que «Últimos 7 días» de la ficha | TEST-RR-04 y el recorrido |

**Después del 4/12, en este orden:**
1. RR-10 (con un destino para el borrador y para el objetivo);
2. RR-04 (extraer `pendientesDelArea`);
3. RR-05;
4. RR-12 («Hitos del período» desde el servidor);
5. el prototipo de RR-30, antes de RR-31, RR-32 y RR-07;
6. RR-08, sobre el contenido definitivo;
7. RR-13, RR-14, RR-20 y RR-21.

**Las decisiones RR-D1 a RR-D4.** Lo que recomendó la auditoría y apoyo:
- RR-D1: un selector local, sin guardarlo; nunca deducir la silueta del método de cálculo.
- RR-D2: los pares TB-50 siguen a la vista.
- RR-D3: se posterga.
- RR-D4: sí, después del 4/12, si el enlace directo abre el grupo correcto.

**Mercado Pago** (PR de suscripciones):
- El viernes va con el proveedor simulado.
- A corregir antes de usarlo con Mercado Pago real:
  - `cancelled` debe pasar a `canceled`, como dice la guía argentina de suscripciones;
  - SUS-D10 cita la Resolución 316/2018, derogada por la Disposición 954/2025;
  - `leerCobro` convierte un monto inválido en 0;
  - los cobros se piden con `limit=50`, sin recorrer las páginas.
