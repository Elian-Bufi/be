/**
 * Lo que un cliente declara que sabe mostrar (cabecera `X-BE-Capabilities`), y para qué lo usa la API.
 *
 * **DL-196 (punto 5; Dirección, 19/11 y 23/11): ya no hay compatibilidad con APK viejas.** Todos usan la última (0.32).
 * Por eso salió todo lo que trababa o retenía por la versión de la app: un plan con objetivos distintos por serie o con
 * series de calentamiento **se activa** aunque su titular nunca haya declarado nada (API-TRN-12 ya no responde 409
 * CLIENT_CAPABILITY_REQUIRED) y **se entrega** a cualquier pedido, con o sin la cabecera («Hoy», el período, el detalle,
 * abrir el borrador). Salieron con eso `planExigeObjetivosPorSerie`, `prescripcionExigeObjetivosPorSerie`,
 * `planTieneCalentamiento` y los textos de la activación bloqueada. La tabla `capacidad_de_cliente_declarada` queda en
 * desuso: la API ya no la escribe ni la lee.
 *
 * **En Entrenamiento queda el moldeo de la forma**, no una traba: a quien no declara una capacidad, la API le saca en el
 * borde los campos que su esquema estricto rechazaría, y recibe lo de antes. La APK 0.32 y el website las declaran todas:
 * - `training-set-kinds-1`: `setKind` explícito en las series (`sin-tipo-de-serie.interceptor.ts`);
 * - `training-session-groups-1`: los bloques de la sesión (`SinBloquesDeLaSesionInterceptor`);
 * - `training-effort-notation-1`: `effortNotation`;
 * - `training-set-targets-1` ya no decide nada en el servidor; sigue en la lista porque la APK 0.32 la declara.
 * `forms-format-3` y `pending-steps-texts-1` no son de Entrenamiento (formularios de formato 3 y pasos de los textos
 * vigentes) y siguen como estaban.
 */

/** La cabecera con la que un cliente declara lo que sabe mostrar: capacidades separadas por comas. */
export const HEADER_DE_CAPACIDADES = 'X-BE-Capabilities';

/**
 * El cliente muestra el objetivo de cada serie (API-SER-02). DL-196: ya no decide nada en el servidor (decidía activar y
 * entregar los planes con objetivos por serie); queda porque la APK 0.32 y el website la declaran.
 */
export const CAPACIDAD_OBJETIVOS_POR_SERIE = 'training-set-targets-1';

/**
 * DL-165 (WP-FORMULARIOS-RONDA-2, FR-08) · el cliente lee y dibuja las versiones de formulario de formato 3: el subcampo
 * de varias opciones en un renglón y lo demás que suma la ronda 2 (`loQueUsaDelFormato3`). Sin la capacidad (la APK 0.20
 * y las anteriores), una versión de formato 3 y sus solicitudes son, para ese pedido, el 404 de lo inexistente, y FRI-02
 * no las lista. La declaran la APK nueva y el website, que se despliega con la API.
 */
export const CAPACIDAD_FORMULARIOS_FORMATO_3 = 'forms-format-3';

/**
 * UF-05 de WP-USO-FINAL (DL-169; UF-D4) · el cliente sabe mostrar, en «Antes de seguir», la versión nueva de los términos y
 * de la información de privacidad (los pasos ACCEPT_TERMS y ACKNOWLEDGE_PRIVACY de API-ACC-07) y aceptarla con
 * API-ACC-08. API-ACC-07 no le pide esos pasos a un cliente que no la declara: la APK 0.24 pediría actualizar ante un paso
 * que no conoce (UF-T12). La declaran el website, que se despliega con la API, y la APK nueva.
 */
export const CAPACIDAD_TEXTOS_VIGENTES = 'pending-steps-texts-1';

/**
 * DL-178 · el cliente distingue las series de calentamiento: las muestra como «Calentamiento», las registra con
 * `setKind: WARM_UP` y no las cuenta. Solo a quien la declara le salen las series con `setKind` explícito; a quien no, con
 * la forma de siempre (su esquema estricto rechazaría el campo). DL-196: un plan con calentamiento se activa y se entrega
 * siempre; la capacidad solo decide la forma. La declaran el website, que se despliega con la API, y la APK nueva.
 */
export const CAPACIDAD_TIPOS_DE_SERIE = 'training-set-kinds-1';

/**
 * DL-263 · el cliente sabe leer una serie por tiempo: `repetitions: { seconds }`. A quien no la declara (la APK 0.44, que valida
 * las repeticiones con una unión estricta y rechazaría el plan entero), `SinSeriesPorTiempoInterceptor` le manda esa serie sin
 * repeticiones fijadas y con el tiempo en su nota, que esa app ya muestra. Nada se retiene. La declaran el website y la app nueva.
 */
export const CAPACIDAD_SERIES_POR_TIEMPO = 'training-timed-sets-1';

/**
 * DL-181 (WP-ENTRENAMIENTO-PLANIFICACION, ENP-D06) · el cliente sabe mostrar los bloques de la sesión: lee `exerciseGroups`
 * de cada sesión y `exerciseGroupId` de cada ejercicio y agrupa los ejercicios bajo su bloque. Solo a quien la declara le
 * salen las dos claves; a quien no, `SinBloquesDeLaSesionInterceptor` se las saca en el borde (su esquema estricto las
 * rechazaría) y recibe lo de antes: los mismos ejercicios en el mismo orden. Nada se retiene ni se bloquea: el registro
 * sigue siendo por ejercicio y nada se cuenta distinto. La declaran el website, que se despliega con la API, y la APK nueva.
 */
export const CAPACIDAD_BLOQUES_DE_LA_SESION = 'training-session-groups-1';

/**
 * DL-192 (WP-RPE-Y-MAXIMO-ESTIMADO, RPE-D08) · el cliente sabe preguntar y mostrar el esfuerzo en la notación del plan (RIR
 * o RPE): lee `effortNotation` de la versión (API-TRN-09) y de la sesión para registrar (API-SER-02), y sigue mandando el
 * RIR, que es el valor de las dos. Solo a quien la declara le sale el campo; a quien no, la forma de siempre (su esquema
 * estricto lo rechazaría). Nada se retiene ni se bloquea: una APK que pregunta en RIR guarda lo mismo que una que pregunta
 * en RPE. La declara la APK 0.32 (DL-194).
 */
export const CAPACIDAD_NOTACION_DEL_ESFUERZO = 'training-effort-notation-1';

/**
 * DL-198 (WP-EDITOR-ENTRENAMIENTO-TANDA-2, ET2-D07) · el cliente sabe decir en qué semana de la fase está la sesión para
 * registrar (API-SER-02): lee `week` («Semana 3 de 6 · descarga»). **La carga de esa semana llega a todos**, en los
 * mismos campos de siempre (otros valores, la misma forma): la capacidad solo suma el rótulo de la semana, que un esquema
 * estricto que no lo conoce rechazaría. La declara la APK nueva.
 */
export const CAPACIDAD_SEMANA_DE_LA_FASE = 'training-week-load-1';

/**
 * DL-198 (ET2-07 a ET2-09) · el cliente sabe preguntar el esfuerzo de la sesión al terminar (Foster, de 0 a 10) y
 * mandarlo con API-ESF-01: lee `askSessionEffort` de la sesión para registrar (API-SER-02). Sin la capacidad, la forma de
 * siempre: la app no pregunta y nada se retiene. La declara la APK nueva.
 */
export const CAPACIDAD_ESFUERZO_DE_LA_SESION = 'training-session-effort-1';

/**
 * DL-202 (WP-ESFUERZO-POR-SERIE, EP-D06) · el cliente sabe no preguntar el esfuerzo de cada serie cuando el plan no lo
 * pide: lee `askSetEffort` de la sesión para registrar (API-SER-02). Sin la capacidad, la forma de siempre (su esquema
 * estricto rechazaría el campo) y la app lo sigue preguntando, como hasta ahora: nada se retiene. La declara la APK nueva.
 */
export const CAPACIDAD_ESFUERZO_DE_CADA_SERIE = 'training-set-effort-1';

/**
 * DL-208 · el cliente sabe leer el sexo para los cálculos y el teléfono celular en el perfil propio: a quien la declara,
 * API-ACC-06-PROPIA y API-ACC-06 le suman `sex` y `phone`. A quien no (la APK 0.32 valida el perfil con un objeto estricto
 * que no los conoce), la forma de siempre. Nada se retiene: cambiar el nombre desde cualquier cliente copia los dos en la
 * versión nueva. La declara la APK nueva, que los carga en Cuenta y con la tarjeta de Inicio.
 */
export const CAPACIDAD_DATOS_DEL_PERFIL = 'profile-details-1';

/**
 * DL-225 · el cliente sabe mostrar la nota del día para sus profesionales en el registro diario: a quien la declara,
 * API-DIA-01 y API-DIA-02 le suman `note` en cada día. A quien no (la APK anterior valida el registro diario con un objeto
 * estricto que no la conoce), la forma de siempre. Nada se pierde: un guardado sin `note` no la toca. La declara la APK
 * nueva; API-DIA-03, la del profesional, la devuelve siempre.
 */
export const CAPACIDAD_NOTA_DEL_DIA = 'daily-log-note-1';

/**
 * DL-227 (pedido del 2026-12-04) · el cliente sabe mostrar los gráficos adjuntos a una revisión de la forma nueva: hasta
 * ocho, también los de Analizar (`chart: 'ANALYSIS'` con `graph`). A quien no la declara (la APK anterior valida la
 * revisión con un esquema estricto de hasta tres gráficos de la tarjeta), API-NUT-19 y API-TRN-23 de la persona le mandan
 * solo los que entiende: sin los de Analizar y hasta tres (`graficosQueEntiendeElCliente`). La declara la APK nueva; el
 * website no lee las revisiones de la persona.
 */
export const CAPACIDAD_GRAFICOS_DE_ANALIZAR = 'review-charts-2';

/**
 * DL-235 (ratificada por Dirección el 2026-12-10) · el cliente sabe mostrar las fotos de chequeo: la sección de «Mi
 * evolución» y el permiso propio de compartirlas con un profesional (`CHECK_IN_PHOTOS`), que API-CMP-01 lista solo a quien
 * la declara (la APK anterior valida esa respuesta con una unión estricta que no lo conoce, y sin la capacidad recibe lo de
 * antes). Con la función apagada (`BE_FOTOS_DE_CHEQUEO`), declararla no cambia nada. La declara la APK nueva; el website
 * no: la persona comparte sus fotos solo desde la app.
 */
export const CAPACIDAD_FOTOS_DE_CHEQUEO = 'check-in-photos-1';

/**
 * DL-239 · el cliente sabe mostrar las fotos de tus comidas (la evidencia visual de DL-125, `VISUAL_EVIDENCE`) en la
 * pantalla de los permisos del vínculo: API-CMP-01 se las lista solo a quien la declara (la APK anterior valida esa
 * respuesta con una unión estricta que no las conoce, y sin la capacidad recibe lo de antes). El pedido puntual de
 * siempre (API-EVI-01 y 02) no cambia. La declara la APK nueva; el website, cuando tenga la misma pantalla.
 */
export const CAPACIDAD_EVIDENCIA_AL_COMPARTIR = 'sharing-visual-evidence-1';

/**
 * DL-229 (decisión de Dirección del 2026-12-07) · el cliente sabe renovar su sesión con un secreto rotativo (API-ACC-02-
 * RENOVACION). Solo a la APK que la declara, el inicio de sesión (API-ACC-02 y la familia GOO) le suma `session.renewal`
 * con el primer secreto, y la sesión queda renovable: pide entrar de nuevo recién después de 7 días sin usar la app. A
 * quien no la declara (la APK anterior valida la sesión con un objeto estricto que no conoce el campo), la forma de
 * siempre, con su sesión de 12 h. El website no la declara: su sesión sigue con la cookie de reanudación (DL-147).
 */
export const CAPACIDAD_RENOVACION_DE_SESION = 'session-renewal-1';

/**
 * DL-236 (WP-INFORME-REVISION) · el cliente sabe mostrar el informe de revisión: a quien la declara, API-NUT-19 y API-TRN-23
 * de la persona (y sus listas) le dicen dónde leerlo (`report`, con API-INF-07). A quien no (la APK anterior valida la
 * revisión con un esquema estricto), la revisión le llega con el informe como texto y el aviso para actualizar al final de la
 * interpretación (CA-08); si dibuja los de Analizar (`review-charts-2`), también los gráficos de los hallazgos como gráficos
 * adjuntos, sin las señales. La declara la APK nueva.
 */
export const CAPACIDAD_INFORME_DE_REVISION = 'review-report-1';

/**
 * DL-258 · el cliente sabe mostrar de qué receta nació una opción de una plantilla de comidas: a quien la declara, API-TPN-01 y
 * 03 a 05 le suman `recipes`. A quien no (valida la plantilla con un esquema estricto que no conoce el campo), le llegan los
 * mismos alimentos de la porción, sin el nombre de la receta. La declara el website, que se despliega con la API.
 */
export const CAPACIDAD_RECETAS_EN_PLANTILLAS = 'plan-template-recipes-1';

export const CAPACIDADES_CONOCIDAS = [
  CAPACIDAD_OBJETIVOS_POR_SERIE,
  CAPACIDAD_FORMULARIOS_FORMATO_3,
  CAPACIDAD_TEXTOS_VIGENTES,
  CAPACIDAD_TIPOS_DE_SERIE,
  CAPACIDAD_SERIES_POR_TIEMPO,
  CAPACIDAD_BLOQUES_DE_LA_SESION,
  CAPACIDAD_NOTACION_DEL_ESFUERZO,
  CAPACIDAD_SEMANA_DE_LA_FASE,
  CAPACIDAD_ESFUERZO_DE_LA_SESION,
  CAPACIDAD_ESFUERZO_DE_CADA_SERIE,
  CAPACIDAD_DATOS_DEL_PERFIL,
  CAPACIDAD_NOTA_DEL_DIA,
  CAPACIDAD_GRAFICOS_DE_ANALIZAR,
  CAPACIDAD_FOTOS_DE_CHEQUEO,
  CAPACIDAD_RENOVACION_DE_SESION,
  CAPACIDAD_INFORME_DE_REVISION,
  CAPACIDAD_EVIDENCIA_AL_COMPARTIR,
  CAPACIDAD_RECETAS_EN_PLANTILLAS,
] as const;
export type CapacidadDeCliente = (typeof CAPACIDADES_CONOCIDAS)[number];

/**
 * Un valor de cabecera más largo que esto no se lee: ninguna lista válida lo necesita. Pasó de 256 a 512 (DL-229 y DL-236):
 * con la renovación de la sesión y el informe de revisión, la lista completa de la APK ya no entraba en 256 caracteres, y
 * una cabecera que no se lee deja al cliente sin ninguna de sus capacidades.
 */
export const LARGO_MAXIMO_DE_LA_CABECERA = 512;

/**
 * Las capacidades que declara un pedido. Sin cabecera, vacía. Lo desconocido se ignora: un cliente futuro puede declarar
 * más de lo que esta API sabe, y eso no le da nada que no pidió.
 */
export function capacidadesDeclaradas(valor: string | readonly string[] | null | undefined): ReadonlySet<CapacidadDeCliente> {
  const texto = Array.isArray(valor) ? valor.join(',') : (valor as string | null | undefined);
  if (typeof texto !== 'string' || texto.length === 0 || texto.length > LARGO_MAXIMO_DE_LA_CABECERA) return new Set();
  const conocidas = new Set<string>(CAPACIDADES_CONOCIDAS);
  return new Set(
    texto
      .split(',')
      .map((c) => c.trim())
      .filter((c): c is CapacidadDeCliente => conocidas.has(c)),
  );
}

/** El valor de la cabecera para un cliente que declara estas capacidades. */
export const valorDeCapacidades = (capacidades: readonly CapacidadDeCliente[]): string => [...new Set(capacidades)].join(',');
