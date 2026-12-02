/**
 * DL-195 (WP-RECORRIDOS-GUIADOS; pedido de Dirección del 2026-11-23): los recorridos guiados del espacio profesional.
 * «Como en las buenas apps, un tutorial para las primeras veces que se usan las interfaces, mostrando sección por sección
 * cuál es el flujo»: todo se oscurece menos la zona que se explica, y un cartel corto dice qué es y cómo se usa.
 *
 * Acá vive lo que no depende de la pantalla, para probarlo sin navegador:
 * - **El contrato** de API-RGU-01 y 02 (familia propia RGU): qué recorridos vio u omitió cada usuario. Es una preferencia
 *   de la pantalla, sin datos de salud; la recuerda la API **por usuario** (GUI-D03), así no vuelve a aparecer en otra
 *   computadora.
 * - **Los pasos** de cada recorrido, con sus textos y las anclas (`data-recorrido`) que buscan en la pantalla.
 * - **La lógica de los pasos**: qué paso existe (un ancla que no está se saltea), moverse, cuándo aparece solo.
 * - **Dónde va el cartel**: al lado del hueco iluminado, sin taparlo y adentro de la ventana.
 */
import { z } from 'zod';
import { Instante } from './contratos';

// ─── El contrato (API-RGU-01 y 02) ──────────────────────────────────────────────────────────────────────────────────────

/**
 * Los recorridos que existen. Un identificador por interfaz, en la ruta: `PUT /me/guided-tours/{tourId}`.
 * - Los dos editores de plan (DL-195).
 * - La presentación del espacio profesional para la primera vez (Dirección, 1/12: «que muestre cada sección en particular,
 *   desde el inicio del profesional hasta el resumen de las 3 áreas»): el Espacio profesional, la ficha de la persona y el
 *   Resumen de cada área (en Antropometría, «Tomas», que es su primera sección).
 * La base guarda el identificador como texto (GUI-D05): sumar uno no pide una migración.
 */
export const RECORRIDOS_GUIADOS = ['training-plan-editor', 'nutrition-plan-editor', 'pro-workspace', 'advisee-record', 'nutrition-summary', 'training-summary', 'anthropometry-summary'] as const;
export type RecorridoGuiado = (typeof RECORRIDOS_GUIADOS)[number];
export const RecorridoGuiadoSchema = z.enum(RECORRIDOS_GUIADOS);

/** Cómo terminó: `SEEN`, llegó al último paso y tocó «Terminar»; `SKIPPED`, lo omitió. Los dos lo dan por visto (GUI-D04). */
export const ESTADOS_DEL_RECORRIDO = ['SEEN', 'SKIPPED'] as const;
export type EstadoDelRecorrido = (typeof ESTADOS_DEL_RECORRIDO)[number];
export const EstadoDelRecorridoSchema = z.enum(ESTADOS_DEL_RECORRIDO);

export const RecorridoVistoSchema = z.strictObject({
  tourId: RecorridoGuiadoSchema,
  state: EstadoDelRecorridoSchema,
  updatedAt: Instante,
});
export type RecorridoVisto = z.infer<typeof RecorridoVistoSchema>;

/** API-RGU-01: los recorridos que el usuario de la sesión vio u omitió. Uno que no está, no lo vio. */
export const RecorridosVistosResponseSchema = z.strictObject({ data: z.array(RecorridoVistoSchema) });
export type RecorridosVistosResponse = z.infer<typeof RecorridosVistosResponseSchema>;

/** API-RGU-02: marcar uno. Repetirlo con el mismo estado no cambia nada (idempotente por semántica). */
export const MarcarRecorridoRequestSchema = z.strictObject({ state: EstadoDelRecorridoSchema });
export type MarcarRecorridoRequest = z.infer<typeof MarcarRecorridoRequestSchema>;
export const RecorridoVistoResponseSchema = z.strictObject({ data: RecorridoVistoSchema });
export type RecorridoVistoResponse = z.infer<typeof RecorridoVistoResponseSchema>;

export const esRecorridoGuiado = (x: unknown): x is RecorridoGuiado => typeof x === 'string' && (RECORRIDOS_GUIADOS as readonly string[]).includes(x);

// ─── Los textos ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export const COPY_RECORRIDOS_GUIADOS = {
  verElRecorrido: 'Ver el recorrido',
  /** La palabra corta del botón cuando la barra no tiene lugar para la frase entera. */
  recorridoCorto: 'Recorrido',
  omitir: 'Omitir',
  anterior: 'Anterior',
  siguiente: 'Siguiente',
  terminar: 'Terminar',
  pasoDe: (n: number, de: number): string => `Paso ${n} de ${de}`,
  /** Para el lector de pantalla, al abrir: cómo se maneja con el teclado. */
  teclado: 'Con las flechas pasás de un paso a otro; con Escape lo omitís.',
  /** Dónde se vuelve a ver: lo dice el último paso de cada recorrido. El botón está arriba en cada pantalla que tiene uno. */
  dondeVolver: '«Ver el recorrido», arriba en esta pantalla, lo vuelve a mostrar.',
} as const;

// ─── Los pasos ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface PasoDelRecorrido {
  readonly id: string;
  /**
   * Los valores de `data-recorrido` que puede iluminar, en orden de preferencia: el primero que esté en la pantalla. Si
   * no está ninguno, el paso se saltea (GUI-05).
   */
  readonly anclas: readonly string[];
  readonly titulo: string;
  readonly texto: string;
}

export interface DefinicionDelRecorrido {
  readonly id: RecorridoGuiado;
  /** El nombre del recorrido, para el lector de pantalla. */
  readonly nombre: string;
  readonly pasos: readonly PasoDelRecorrido[];
}

/**
 * El editor del plan de Entrenamiento. Nombra las cosas como la pantalla: «Sesiones», «Agregar sesión», «Seguido», «En
 * vueltas», «Cómo se escribe el esfuerzo», «Agregar ejercicios», «Revisar y activar…».
 */
export const RECORRIDO_DEL_EDITOR_DE_ENTRENAMIENTO: DefinicionDelRecorrido = {
  id: 'training-plan-editor',
  nombre: 'Recorrido del editor del plan de Entrenamiento',
  pasos: [
    {
      id: 'sesiones',
      anclas: ['sesiones'],
      titulo: 'Sesiones y días',
      texto: 'Las sesiones de la fase, como tarjetas: tocá una para editarla. «Nueva sesión» suma otra; qué día va cada una se elige en «Días de la semana», arriba, en la misma fase.',
    },
    {
      id: 'bloques',
      anclas: ['bloque', 'agregar-bloque'],
      titulo: 'Bloques: «Seguido» y «En vueltas»',
      texto: 'Un bloque agrupa ejercicios con un título. «Seguido»: de a uno, como siempre. «En vueltas»: se alternan dos o más, con un descanso al terminar cada vuelta.',
    },
    {
      id: 'ejercicio',
      anclas: ['ejercicio'],
      titulo: 'El ejercicio y sus series',
      texto: 'Abrí el ejercicio para escribir cada serie: repeticiones, carga, descanso y el esfuerzo. La fila «Común» vale para las series que no tengan un valor propio.',
    },
    {
      id: 'esfuerzo',
      anclas: ['esfuerzo'],
      titulo: 'La intensidad del plan',
      texto: 'En «Configurar plan», una vez: RIR, RPE, un porcentaje del 1RM o solo carga y repeticiones. Cada ejercicio la hereda; uno puede tener otra en «Más opciones». RIR y RPE son la misma medida.',
    },
    {
      id: 'catalogo',
      anclas: ['agregar-ejercicio'],
      titulo: 'Agregar ejercicios',
      texto: 'Abre todo el catálogo: los ejercicios de BE y los tuyos. Buscá por ejercicio, músculo o equipo, o filtrá. Elegí varios y «Agregar a la sesión». Si no está, lo creás a mano.',
    },
    {
      id: 'revisar',
      anclas: ['revisar-y-activar'],
      titulo: 'Revisar y activar…',
      texto: 'Guardar no activa: la persona no ve esta versión. Acá ves lo que falta corregir y, cuando está lista, la activás.',
    },
  ],
};

/**
 * El editor del plan de Nutrición. Nombra las cosas como la pantalla: «Día tipo», las comidas y sus opciones, «Reparto
 * por comida», «Rangos y totales», «Opción de receta», el Recetario de BE y «Revisar y activar…».
 */
export const RECORRIDO_DEL_EDITOR_DE_NUTRICION: DefinicionDelRecorrido = {
  id: 'nutrition-plan-editor',
  nombre: 'Recorrido del editor del plan de Nutrición',
  pasos: [
    {
      id: 'dias-tipo',
      anclas: ['dias-tipo'],
      titulo: 'Días tipo y comidas',
      texto: 'Arriba elegís el día tipo que mirás; con «Agregar» sumás otro. Debajo van sus comidas, en el orden del día.',
    },
    {
      id: 'opciones',
      anclas: ['comida'],
      titulo: 'Opciones y alimentos',
      texto: 'Abrí una comida para ver sus opciones. Cada opción es una alternativa, con sus alimentos y cantidades: la persona elige una cuando registra.',
    },
    {
      id: 'reparto',
      anclas: ['reparto'],
      titulo: 'Reparto por comida',
      texto: 'Propone el rango de cada comida desde el objetivo del día. Después, las franjas de cada comida muestran sus opciones frente a ese rango, con una raya para el promedio.',
    },
    {
      id: 'rangos-y-totales',
      anclas: ['rangos-y-totales', 'panel-de-nutricion'],
      titulo: 'Rangos y totales',
      texto: 'El día y cada comida, con lo que aportan sus opciones frente al rango indicado. Se actualiza con cada cambio que escribís.',
    },
    {
      id: 'recetas',
      anclas: ['opcion-de-receta', 'comida'],
      titulo: 'Recetas y Recetario de BE',
      texto: '«Opción de receta» abre el cajón: tus recetas o el Recetario de BE. La que elegís queda como una opción de la comida.',
    },
    {
      id: 'revisar',
      anclas: ['revisar-y-activar'],
      titulo: 'Revisar y activar…',
      texto: 'Guardar no activa: la persona no ve esta versión. Acá ves lo que falta corregir y, cuando está lista, la activás.',
    },
  ],
};

// ─── La presentación de la primera vez (Dirección, 1/12) ────────────────────────────────────────────────────────────────
// Cinco recorridos, del inicio del profesional al Resumen de cada área: qué es cada sección y para qué está ahí. Los lee
// también un tutor de tesis: nombran las cosas como la pantalla, no califican a la persona y no prometen lo que no hay.
// BE ubica lo indicado frente a lo registrado, sin restarlos.

/** El Espacio profesional (`/pro`): «Te toca a vos», «Esperan respuesta», las personas, invitar, Novedades y las herramientas. */
export const RECORRIDO_DEL_ESPACIO_PROFESIONAL: DefinicionDelRecorrido = {
  id: 'pro-workspace',
  nombre: 'Recorrido del Espacio profesional',
  pasos: [
    {
      id: 'te-toca',
      anclas: ['te-toca-a-vos'],
      titulo: 'Te toca a vos',
      texto: 'Lo que espera una acción tuya, persona por persona: revisiones acordadas, planes por empezar o por activar y tomas en preparación. Cada fila lleva directo a eso.',
    },
    {
      id: 'esperan',
      anclas: ['esperan-respuesta'],
      titulo: 'Esperan respuesta',
      texto: 'Lo que está del lado de la persona: formularios que todavía no respondió, solicitudes de vínculo e invitaciones sin usar.',
    },
    {
      id: 'personas',
      anclas: ['personas'],
      titulo: 'Las personas que acompañás',
      texto: 'Las personas con las que tenés un vínculo. Abrí una para ver su ficha, con lo de cada área en un mismo lugar.',
    },
    {
      id: 'invitar',
      anclas: ['invitar'],
      titulo: 'Invitar o pedir el vínculo',
      texto: '«Invitar a alguien nuevo» crea un enlace, un QR o un código para quien todavía no usa BE. «Pedir el vínculo…» es para quien ya lo usa, con su identificador.',
    },
    {
      id: 'novedades',
      anclas: ['novedades'],
      titulo: 'Novedades',
      texto: 'Los avisos de lo que cambió, como una persona que aceptó tu solicitud o cambió un vínculo. El número dice cuántas tenés sin leer.',
    },
    {
      id: 'herramientas',
      anclas: ['navegacion-profesional'],
      titulo: 'Tus herramientas',
      texto: '«Plantillas y habituales», «Mis recetas» y «Mis ejercicios»: lo que armás una vez y después usás en el plan de cualquier persona.',
    },
  ],
};

/** La ficha de la persona (`/pro/advisees?id=…`): quién es, el acceso, las vistas, las tarjetas de cada área y los indicadores. */
export const RECORRIDO_DE_LA_FICHA: DefinicionDelRecorrido = {
  id: 'advisee-record',
  nombre: 'Recorrido de la ficha de la persona',
  pasos: [
    {
      id: 'persona',
      anclas: ['ficha-persona'],
      titulo: 'La persona y lo que toca',
      texto: 'Quién es y, si hay algo para hacer ahora, una sola acción: aplicar o preparar una revisión, seguir el borrador o empezar el plan. Al lado, «Pedir información» y «Más».',
    },
    {
      id: 'acceso',
      anclas: ['acceso-actual'],
      titulo: 'Acceso actual',
      texto: 'Área por área, el estado del vínculo y si podés ver sus datos. Lo decide la persona, y puede cambiarlo cuando quiera.',
    },
    {
      id: 'vistas',
      anclas: ['vistas-de-la-ficha'],
      titulo: 'Las vistas y el período',
      texto: '«Resumen», lo pendiente; «Patrones», los gráficos en el mismo tiempo; «Línea de tiempo», qué pasó y cuándo; «Analizar», hasta tres métricas juntas. El período vale para todas.',
    },
    {
      id: 'areas',
      anclas: ['areas-de-la-ficha'],
      titulo: 'Una tarjeta por área',
      texto: 'Con qué se trabaja, lo pendiente y lo nuevo desde la última revisión. La línea del reloj marca la próxima revisión acordada; abajo, la acción que corresponde.',
    },
    {
      id: 'indicadores',
      anclas: ['indicadores-del-resumen'],
      titulo: 'Indicadores',
      texto: 'Hasta cuatro números del período, cada uno con su regla y su minigráfico. Describen lo registrado, sin calificar; «Elegir indicadores» los cambia.',
    },
  ],
};

/**
 * El Resumen de Nutrición: pendientes, estado, registros de la semana, «Qué cambió esta semana», objetivo, última toma y
 * «Los últimos 7 días». Siete pasos: el tope.
 */
export const RECORRIDO_DEL_RESUMEN_DE_NUTRICION: DefinicionDelRecorrido = {
  id: 'nutrition-summary',
  nombre: 'Recorrido del Resumen de Nutrición',
  pasos: [
    {
      id: 'pendientes',
      anclas: ['pendientes-del-area'],
      titulo: 'Pendientes',
      texto: 'Lo que toca en Nutrición: una revisión sin aplicar, la próxima revisión acordada o un borrador sin activar, cada uno con su acción.',
    },
    {
      id: 'estado',
      anclas: ['estado-del-seguimiento'],
      titulo: 'Estado del seguimiento',
      texto: 'Si el seguimiento está abierto, el plan activo, la última evaluación, la última revisión y si hay una pendiente. Cada renglón lleva a su sección.',
    },
    {
      id: 'registros',
      anclas: ['registros-de-la-semana'],
      titulo: 'Registros, últimos 7 días',
      texto: 'Lo que la persona registró en la última semana, con las comidas del plan como referencia. «Ver en la ficha» abre la ficha con esos mismos días.',
    },
    {
      id: 'que-cambio',
      anclas: ['que-cambio-esta-semana'],
      titulo: 'Qué cambió esta semana',
      texto: 'Los últimos 7 días frente a los 7 anteriores: la energía y los macros registrados (la misma media del Objetivo), lo indicado en el plan si lo hay, cada comida del plan y «Lo que contó».',
    },
    {
      id: 'objetivo',
      anclas: ['objetivo-del-area'],
      titulo: 'Objetivo',
      texto: 'El requerimiento energético y los macros que declaraste, con su fundamento y desde cuándo rige. Al lado, lo registrado en los últimos 7 días, sin restarlo.',
    },
    {
      id: 'ultima-toma',
      anclas: ['ultima-toma'],
      titulo: 'Última toma',
      texto: 'La toma de Antropometría más reciente, según lo que la persona comparte con vos: sobre la figura frente a la anterior, o solo el peso y las masas.',
    },
    {
      id: 'semana',
      anclas: ['los-ultimos-7-dias'],
      titulo: 'Los últimos 7 días',
      texto: 'Día por día, lo indicado por el plan y lo registrado, lado a lado y sin restarse; debajo, cada comida de cada día.',
    },
  ],
};

/**
 * El Resumen de Entrenamiento: pendientes, estado, lo que contó la persona, el tablero por ejercicio, «Las últimas 4
 * semanas» (previstas y registradas), las series efectivas por músculo, y el objetivo vigente con las evaluaciones.
 * Dirección (1/12): un paso por cada sección de quien entrena, en el orden de la pantalla.
 */
export const RECORRIDO_DEL_RESUMEN_DE_ENTRENAMIENTO: DefinicionDelRecorrido = {
  id: 'training-summary',
  nombre: 'Recorrido del Resumen de Entrenamiento',
  pasos: [
    {
      id: 'pendientes',
      anclas: ['pendientes-del-area'],
      titulo: 'Pendientes',
      texto: 'Lo que toca en Entrenamiento: una revisión sin aplicar, la próxima revisión acordada o un borrador sin activar, cada uno con su acción.',
    },
    {
      id: 'estado',
      anclas: ['estado-del-seguimiento'],
      titulo: 'Estado del seguimiento',
      texto: 'Si el seguimiento está abierto, el plan activo, la última sesión registrada y la última revisión, cada uno con el camino a su sección.',
    },
    {
      id: 'lo-que-conto',
      anclas: ['lo-que-conto'],
      titulo: 'Lo que contó',
      texto: 'Las últimas notas que dejó la persona al terminar una sesión, tal cual las escribió; debajo, los minutos, el esfuerzo de cada sesión y, a pedido, sus descansos.',
    },
    {
      id: 'por-ejercicio',
      anclas: ['que-cambio-por-ejercicio'],
      titulo: 'Qué cambió esta semana, por ejercicio',
      texto: 'Cada ejercicio con lo indicado, los últimos 7 días frente a los 7 anteriores, el 1RM estimado con Epley y la tendencia de 4 semanas. «Historial» abre el ejercicio en el tiempo.',
    },
    {
      id: 'semanas',
      anclas: ['las-ultimas-semanas'],
      titulo: 'Las últimas 4 semanas',
      texto: 'Las sesiones previstas por la agenda del plan y las registradas, semana por semana y lado a lado, sin restarse. «Ver registros» abre el detalle.',
    },
    {
      id: 'por-musculo',
      anclas: ['series-por-musculo'],
      titulo: 'Series efectivas por músculo',
      texto: 'Al abrirla, las series registradas de cada músculo en los últimos 7 días y los 7 anteriores, en la figura y en una tabla: 1 si es principal, ½ si es secundario.',
    },
    // Un recorrido va de 4 a 7 pasos (TEST-GUI): con las tres secciones nuevas, el objetivo y las evaluaciones van en uno
    // (están una debajo de la otra) y el contexto de la persona queda para su botón, como en el Resumen de Nutrición.
    {
      id: 'objetivo',
      anclas: ['objetivo-del-area', 'evaluaciones-del-area'],
      titulo: 'Objetivo vigente y evaluaciones',
      texto: 'Lo que se busca con el entrenamiento, con su fundamento, y cada evaluación con de dónde sale cada dato. Una versión nueva del objetivo se funda en una evaluación.',
    },
  ],
};

/** «Tomas», la primera sección de Antropometría: la lista, preparar una toma, la toma abierta, la figura y las otras secciones. */
export const RECORRIDO_DE_LAS_TOMAS: DefinicionDelRecorrido = {
  id: 'anthropometry-summary',
  nombre: 'Recorrido de las Tomas de Antropometría',
  pasos: [
    {
      id: 'tomas',
      anclas: ['lista-de-tomas', 'encabezado-de-tomas'],
      titulo: 'Tomas',
      texto: 'Cada toma registrada, de la más nueva a la más vieja, agrupada por protocolo. Elegí una para abrirla; al entrar se abre la última.',
    },
    {
      id: 'preparar',
      anclas: ['preparar-una-toma'],
      titulo: 'Preparar una toma',
      texto: 'Abre la carga de una toma nueva sobre la figura. Mientras está en preparación no forma parte de la historia; si quedó una a medias, se sigue desde acá.',
    },
    {
      id: 'toma',
      anclas: ['toma-abierta'],
      titulo: 'La toma abierta',
      texto: 'Quién la registró, sus resultados calculados y sus mediciones por familia. Elegí una medición para ver su historia, corregirla o anularla.',
    },
    {
      id: 'silueta',
      anclas: ['silueta-de-la-toma'],
      titulo: 'En el cuerpo',
      texto: 'Las medidas de esta toma sobre la figura, frente a la toma anterior. Cada medida abre su evolución.',
    },
    {
      id: 'secciones',
      anclas: ['secciones-del-area'],
      titulo: 'Evolución, composición y lámina',
      texto: '«Evolución» sigue cada medición en el tiempo; «Composición corporal», el peso y de qué está hecho; «Lámina», una imagen con las medidas para compartir.',
    },
    {
      id: 'contexto',
      anclas: ['contexto-de-la-persona'],
      titulo: 'Contexto de la persona',
      texto: 'Lo importante, sus formularios, su cuerpo, sus otras áreas y tus notas, sin salir de esta pantalla. Se abre con este botón o con Alt + C.',
    },
  ],
};

export const DEFINICIONES_DE_RECORRIDOS: Readonly<Record<RecorridoGuiado, DefinicionDelRecorrido>> = {
  'training-plan-editor': RECORRIDO_DEL_EDITOR_DE_ENTRENAMIENTO,
  'nutrition-plan-editor': RECORRIDO_DEL_EDITOR_DE_NUTRICION,
  'pro-workspace': RECORRIDO_DEL_ESPACIO_PROFESIONAL,
  'advisee-record': RECORRIDO_DE_LA_FICHA,
  'nutrition-summary': RECORRIDO_DEL_RESUMEN_DE_NUTRICION,
  'training-summary': RECORRIDO_DEL_RESUMEN_DE_ENTRENAMIENTO,
  'anthropometry-summary': RECORRIDO_DE_LAS_TOMAS,
};

// ─── La lógica de los pasos ─────────────────────────────────────────────────────────────────────────────────────────────

/** Un paso que se puede mostrar, con el ancla que encontró. */
export interface PasoPresente extends PasoDelRecorrido {
  readonly ancla: string;
}

/** El ancla que ilumina un paso: la primera que está. `null` si no hay ninguna (el paso se saltea). */
export function anclaDelPaso(paso: PasoDelRecorrido, esta: (ancla: string) => boolean): string | null {
  return paso.anclas.find(esta) ?? null;
}

/** Los pasos que se pueden mostrar ahora, en su orden, cada uno con su ancla. «Paso n de m» cuenta solo estos. */
export function pasosPresentes(pasos: readonly PasoDelRecorrido[], esta: (ancla: string) => boolean): PasoPresente[] {
  const presentes: PasoPresente[] = [];
  for (const p of pasos) {
    const ancla = anclaDelPaso(p, esta);
    if (ancla !== null) presentes.push({ ...p, ancla });
  }
  return presentes;
}

export type Movimiento = 'siguiente' | 'anterior';
/** Adónde lleva moverse: otro paso, o terminar (después del último). «Anterior» en el primero se queda en el primero. */
export type Destino = { readonly tipo: 'paso'; readonly indice: number } | { readonly tipo: 'fin' };

export function moverse(actual: number, total: number, movimiento: Movimiento): Destino {
  if (total <= 0) return { tipo: 'fin' };
  const desde = Math.min(Math.max(actual, 0), total - 1);
  if (movimiento === 'anterior') return { tipo: 'paso', indice: Math.max(desde - 1, 0) };
  return desde + 1 >= total ? { tipo: 'fin' } : { tipo: 'paso', indice: desde + 1 };
}

/**
 * Lo que se sabe de los recorridos vistos: todavía nada (no se dibuja nada hasta saber, así no aparece y se va), o la
 * lista. `deLaApi`: si la API respondió; si no, la lista es la del respaldo del navegador.
 */
export type SaberDeLosVistos = { readonly estado: 'leyendo' } | { readonly estado: 'listo'; readonly vistos: readonly RecorridoGuiado[]; readonly deLaApi: boolean };

/** Si el recorrido aparece solo al abrir la interfaz: solo cuando ya se sabe y no está entre los vistos u omitidos. */
export function apareceSolo(saber: SaberDeLosVistos, recorrido: RecorridoGuiado): boolean {
  return saber.estado === 'listo' && !saber.vistos.includes(recorrido);
}

/** Lo visto según la API más lo que guardó el navegador (lo que se marcó mientras la API no respondía). Sin repetidos. */
export function unirVistos(deLaApi: readonly RecorridoGuiado[], delNavegador: readonly RecorridoGuiado[]): RecorridoGuiado[] {
  return RECORRIDOS_GUIADOS.filter((r) => deLaApi.includes(r) || delNavegador.includes(r));
}

/** Lo que el navegador marcó y la API todavía no sabe: se le manda cuando vuelve a responder. */
export function pendientesDeMandar(deLaApi: readonly RecorridoGuiado[], delNavegador: readonly RecorridoGuiado[]): RecorridoGuiado[] {
  return delNavegador.filter((r) => !deLaApi.includes(r));
}

/** La clave del respaldo del navegador: por usuario, para que dos cuentas en la misma computadora no se pisen. */
export const claveDelRespaldo = (identidadId: string): string => `be:recorridos-vistos:${identidadId}`;

/** Lee el respaldo del navegador: una lista JSON de identificadores; lo que no se entiende se ignora. */
export function leerRespaldo(texto: string | null): RecorridoGuiado[] {
  if (!texto) return [];
  try {
    const v: unknown = JSON.parse(texto);
    return Array.isArray(v) ? RECORRIDOS_GUIADOS.filter((r) => v.includes(r)) : [];
  } catch {
    return [];
  }
}

// ─── Dónde va el cartel ─────────────────────────────────────────────────────────────────────────────────────────────────

export interface RectEnPantalla {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
}
export interface MedidaEnPantalla {
  readonly ancho: number;
  readonly alto: number;
}
export type LadoDelCartel = 'abajo' | 'arriba' | 'derecha' | 'izquierda' | 'encima';
export interface UbicacionDelCartel {
  readonly top: number;
  readonly left: number;
  readonly lado: LadoDelCartel;
}

/** El hueco iluminado: el elemento con un margen alrededor, recortado a la ventana. */
export function huecoDe(elemento: RectEnPantalla, ventana: MedidaEnPantalla, relleno = 8): RectEnPantalla {
  const top = Math.max(elemento.top - relleno, 0);
  const left = Math.max(elemento.left - relleno, 0);
  const bottom = Math.min(elemento.top + elemento.height + relleno, ventana.alto);
  const right = Math.min(elemento.left + elemento.width + relleno, ventana.ancho);
  return { top, left, width: Math.max(right - left, 0), height: Math.max(bottom - top, 0) };
}

const acotar = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), Math.max(min, max));

/**
 * Dónde va el cartel: abajo del hueco si entra; si no, arriba; si no, a la derecha o a la izquierda. Siempre adentro de
 * la ventana, con `margen` del borde y del hueco. Si no entra en ningún costado (un hueco más alto y más ancho que lo
 * que deja la ventana), va abajo a la derecha de la ventana, `encima`: es el único caso en que tapa una parte del hueco.
 */
export function ubicarCartel(hueco: RectEnPantalla, cartel: MedidaEnPantalla, ventana: MedidaEnPantalla, margen = 12): UbicacionDelCartel {
  const maxLeft = ventana.ancho - cartel.ancho - margen;
  const maxTop = ventana.alto - cartel.alto - margen;
  const centroX = acotar(hueco.left + hueco.width / 2 - cartel.ancho / 2, margen, maxLeft);
  const centroY = acotar(hueco.top + hueco.height / 2 - cartel.alto / 2, margen, maxTop);
  const abajo = hueco.top + hueco.height + margen;
  if (abajo + cartel.alto + margen <= ventana.alto) return { top: abajo, left: centroX, lado: 'abajo' };
  const arriba = hueco.top - margen - cartel.alto;
  if (arriba >= margen) return { top: arriba, left: centroX, lado: 'arriba' };
  const derecha = hueco.left + hueco.width + margen;
  if (derecha + cartel.ancho + margen <= ventana.ancho) return { top: centroY, left: derecha, lado: 'derecha' };
  const izquierda = hueco.left - margen - cartel.ancho;
  if (izquierda >= margen) return { top: centroY, left: izquierda, lado: 'izquierda' };
  return { top: acotar(maxTop, margen, maxTop), left: acotar(maxLeft, margen, maxLeft), lado: 'encima' };
}

/** Adónde se desplaza la página para un paso: el elemento al centro, arriba de todo, o con su borde de arriba en `top`. */
export type DesplazamientoDelPaso = { readonly tipo: 'centro' } | { readonly tipo: 'arriba' } | { readonly tipo: 'en'; readonly top: number };

/**
 * Adónde llevar el elemento de un paso para que el cartel no lo tape (Resumen de Nutrición a 1280 × 800: el cartel de
 * «Qué cambió esta semana» iba `encima`, abajo a la derecha, sobre la columna «Los 7 anteriores»).
 * - Si al centro le queda lugar al cartel arriba o abajo, al centro (como siempre).
 * - Si no (una sección más alta que lo que deja la ventana), el borde de arriba del elemento queda justo debajo del lugar
 *   del cartel: el cartel va `arriba`, sobre lo anterior, y del elemento se ve el principio (su título y su primera
 *   tabla), sin nada encima. Lo que sigue se ve al desplazarse, con el hueco siguiéndolo.
 * - Si el cartel ocupa más de la mitad de la ventana, el elemento va arriba de todo y el cartel, `encima`: es el único
 *   caso en que tapa algo.
 */
export function desplazamientoDelPaso(altoDelElemento: number, cartel: MedidaEnPantalla, ventana: MedidaEnPantalla, margen = 12, relleno = 8): DesplazamientoDelPaso {
  const lugarDelCartel = cartel.alto + 2 * margen;
  if (altoDelElemento + 2 * relleno + 2 * lugarDelCartel <= ventana.alto) return { tipo: 'centro' };
  // Unos píxeles de aire: el desplazamiento cae en medios píxeles y el cartel puede crecer un renglón al cambiar de texto.
  if (lugarDelCartel + AIRE_DEL_CARTEL <= ventana.alto / 2) return { tipo: 'en', top: lugarDelCartel + relleno + AIRE_DEL_CARTEL };
  return { tipo: 'arriba' };
}

/** Lo que se deja de más sobre el elemento alto, para que el cartel entre arriba aunque el desplazamiento no sea exacto. */
const AIRE_DEL_CARTEL = 8;

/** Si el elemento se ve entero en la ventana. Si no, se desplaza hasta él antes de iluminarlo. */
export function seVeEntero(elemento: RectEnPantalla, ventana: MedidaEnPantalla): boolean {
  return elemento.top >= 0 && elemento.left >= 0 && elemento.top + elemento.height <= ventana.alto && elemento.left + elemento.width <= ventana.ancho;
}
