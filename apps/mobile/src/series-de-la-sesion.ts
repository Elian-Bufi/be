/**
 * La tabla de series de la sesión enfocada (WP-ENTRENAMIENTO-SERIES §7.3; DL-122): lo planificado de cada serie y lo que
 * escribe la persona, siempre separados.
 *
 * - **Placeholders** (`placeholdersDeLaSerie`): el objetivo de ESA serie, en gris, o «Sin indicar». Son presentación:
 *   nunca entran a lo que se guarda. `leerFila` solo lee lo escrito.
 * - **Lo escrito** se lee con `leerNumero` (coma o punto). El cero es un valor: 0 kg y RIR 0 se guardan como 0. Vacío
 *   es `null`: no informado. El RIR admite decimales, de 0 a 20; las repeticiones, enteros.
 * - **Leer lo escrito** (`leerFila`) pide carga o repeticiones escritas (`puedeRegistrar`): el dominio exige una de
 *   las dos para confirmar (`SET_WITHOUT_DATA`), y no se ofrece «Realizada sin detalle». Nunca se fabrica una serie.
 * - **La casilla de la fila** (PA-02, 2026-11-02; DL-161) registra con `serieAlTildar`: lo escrito y, en lo vacío, lo
 *   planificado que se veía en gris, con `recordedAs` (`TYPED` o `AS_PLANNED`) y el tiempo en `durationSeconds`. Un rango
 *   de repeticiones no se convierte en un número. Destildar deja la fila para sacarla del borrador (`FilaQuitada`).
 * - **De dónde salió cada valor** (ED-70; DL-171): una serie escrita lleva `fieldOrigins`, `PERSON` en lo que escribió
 *   la persona y `PLAN` en lo que completó lo planificado. Una tildada sin escribir (`AS_PLANNED`) no lo lleva: todo es
 *   del plan. Al destildar, lo que vino del plan vuelve a quedar en gris, no escrito (`escritaDeLaSerie`), y lo que no
 *   decía de dónde salió (una serie de antes de la procedencia) vuelve escrito y, si no cambia, se vuelve a tildar sin
 *   clave (`sinProcedencia`).
 * - **Lo escrito** de cada fila se guarda en el teléfono con su unidad (PA-01): `EscritasDeLaSesion`.
 * - **API-TRN-17 reemplaza `exercises` entero** (`ejerciciosParaGuardar`): se parte de lo que el servidor ya tiene y se
 *   suman las series pendientes del teléfono. Una serie que el servidor ya tiene con ese número no se pisa: queda en
 *   conflicto.
 *
 * Es lógica pura, sin React.
 */
import {
  CAMPOS_CON_ORIGEN,
  COPY_ENTRENAMIENTO,
  COPY_ENTRENAMIENTO_POR_SERIE,
  duracionParaMostrar,
  ETIQUETA_DE_BASE_DE_CARGA,
  ETIQUETA_DE_BASE_DE_REPETICIONES,
  hayDatosRealizados,
  leerNumero,
  motivoDeNumeroIlegible,
  numero,
  objetivosEfectivos,
  textoDelPlanDeLaSerie,
  textoDeSegundos,
  type BorradorDeEjecucion,
  type CampoConOrigen,
  type EjercicioRegistradoEntrada,
  type ObjetivoDeSerie,
  type OrigenDelValor,
  type PrescripcionConObjetivos,
  type SerieEjecutadaApi,
  type SesionConObjetivos,
  type SesionDeOcurrencia,
  cuentaDeSeries,
  esCardio,
  numerosEfectivos,
  seMuestraElEsfuerzoDeLaSerie,
  serieConDatos,
  tipoDeSerie,
  type TipoDeSerie,
  esPorTiempo,
  soloRepeticiones,
  tiempoDeLaSerie,
} from '@be/domain';
import { esfuerzoParaEditar, esfuerzoParaMostrar, leerEsfuerzo, type NotacionDelEsfuerzo } from './esfuerzo-en-la-app';
import { TEXTOS_DE_LA_SESION } from './textos-de-la-sesion';
import { TEXTOS_DEL_CALENTAMIENTO } from './textos-del-calentamiento';

export type Unidad = 'kg' | 'lb';

/** Lo que la persona escribió en una fila, tal cual. */
export interface FilaEscrita {
  readonly carga: string;
  readonly repeticiones: string;
  readonly rir: string;
  /**
   * El tiempo de la serie (DL-161), escrito o medido con el reloj de la fila: «1:30» o «45». Opcional: ausente es vacío.
   * No es un valor del plan, así que no cuenta para decir si la serie se escribió o se tildó con lo planificado.
   */
  readonly tiempo?: string;
  /**
   * ED-70: los valores que volvieron a la fila al destildar una serie que no decía de dónde salieron (una serie de antes
   * de la procedencia, o un valor sin clave). Opcional. Mientras sigan iguales, volver a tildar los deja sin clave («sin
   * saber»): no pasan por escritos por la persona. Lo que ella cambia, sí es suyo (`PERSON`). La carga se compara por su
   * número: la unidad es del ejercicio.
   */
  readonly sinProcedencia?: SinProcedencia;
  /**
   * DL-192 (DL-194): el RIR guardado de la serie que volvió a la fila, en un plan en RPE. Opcional. Si lo que dice la fila
   * sigue siendo lo que ese RIR muestra en RPE, vuelve ese mismo RIR: un RIR de 5 se lee «6 o menos» y no pasa a ser el 4
   * de «6 o menos» solo por verse así (RPE-D03). En RIR no hace falta: el número vuelve idéntico.
   */
  readonly rirAnterior?: number;
}

/** Los valores de una fila que no se sabe quién escribió (ED-70), como se registraron: la carga con su unidad. */
export interface SinProcedencia {
  readonly carga?: { readonly value: number; readonly unit: Unidad };
  readonly repeticiones?: number;
  readonly rir?: number;
}

export const FILA_VACIA: FilaEscrita = { carga: '', repeticiones: '', rir: '' };

/**
 * Lo escrito en una fila, como se guarda en el teléfono (PA-01): con la unidad de la carga, para que una carga escrita en
 * lb no se registre como kg después de reabrir la app.
 */
export interface FilaEscritaGuardada extends FilaEscrita {
  readonly unidad: Unidad;
}

/** Lo escrito de toda la sesión, por fila: la clave es `claveDeFila`. */
export type EscritasDeLaSesion = Readonly<Record<string, FilaEscritaGuardada>>;

/** La clave de una fila: «prescripción:serie». */
export const claveDeFila = (prescriptionId: string, setIndex: number): string => `${prescriptionId}:${setIndex}`;

/** Lo escrito en las filas de un ejercicio, por número de serie. */
export function escritasDelEjercicio(escritas: EscritasDeLaSesion, prescriptionId: string): ReadonlyMap<number, FilaEscritaGuardada> {
  const propias = new Map<number, FilaEscritaGuardada>();
  const prefijo = `${prescriptionId}:`;
  for (const [clave, fila] of Object.entries(escritas)) {
    if (!clave.startsWith(prefijo)) continue;
    const setIndex = Number(clave.slice(prefijo.length));
    if (Number.isInteger(setIndex) && setIndex > 0) propias.set(setIndex, fila);
  }
  return propias;
}

/**
 * DL-192 (DL-194): lo escrito sin registrar cuando cambia la notación de la sesión. La sesión general de «Hoy» es RIR
 * hasta que llega API-SER-02; si el plan es en RPE, un «8» escrito antes como RIR no puede pasar a leerse como RPE 8 (RIR
 * 2). Cada esfuerzo se lee en la notación con que se escribió y vuelve escrito en la nueva, con su RIR guardado
 * (`rirAnterior`): viaja el mismo número. Lo que no se entiende queda como estaba: la fila lo marca al tildar. Sin cambios,
 * devuelve lo mismo.
 */
export function escritasEnOtraNotacion(escritas: EscritasDeLaSesion, de: NotacionDelEsfuerzo, a: NotacionDelEsfuerzo): EscritasDeLaSesion {
  if (de === a) return escritas;
  let cambio = false;
  const nuevas: Record<string, FilaEscritaGuardada> = {};
  for (const [clave, f] of Object.entries(escritas)) {
    const leido = f.rir.trim() === '' ? null : leerEsfuerzo(f.rir, de, f.rirAnterior ?? f.sinProcedencia?.rir);
    if (!leido || leido.error || leido.rir === null) {
      nuevas[clave] = f;
      continue;
    }
    cambio = true;
    const { rirAnterior: _anterior, ...resto } = f;
    nuevas[clave] = { ...resto, rir: esfuerzoParaEditar(leido.rir, a), ...(a === 'RPE' ? { rirAnterior: leido.rir } : {}) };
  }
  return cambio ? nuevas : escritas;
}

/** Lo escrito de un ejercicio con la unidad nueva: al cambiar de kg a lb, lo escrito pasa a leerse en lb. */
export function escritasConUnidad(escritas: EscritasDeLaSesion, prescriptionId: string, unidad: Unidad): EscritasDeLaSesion {
  const prefijo = `${prescriptionId}:`;
  return Object.fromEntries(Object.entries(escritas).map(([clave, f]) => [clave, clave.startsWith(prefijo) ? { ...f, unidad } : f]));
}

/**
 * Una serie que la persona destildó y que el servidor puede tener (PA-02): la próxima API-TRN-17 la saca del borrador.
 * Mientras no se confirma la sesión, destildar deshace.
 */
export interface FilaQuitada {
  readonly prescriptionId: string;
  readonly setIndex: number;
}

export const esQuitada = (quitadas: readonly FilaQuitada[], prescriptionId: string, setIndex: number): boolean => quitadas.some((q) => q.prescriptionId === prescriptionId && q.setIndex === setIndex);

/** Una serie registrada en el teléfono que todavía no está en el borrador de la API, o que quedó en conflicto. */
export interface SerieLocal {
  readonly prescriptionId: string;
  readonly performedExerciseVersionId: string;
  readonly serie: SerieEjecutadaApi;
  /** El servidor ya tiene una serie con ese número: no se manda hasta que la persona decida. */
  readonly enConflicto: boolean;
}

/** Dónde está una serie registrada que todavía no se envió: en el teléfono, guardándose, o solo en la app. */
export type ProteccionDeSerie = 'en-el-telefono' | 'guardando' | 'solo-en-la-app';

/** El máximo de series de un ejercicio que admite el contrato (`SerieEjecutadaSchema.setIndex`). */
export const MAXIMO_DE_SERIES = 50;

// ─── Lo planificado ─────────────────────────────────────────────────────────────────────────────

export interface Placeholders {
  readonly carga: string;
  readonly repeticiones: string;
  readonly rir: string;
}

/**
 * Lo que muestran en gris los campos vacíos de una serie: el objetivo de esa serie, o «Sin indicar». La carga lleva la
 * unidad solo si no es la de la columna: «16» en una columna en kg, «35 lb» si el objetivo está en libras.
 */
export function placeholdersDeLaSerie(objetivo: ObjetivoDeSerie | null, unidadDeLaColumna: Unidad, notacion: NotacionDelEsfuerzo = 'RIR'): Placeholders {
  const sin = COPY_ENTRENAMIENTO_POR_SERIE.sinObjetivo;
  const carga = objetivo?.suggestedLoad ?? null;
  const reps = objetivo?.repetitions ?? null;
  const rir = objetivo?.rir ?? null;
  return {
    carga: carga === null ? sin : carga.unit === unidadDeLaColumna ? numero(carga.value) : `${numero(carga.value)} ${carga.unit}`,
    repeticiones: reps === null ? sin : esPorTiempo(reps) ? tiempoDeLaSerie(reps.seconds) : 'value' in reps ? numero(reps.value, 0) : `${numero(reps.min, 0)}–${numero(reps.max, 0)}`,
    // El cero es un objetivo: «RIR 0» se muestra, no se confunde con «Sin indicar». DL-192: en RPE, «8» o «6 o menos».
    rir: esfuerzoParaMostrar(rir, notacion) ?? sin,
  };
}

/** La banda «Plan de la serie N»: el objetivo completo, que sigue a la vista aunque se escriba encima del placeholder. */
export function bandaDeLaSerie(
  setIndex: number,
  objetivo: ObjetivoDeSerie | null,
  /** DL-178: el número efectivo de la serie, o `null` si es de calentamiento. Sin él, el `setIndex`. */
  numeroEfectivo: number | null = setIndex,
  /** DL-192: la notación del plan; el RIR del objetivo se lee así («RPE 8»). */
  notacion: NotacionDelEsfuerzo = 'RIR',
): { readonly titulo: string; readonly plan: string; readonly descanso: string | null; readonly completa: string } {
  const titulo = numeroEfectivo === null ? TEXTOS_DEL_CALENTAMIENTO.planDelCalentamiento : COPY_ENTRENAMIENTO_POR_SERIE.planDeLaSerie(numeroEfectivo);
  const plan = objetivo ? textoDelPlanDeLaSerie(objetivo, notacion) : COPY_ENTRENAMIENTO_POR_SERIE.sinObjetivo;
  const segundos = objetivo?.restSeconds ?? null;
  const descanso = segundos === null ? null : `${COPY_ENTRENAMIENTO_POR_SERIE.descansoRecomendado} ${textoDeSegundos(segundos)}`;
  return { titulo, plan, descanso, completa: [`${titulo}: ${plan}`, descanso].filter((p): p is string => p !== null).join(' · ') };
}

/** La base declarada de la carga y de las repeticiones, para la cabecera de la tabla. `null` si no se declaró: no se supone. */
export function basesDeLaPrescripcion(p: Pick<PrescripcionConObjetivos, 'loadBasis' | 'repetitionBasis'>): { readonly carga: string | null; readonly repeticiones: string | null } {
  return {
    carga: p.loadBasis ? ETIQUETA_DE_BASE_DE_CARGA[p.loadBasis] : null,
    repeticiones: p.repetitionBasis ? ETIQUETA_DE_BASE_DE_REPETICIONES[p.repetitionBasis] : null,
  };
}

/** Una caminata viaja con una serie que nadie ve como serie: cuenta como ejercicio y no como serie. */
const vaPorCardio = (p: { readonly sets: readonly unknown[] }): boolean => esCardio(p as Parameters<typeof esCardio>[0]);

/**
 * «3 ejercicios · 9 series». Con calentamiento (DL-178): «3 ejercicios · 9 series efectivas + 2 de calentamiento». El cardio
 * no suma series; si todo es cardio, van solo los ejercicios.
 */
export function ejerciciosYSeries(prescripciones: readonly { readonly sets: readonly unknown[] }[]): string {
  const ejercicios = `${numero(prescripciones.length, 0)} ${prescripciones.length === 1 ? 'ejercicio' : 'ejercicios'}`;
  const deFuerza = prescripciones.filter((p) => !vaPorCardio(p));
  if (prescripciones.length > 0 && deFuerza.length === 0) return ejercicios;
  // Las series llegan de API-TRN-14 o de API-SER-02: las dos traen `setKind` a esta APK, que declara la capacidad.
  return `${ejercicios} · ${cuentaDeSeries(deFuerza.flatMap((p) => p.sets as readonly { readonly setKind?: TipoDeSerie | null }[]))}`;
}

export { TEXTOS_DEL_CALENTAMIENTO };

/** «Calentamiento» o «Serie 2»: cómo se nombra una fila. */
export const nombreDeLaFila = (f: Pick<FilaDeLaTabla, 'setIndex' | 'numero'>): string => (f.numero === null ? TEXTOS_DEL_CALENTAMIENTO.calentamiento : `${COPY_ENTRENAMIENTO.serie} ${numero(f.numero, 0)}`);
/** «C» o «2»: lo que va en la columna angosta. */
export const marcaDeLaFila = (f: Pick<FilaDeLaTabla, 'numero'>): string => (f.numero === null ? TEXTOS_DEL_CALENTAMIENTO.marca : numero(f.numero, 0));

/** Lo que dice la pantalla mientras usa la sesión de respaldo (`sesionDesdeLaOcurrencia`). */
export const AVISO_SIN_PLAN_POR_SERIE =
  'No pudimos leer el plan de cada serie. Hasta poder leerlo, no mostramos la carga ni el RIR objetivo: podrían no ser los de esa serie. Podés registrar igual.';

/**
 * La sesión armada desde «Hoy» (API-TRN-14) cuando API-SER-02 no se pudo leer (precierre del 2026-10-06, §2).
 *
 * «Hoy» trae la forma de siempre: las repeticiones de cada serie, y la intensidad y la carga **generales** de cada
 * prescripción. Con objetivos por serie, esas generales pueden no ser las de una serie, y desde «Hoy» no se puede saber:
 * por eso no se muestran como objetivo de ninguna serie, ni como dato del ejercicio. Quedan las repeticiones de cada
 * serie, que sí son de esa serie, el ejercicio, sus series y las notas. Sin imágenes ni descanso estructurado. La
 * pantalla lo avisa y deja registrar igual: lo que se registra nunca sale de un objetivo.
 * Los bloques (DL-181) pasan como vienen, solo si vienen: son lo que agrupa la lista, no un objetivo. El tipo de cada
 * serie (DL-178) también: «Hoy» lo trae a esta APK, y sin él un calentamiento se vería, se numeraría y se registraría
 * como una serie efectiva.
 */
export function sesionDesdeLaOcurrencia(s: SesionDeOcurrencia): SesionConObjetivos {
  return {
    sessionId: s.sessionId,
    label: s.label,
    order: s.order,
    instructions: s.instructions,
    prescriptions: s.prescriptions.map((p) => ({
      prescriptionId: p.prescriptionId,
      order: p.order,
      exerciseId: p.exerciseId,
      exerciseVersionId: p.exerciseVersionId,
      exerciseName: p.exerciseName,
      image: null,
      sets: p.sets.map((x) => ({
        setIndex: x.setIndex,
        note: x.note,
        target: { repetitions: x.repetitions, rir: null, suggestedLoad: null, restSeconds: null },
        targetOrigin: { rir: 'NONE', suggestedLoad: 'NONE', restSeconds: 'NONE' },
        ...(x.setKind !== undefined ? { setKind: x.setKind } : {}),
      })),
      intensity: null,
      suggestedLoad: null,
      restSeconds: null,
      loadBasis: null,
      repetitionBasis: null,
      professionalParameters: p.professionalParameters,
      note: p.note,
      ...(p.exerciseGroupId !== undefined ? { exerciseGroupId: p.exerciseGroupId } : {}),
    })),
    ...(s.exerciseGroups !== undefined ? { exerciseGroups: s.exerciseGroups } : {}),
  };
}

// ─── Lo escrito ─────────────────────────────────────────────────────────────────────────────────

/** Si lo escrito alcanza para leer la fila: la carga o las repeticiones. Los placeholders no cuentan: no son texto. */
export const puedeRegistrar = (f: FilaEscrita): boolean => f.carga.trim() !== '' || f.repeticiones.trim() !== '';

/** Si la persona escribió algún valor de la serie (carga, repeticiones o RIR). El tiempo no es un valor del plan. */
export const hayValoresEscritos = (f: FilaEscrita): boolean => f.carga.trim() !== '' || f.repeticiones.trim() !== '' || f.rir.trim() !== '';

/** Si hay algo escrito en la fila, también solo el tiempo: «Antes de finalizar» lo lista para no perderlo. */
export const hayAlgoEscrito = (f: FilaEscrita): boolean => hayValoresEscritos(f) || (f.tiempo ?? '').trim() !== '';

export type ErroresDeFila = Partial<Record<keyof FilaEscrita | 'fila', string>>;
export type LecturaDeFila = { readonly ok: true; readonly serie: SerieEjecutadaApi } | { readonly ok: false; readonly errores: ErroresDeFila };

/** Los límites del contrato de una serie realizada (`SerieEjecutadaSchema`). */
const MAXIMO_DE_REPETICIONES = 1000;
const RIR_MAXIMO = 20;
/** `durationSeconds` llega hasta 36.000 s: 10 horas (DL-161). */
export const MAXIMO_DE_SEGUNDOS = 36000;

/**
 * La carga, las repeticiones y el RIR escritos, leídos y validados como en el contrato. Vacío es `null`; el cero es un
 * valor. DL-192: en un plan en RPE, el esfuerzo es una de las opciones del RPE y se lee como el RIR que se manda; uno que
 * volvió de una serie sin procedencia y no se tocó vuelve con su RIR de antes (`leerEsfuerzo`).
 */
function leerCampos(f: FilaEscrita, notacion: NotacionDelEsfuerzo = 'RIR'): { carga: number | null; repeticiones: number | null; rir: number | null; errores: ErroresDeFila } {
  const errores: ErroresDeFila = {};
  const leer = (texto: string, campo: keyof FilaEscrita): number | null => {
    if (texto.trim() === '') return null;
    const n = leerNumero(texto);
    if (n === null) errores[campo] = motivoDeNumeroIlegible(texto);
    return n;
  };
  const carga = leer(f.carga, 'carga');
  const repeticiones = leer(f.repeticiones, 'repeticiones');
  const esfuerzo = leerEsfuerzo(f.rir, notacion, f.rirAnterior ?? f.sinProcedencia?.rir);
  const rir = esfuerzo.rir;
  if (esfuerzo.error) errores.rir = esfuerzo.error;
  if (carga !== null && carga < 0) errores.carga = 'La carga no puede ser negativa.';
  if (repeticiones !== null) {
    if (!Number.isInteger(repeticiones)) errores.repeticiones = 'Las repeticiones van sin decimales.';
    else if (repeticiones < 0) errores.repeticiones = 'Las repeticiones no pueden ser negativas.';
    else if (repeticiones > MAXIMO_DE_REPETICIONES) errores.repeticiones = `Revisá las repeticiones: el máximo es ${numero(MAXIMO_DE_REPETICIONES, 0)}.`;
  }
  return { carga, repeticiones, rir, errores };
}

/**
 * El tiempo escrito de una serie: «1:30» (minutos y segundos), «1:02:30» (con horas) o «45» (solo segundos). Vacío es
 * `null`: el tiempo es opcional. Nunca se infiere (DL-161).
 */
export function leerTiempo(texto: string): { readonly ok: true; readonly segundos: number | null } | { readonly ok: false; readonly error: string } {
  const t = texto.trim();
  if (t === '') return { ok: true, segundos: null };
  const partes = /^(\d{1,5})(?::(\d{2}))?(?::(\d{2}))?$/.exec(t);
  if (!partes) return { ok: false, error: TEXTOS_DE_LA_SESION.tiempoIlegible };
  // Sin «:», son segundos; con uno, minutos y segundos; con dos, horas, minutos y segundos.
  const [, primero, segundo, tercero] = partes;
  const numeros = [primero, segundo, tercero].filter((x): x is string => x !== undefined).map(Number);
  if (numeros.slice(1).some((n) => n > 59)) return { ok: false, error: TEXTOS_DE_LA_SESION.tiempoIlegible };
  const total = numeros.reduce((suma, n) => suma * 60 + n, 0);
  if (total > MAXIMO_DE_SEGUNDOS) return { ok: false, error: TEXTOS_DE_LA_SESION.tiempoMaximo };
  return { ok: true, segundos: total };
}

/** Los segundos de una serie, como se muestran y se escriben: «01:30», o «1:02:30» con horas. */
export const textoDeTiempo = (segundos: number): string => duracionParaMostrar(segundos * 1000) ?? '';

/**
 * Lo planificado de una serie que se puede registrar tal cual: un rango de repeticiones no es un número, así que no se
 * elige uno. DL-231: salvo que la persona haya pedido «No preguntar más» (`menorDelRango`): entonces el número menor del
 * rango (el 8 de «8 a 12»), que sale del plan y se corrige tocándolo.
 */
export function valoresDelPlan(objetivo: ObjetivoDeSerie | null, menorDelRango = false): { readonly carga: SerieEjecutadaApi['load']; readonly repeticiones: number | null; readonly rir: number | null } {
  const carga = objetivo?.suggestedLoad ?? null;
  const reps = soloRepeticiones(objetivo?.repetitions);
  const rir = objetivo?.rir ?? null;
  const repeticiones = reps === null ? null : 'value' in reps ? reps.value : menorDelRango ? reps.min : null;
  return {
    carga: carga && Number.isFinite(carga.value) && carga.value >= 0 ? { value: carga.value, unit: carga.unit } : null,
    repeticiones: repeticiones !== null && Number.isInteger(repeticiones) && repeticiones >= 0 && repeticiones <= MAXIMO_DE_REPETICIONES ? repeticiones : null,
    rir: rir !== null && Number.isFinite(rir) && rir >= 0 && rir <= RIR_MAXIMO ? rir : null,
  };
}

/**
 * Si el plan de la serie no trae repeticiones (ni un número ni un rango) ni carga: una plancha, que se hace por tiempo, o
 * una serie sin indicar. Ahí el tiempo de la serie alcanza para registrarla (`serieAlTildar`).
 */
export const sinNumerosEnElPlan = (objetivo: ObjetivoDeSerie | null): boolean => !soloRepeticiones(objetivo?.repetitions) && !objetivo?.suggestedLoad;

/** DL-263: los segundos que el plan pide sostener en la serie; `null` si pide repeticiones o no dice nada. */
export const segundosQuePideElPlan = (objetivo: Pick<ObjetivoDeSerie, 'repetitions'> | null): number | null => {
  const r = objetivo?.repetitions;
  return esPorTiempo(r) ? r.seconds : null;
};

/**
 * DL-231: las repeticiones escritas en «¿Cuántas hiciste?», con la misma regla que en la fila: un entero de 0 al máximo.
 * Vacío es un error: en el diálogo hay que decir cuántas.
 */
export function leerRepeticionesEscritas(texto: string): { readonly ok: true; readonly repeticiones: number } | { readonly ok: false; readonly error: string } {
  if (texto.trim() === '') return { ok: false, error: 'Escribí cuántas repeticiones hiciste.' };
  const { repeticiones, errores } = leerCampos({ ...FILA_VACIA, repeticiones: texto });
  if (errores.repeticiones || repeticiones === null) return { ok: false, error: errores.repeticiones ?? 'Escribí cuántas repeticiones hiciste.' };
  return { ok: true, repeticiones };
}

/**
 * La procedencia de los valores de una serie (ED-70), con sus claves en el orden del contrato y solo las que tienen
 * origen: un valor sin origen conocido no lleva clave, y una procedencia vacía no viaja (`undefined`), como en el
 * dominio (`serieEnSuForma`).
 */
export function origenesDeLaSerie(origenes: Partial<Record<CampoConOrigen, OrigenDelValor | undefined>>): SerieEjecutadaApi['fieldOrigins'] {
  const conClave = CAMPOS_CON_ORIGEN.filter((c) => origenes[c] !== undefined);
  return conClave.length === 0 ? undefined : Object.fromEntries(conClave.map((c) => [c, origenes[c]]));
}

/**
 * La serie que registra la casilla de la fila (PA-02; DL-161): lo escrito y, en cada campo vacío, lo planificado que se
 * veía en gris. `recordedAs` dice cómo se cargó: `TYPED` si se escribió la carga, las repeticiones o el RIR;
 * `AS_PLANNED` si se tildó sin escribir ninguno. El tiempo, escrito o medido, va en `durationSeconds` y no cambia eso:
 * no es un valor del plan.
 *
 * ED-70 (DL-171, DJ-2): una serie `TYPED` dice de dónde salió cada valor (`fieldOrigins`): `PERSON` lo escrito, `PLAN`
 * lo que completó lo planificado. Con el plan 60 kg × 8 y RIR 2, escribir solo «10» registra 60 × 10 con RIR 2 y
 * `{ load: PLAN, completedRepetitions: PERSON, rir: PLAN }`: el RIR del plan nunca pasa por declarado. Escribir el mismo
 * número que el plan es escribirlo (`PERSON`). Una serie `AS_PLANNED` no lleva el campo: todo es del plan, y la API
 * rechaza `PERSON` en ella.
 *
 * Un rango de repeticiones (10–12) no se convierte en un número: queda sin informar. Sin carga ni repeticiones, ni
 * escritas ni planificadas, no hay serie (`SET_WITHOUT_DATA`), y nunca se fabrica. Salvo una serie por tiempo, como la
 * plancha: si el plan no trae repeticiones ni carga (`sinNumerosEnElPlan`), se registra con el tiempo escrito o medido,
 * `TYPED` y sin carga ni repeticiones (DL-223: la duración sola es un dato de la serie).
 *
 * DL-263: si el plan pide un tiempo («40 s»), ese tiempo es un valor del plan como cualquier otro. Sin medirlo ni escribirlo,
 * la serie se registra con esa duración (sin nada escrito, `AS_PLANNED`); medido o escrito, vale lo de la persona y va
 * `TYPED`. Si la persona anotó repeticiones, no se le suma un tiempo que no dijo.
 *
 * DL-202 (EP-D03, EP-D04): si la fila no muestra el campo del esfuerzo (`conEsfuerzo: false`: el plan no lo pide, o es
 * una aproximación; lo decide `seMuestraElEsfuerzoDeLaSerie`), se registra sin esfuerzo: ni lo escrito antes ni el del
 * plan. Lo que no se preguntó no se registra.
 *
 * DL-231: con «No preguntar más» (`menorDelRango`), un rango del plan completa las repeticiones vacías con su número
 * menor, como cualquier otro valor del plan (`PLAN`; sin nada escrito, la serie sigue siendo `AS_PLANNED`). La regla de
 * lo que se acepta es la misma.
 */
export function serieAlTildar(
  fila: FilaEscrita,
  objetivo: ObjetivoDeSerie | null,
  setIndex: number,
  unidad: Unidad,
  tipo: TipoDeSerie = 'WORKING',
  notacion: NotacionDelEsfuerzo = 'RIR',
  /** DL-202: si esta fila muestra el campo del esfuerzo; sin decirlo, sí, como hasta ahora. */
  conEsfuerzo = true,
  /** DL-231: completar un rango del plan con su número menor (la persona eligió «No preguntar más»). */
  menorDelRango = false,
): LecturaDeFila {
  const f: FilaEscrita = conEsfuerzo || fila.rir === '' ? fila : { ...fila, rir: '' };
  const { carga, repeticiones, rir, errores } = leerCampos(f, notacion);
  const tiempo = leerTiempo(f.tiempo ?? '');
  if (!tiempo.ok) errores.tiempo = tiempo.error;
  if (!tiempo.ok || Object.keys(errores).length > 0) return { ok: false, errores };
  const plan = valoresDelPlan(objetivo, menorDelRango);
  const load = carga !== null ? { value: carga, unit: unidad } : plan.carga;
  const completedRepetitions = repeticiones ?? plan.repeticiones;
  // La plancha y los demás ejercicios por tiempo: si el plan de la serie no trae repeticiones ni carga, el tiempo escrito
  // o medido alcanza. La API lo acepta como dato de la serie (DL-223, `serieConDatos`). Un rango sigue pidiendo las
  // repeticiones: ahí el tiempo no reemplaza lo que el plan pregunta.
  const pedidos = completedRepetitions === null ? segundosQuePideElPlan(objetivo) : null;
  const segundos = tiempo.segundos ?? pedidos;
  const soloElTiempo = load === null && completedRepetitions === null && sinNumerosEnElPlan(objetivo) && (segundos ?? 0) > 0;
  if (load === null && completedRepetitions === null && !soloElTiempo) {
    const rango = f.repeticiones.trim() === '' && objetivo?.repetitions && 'min' in objetivo.repetitions ? objetivo.repetitions : null;
    if (rango) return { ok: false, errores: { fila: TEXTOS_DE_LA_SESION.repeticionesEnRango(`${numero(rango.min, 0)}–${numero(rango.max, 0)}`) } };
    // Una serie de más (sin plan) sigue pidiendo la carga o las repeticiones; una planificada sin números, también el tiempo.
    return { ok: false, errores: { fila: objetivo && sinNumerosEnElPlan(objetivo) ? TEXTOS_DE_LA_SESION.faltaElTiempo : COPY_ENTRENAMIENTO_POR_SERIE.faltaUnDato } };
  }
  const rirDeLaSerie = conEsfuerzo ? (rir ?? plan.rir) : null;
  // Con solo el tiempo, la serie va `TYPED`: el tiempo lo midió o lo escribió la persona, y la API rechaza una
  // `AS_PLANNED` sin carga ni repeticiones (DL-161 I-2). Lo que completa el plan, como el RIR, lleva `PLAN`.
  // Un tiempo que pide el plan y nadie cambió es del plan (DL-263).
  const elTiempoEsDeLaPersona = tiempo.segundos !== null && (soloElTiempo || pedidos !== null);
  const escrita = hayValoresEscritos(f) || elTiempoEsDeLaPersona;
  // Lo escrito es de la persona; lo que quedó vacío y se completó, del plan; lo que no tiene valor no lleva clave. Lo que
  // volvió de una serie sin procedencia y sigue igual, tampoco: no se sabe quién lo escribió. Una carga con el mismo
  // número en otra unidad tampoco: la unidad es del ejercicio, y cambiarla no es escribir ese número (como en la corrección).
  const sp = f.sinProcedencia;
  const sinSaber = {
    load: carga !== null && sp?.carga !== undefined && sp.carga.value === carga,
    completedRepetitions: repeticiones !== null && sp?.repeticiones === repeticiones,
    rir: rir !== null && sp?.rir === rir,
  };
  const origen = (c: CampoConOrigen, escrito: boolean, valor: unknown): OrigenDelValor | undefined => (valor === null ? undefined : !escrito ? 'PLAN' : sinSaber[c] ? undefined : 'PERSON');
  const fieldOrigins = escrita ? origenesDeLaSerie({ load: origen('load', carga !== null, load), completedRepetitions: origen('completedRepetitions', repeticiones !== null, completedRepetitions), rir: origen('rir', rir !== null, rirDeLaSerie) }) : undefined;
  const serie: SerieEjecutadaApi = {
    setIndex,
    load,
    completedRepetitions,
    rir: rirDeLaSerie,
    perceivedExertion: null,
    recordedAs: escrita ? 'TYPED' : 'AS_PLANNED',
    ...(segundos === null ? {} : { durationSeconds: segundos }),
    ...(fieldOrigins ? { fieldOrigins } : {}),
    // DL-178: el calentamiento se registra con su tipo; una efectiva no lleva el campo, como todas las de antes.
    ...(tipo === 'WARM_UP' ? { setKind: 'WARM_UP' as const } : {}),
  };
  return { ok: true, serie };
}

/** Lo que pasa al tocar «Terminar serie N» con la serie cronometrándose, decidido antes de cerrar nada. */
export type AlTerminarLaSerie =
  | { readonly tipo: 'registrar' }
  | { readonly tipo: 'falta-un-dato'; readonly errores: ErroresDeFila; readonly anuncio: string }
  | { readonly tipo: 'medicion-larga'; readonly anuncio: string };

/**
 * «Terminar serie N» (AV2-30, revisión de la etapa B): se valida **antes** de cerrar el reloj y de empezar el descanso,
 * con lo escrito y el tiempo que se lleva medido, como lo validaría la casilla. Así nunca queda un descanso corriendo
 * con la serie sin registrar.
 * - Si la serie se puede registrar: `registrar` (la pantalla la tilda: cierra el reloj, registra y empieza el descanso).
 * - Si falta un dato (un rango de repeticiones sin carga sugerida y nada escrito, un número ilegible): `falta-un-dato`,
 *   con los errores de la fila y lo que se anuncia. La pantalla para solo el reloj, sin descanso, y la fila fija pasa a
 *   «Registrar serie N» con el motivo a la vista.
 * - Si la medición lleva más que el máximo de una serie (diez horas: la sesión quedó abierta de otro día), no se escribe
 *   en la fila: `medicion-larga`, y se resuelve con el diálogo de la medición («Terminó ahora» o «Dejarla incompleta»).
 */
export function alTerminarLaSerie(
  f: FilaEscrita,
  objetivo: ObjetivoDeSerie | null,
  setIndex: number,
  unidad: Unidad,
  msMedidos: number | null,
  /** DL-178: el número efectivo (`null` en una de calentamiento); sin él, el `setIndex`. */
  numeroEfectivo: number | null = setIndex,
  /** DL-192: la notación del plan, para leer el esfuerzo escrito. */
  notacion: NotacionDelEsfuerzo = 'RIR',
  /** DL-202: si la fila muestra el campo del esfuerzo. */
  conEsfuerzo = true,
  /** DL-231: completar un rango del plan con su número menor. */
  menorDelRango = false,
): AlTerminarLaSerie {
  if (msMedidos !== null && Math.round(msMedidos / 1000) > MAXIMO_DE_SEGUNDOS) return { tipo: 'medicion-larga', anuncio: TEXTOS_DE_LA_SESION.medicionLarga(laSerieOElCalentamiento(numeroEfectivo)) };
  const conTiempo = msMedidos === null ? f : { ...f, tiempo: textoDeTiempo(Math.max(0, Math.round(msMedidos / 1000))) };
  const lectura = serieAlTildar(conTiempo, objetivo, setIndex, unidad, 'WORKING', notacion, conEsfuerzo, menorDelRango);
  if (lectura.ok) return { tipo: 'registrar' };
  return { tipo: 'falta-un-dato', errores: lectura.errores, anuncio: anuncioParaRegistrar(f, objetivo, setIndex, lectura.errores, numeroEfectivo) };
}

/** DL-178: «la serie 2» o «el calentamiento», para una frase que la nombra. */
export const laSerieOElCalentamiento = (numeroEfectivo: number | null): string => (numeroEfectivo === null ? 'el calentamiento' : `la serie ${numero(numeroEfectivo, 0)}`);

/** Lo que falta para registrar la serie N, dicho para el lector de pantalla y para la fila fija. */
export function anuncioParaRegistrar(
  f: FilaEscrita,
  objetivo: ObjetivoDeSerie | null,
  setIndex: number,
  errores: ErroresDeFila,
  /** DL-178: el número efectivo (`null` en una de calentamiento); sin él, el `setIndex`. */
  numeroEfectivo: number | null = setIndex,
): string {
  const n = laSerieOElCalentamiento(numeroEfectivo);
  const rango = f.repeticiones.trim() === '' && objetivo?.repetitions && 'min' in objetivo.repetitions ? objetivo.repetitions : null;
  if (errores.fila && rango) return TEXTOS_DE_LA_SESION.paraRegistrarEnRango(n, `${numero(rango.min, 0)}–${numero(rango.max, 0)}`);
  const motivo = errores.fila ?? errores.repeticiones ?? errores.carga ?? errores.rir ?? errores.tiempo ?? COPY_ENTRENAMIENTO_POR_SERIE.faltaUnDato;
  return TEXTOS_DE_LA_SESION.paraRegistrar(n, motivo.charAt(0).toLowerCase() + motivo.slice(1));
}

/**
 * Lo que vuelve a la fila al destildar una serie: lo que se había escrito. Una tildada con lo planificado vuelve vacía,
 * con el plan en gris otra vez; el tiempo vuelve en las dos. En una escrita, lo que vino del plan (ED-70, `PLAN`)
 * también vuelve vacío, con el plan en gris: así, volver a tildarla no lo hace pasar por escrito. Un valor sin clave (una
 * serie de antes de la procedencia) vuelve escrito, como siempre, y queda anotado en `sinProcedencia`: si se vuelve a
 * tildar sin cambiarlo, sigue sin clave, y la serie vuelve igual a la del servidor.
 */
export function escritaDeLaSerie(serie: SerieEjecutadaApi, unidadDeLaColumna: Unidad, notacion: NotacionDelEsfuerzo = 'RIR'): FilaEscritaGuardada {
  const tiempo = serie.durationSeconds === null || serie.durationSeconds === undefined ? '' : textoDeTiempo(serie.durationSeconds);
  if (serie.recordedAs === 'AS_PLANNED') return { carga: '', repeticiones: '', rir: '', tiempo, unidad: unidadDeLaColumna };
  const delPlan = (c: CampoConOrigen): boolean => serie.fieldOrigins?.[c] === 'PLAN';
  const carga = delPlan('load') ? null : serie.load;
  const repeticiones = delPlan('completedRepetitions') ? null : serie.completedRepetitions;
  const rir = delPlan('rir') ? null : serie.rir;
  const sinClave = (c: CampoConOrigen): boolean => serie.fieldOrigins?.[c] === undefined;
  const sinProcedencia: SinProcedencia = {
    ...(carga && sinClave('load') ? { carga: { value: carga.value, unit: carga.unit } } : {}),
    ...(repeticiones !== null && sinClave('completedRepetitions') ? { repeticiones } : {}),
    ...(rir !== null && sinClave('rir') ? { rir } : {}),
  };
  return {
    carga: carga ? numero(carga.value) : '',
    repeticiones: repeticiones === null ? '' : String(repeticiones),
    rir: esfuerzoParaEditar(rir, notacion),
    ...(notacion === 'RPE' && rir !== null ? { rirAnterior: rir } : {}),
    tiempo,
    unidad: carga?.unit ?? unidadDeLaColumna,
    ...(Object.keys(sinProcedencia).length > 0 ? { sinProcedencia } : {}),
  };
}

/**
 * La serie que se registra con lo escrito en la fila, y solo con eso. Vacío es `null`; el cero es un valor. Los errores
 * van por campo, para mostrarlos al lado del campo y en su nombre accesible.
 */
export function leerFila(f: FilaEscrita, setIndex: number, unidad: Unidad, notacion: NotacionDelEsfuerzo = 'RIR'): LecturaDeFila {
  if (!puedeRegistrar(f)) return { ok: false, errores: { fila: COPY_ENTRENAMIENTO_POR_SERIE.faltaUnDato } };
  const { carga, repeticiones, rir, errores } = leerCampos(f, notacion);
  if (Object.keys(errores).length > 0) return { ok: false, errores };
  const serie: SerieEjecutadaApi = {
    setIndex,
    load: carga === null ? null : { value: carga, unit: unidad },
    completedRepetitions: repeticiones,
    rir,
    perceivedExertion: null,
  };
  // Una fila sin ningún dato realizado no es una serie: nunca se fabrica.
  if (!hayDatosRealizados({ carga: serie.load, repeticiones: serie.completedRepetitions, rir: serie.rir })) return { ok: false, errores: { fila: COPY_ENTRENAMIENTO_POR_SERIE.faltaUnDato } };
  return { ok: true, serie };
}

// ─── Las filas de un ejercicio ──────────────────────────────────────────────────────────────────

export type EstadoDeFila = 'guardada' | 'pendiente-de-enviar' | 'en-conflicto' | 'sin-registrar';

export interface FilaDeLaTabla {
  readonly setIndex: number;
  /** El objetivo efectivo de esa serie; `null` en una serie de más, que no estaba planificada. */
  readonly objetivo: ObjetivoDeSerie | null;
  readonly nota: string | null;
  readonly planificada: boolean;
  /** DL-178: el tipo de la serie, el del plan (una de más es efectiva). */
  readonly tipo: TipoDeSerie;
  /** DL-178: el número efectivo (1, 2, 3 sin contar el calentamiento); `null` en una de calentamiento. */
  readonly numero: number | null;
  readonly estado: EstadoDeFila;
  /**
   * Una serie pendiente de enviar: si ya está guardada en el teléfono, si se está guardando o si está solo en la app
   * (la escritura falló o no se pudo leer lo guardado). `null` en las demás.
   */
  readonly proteccion: ProteccionDeSerie | null;
  /** Lo registrado (en el servidor o en el teléfono), o `null`. */
  readonly registrada: SerieEjecutadaApi | null;
}

/** Las series de un ejercicio que ya están en el borrador del servidor. */
export function guardadasDe(borrador: Pick<BorradorDeEjecucion, 'exercises'> | null, prescriptionId: string): readonly SerieEjecutadaApi[] {
  return borrador?.exercises.find((e) => e.prescriptionId === prescriptionId)?.sets ?? [];
}

/** Las del servidor que siguen valiendo: sin las que la persona destildó y todavía no salieron del borrador. */
export function guardadasVigentes(borrador: Pick<BorradorDeEjecucion, 'exercises'> | null, prescriptionId: string, quitadas: readonly FilaQuitada[]): readonly SerieEjecutadaApi[] {
  const guardadas = guardadasDe(borrador, prescriptionId);
  return quitadas.length === 0 ? guardadas : guardadas.filter((s) => !esQuitada(quitadas, prescriptionId, s.setIndex));
}

/**
 * Las filas de la tabla de un ejercicio: las series planificadas, más las registradas de más, las que la persona sumó
 * (`extra`) y las de más que tienen algo escrito (`conEscritas`: así reaparecen al reabrir). Cada una con su estado:
 * guardada en el servidor, pendiente de enviar, en conflicto o sin registrar. Una pendiente dice además dónde está
 * (`proteccion`, del almacén): «guardada en el teléfono» solo si la escritura que la incluye terminó bien.
 */
export function filasDelEjercicio(
  p: Pick<PrescripcionConObjetivos, 'prescriptionId' | 'sets'>,
  guardadas: readonly SerieEjecutadaApi[],
  locales: readonly SerieLocal[],
  extra = 0,
  proteccion: (l: SerieLocal) => ProteccionDeSerie = () => 'guardando',
  conEscritas: Iterable<number> = [],
): FilaDeLaTabla[] {
  const propias = locales.filter((l) => l.prescriptionId === p.prescriptionId);
  const filas = new Map<number, FilaDeLaTabla>();
  for (const s of p.sets)
    filas.set(s.setIndex, { setIndex: s.setIndex, objetivo: s.target, nota: s.note, planificada: true, tipo: tipoDeSerie(s), numero: s.setIndex, estado: 'sin-registrar', proteccion: null, registrada: null });
  const sinPlan = (setIndex: number): FilaDeLaTabla => ({ setIndex, objetivo: null, nota: null, planificada: false, tipo: 'WORKING', numero: setIndex, estado: 'sin-registrar', proteccion: null, registrada: null });
  for (const g of guardadas) filas.set(g.setIndex, { ...(filas.get(g.setIndex) ?? sinPlan(g.setIndex)), estado: 'guardada', proteccion: null, registrada: g });
  for (const l of propias) {
    const previa = filas.get(l.serie.setIndex) ?? sinPlan(l.serie.setIndex);
    // Lo que ya guardó el servidor manda; la del teléfono con el mismo número queda en conflicto.
    if (previa.estado === 'guardada') filas.set(l.serie.setIndex, previa);
    else filas.set(l.serie.setIndex, { ...previa, estado: l.enConflicto ? 'en-conflicto' : 'pendiente-de-enviar', proteccion: proteccion(l), registrada: l.serie });
  }
  for (const n of conEscritas) if (Number.isInteger(n) && n > 0 && n <= MAXIMO_DE_SERIES && !filas.has(n)) filas.set(n, sinPlan(n));
  const maximo = Math.max(0, ...filas.keys());
  for (let i = 1; i <= extra && maximo + i <= MAXIMO_DE_SERIES; i++) filas.set(maximo + i, sinPlan(maximo + i));
  // DL-178: las efectivas se numeran sin contar el calentamiento (lo registrado como calentamiento también lo es).
  const conTipo = [...filas.values()].map((x) => (x.registrada?.setKind === 'WARM_UP' ? { ...x, tipo: 'WARM_UP' as const } : x));
  const efectivos = numerosEfectivos(conTipo.map((x) => ({ setIndex: x.setIndex, setKind: x.tipo })));
  return conTipo.map((x) => ({ ...x, numero: efectivos.get(x.setIndex) ?? null })).sort((a, b) => a.setIndex - b.setIndex);
}

/** La primera fila sin registrar después de `despuesDe` (o desde el principio), o `null`. */
export function primeraSinRegistrar(filas: readonly FilaDeLaTabla[], despuesDe = 0): FilaDeLaTabla | null {
  return filas.find((f) => f.estado === 'sin-registrar' && f.setIndex > despuesDe) ?? null;
}

/**
 * La fila que queda enfocada al tildar la serie `tildada` (PA-02): si era la enfocada, la próxima sin registrar del mismo
 * ejercicio (o la primera que quede); si no, la enfocada sigue. Nunca pasa sola al ejercicio siguiente: «Siguiente
 * ejercicio» es explícito (WP-ENTRENAMIENTO-SERIES §7.2).
 */
export function focoTrasTildar(filas: readonly FilaDeLaTabla[], tildada: number, enfocada: number): number {
  if (tildada !== enfocada) return enfocada;
  return (primeraSinRegistrar(filas, tildada) ?? primeraSinRegistrar(filas))?.setIndex ?? enfocada;
}

/**
 * La serie que origina el descanso que se inicia ahora: la última registrada antes de la enfocada, o la enfocada si ya
 * está registrada. Al tildar, el foco pasa a la serie siguiente; el descanso sigue ligado a la que se hizo, no a la que
 * viene (encargo del 2026-10-06, :96).
 */
export function serieQueOriginaElDescanso(filas: readonly FilaDeLaTabla[], enfocada: number): number {
  const activa = filas.find((f) => f.setIndex === enfocada);
  if (activa && activa.estado !== 'sin-registrar') return enfocada;
  const previas = filas.filter((f) => f.setIndex < enfocada && f.estado !== 'sin-registrar');
  return previas.length > 0 ? previas[previas.length - 1]!.setIndex : enfocada;
}

/**
 * La fila que queda enfocada al terminar el descanso de la serie `serieDelDescanso`. Si la persona ya enfocó otra fila,
 * se respeta: el descanso sigue ligado a su serie igual. Si la serie del descanso ya tiene registro, se pasa a la próxima
 * sin registrar; si todavía no lo tiene, se queda en ella para registrarla.
 */
export function focoTrasElDescanso(filas: readonly FilaDeLaTabla[], serieDelDescanso: number, focoActual: number): number {
  if (focoActual !== serieDelDescanso) return focoActual;
  const delDescanso = filas.find((f) => f.setIndex === serieDelDescanso);
  if (delDescanso?.estado === 'sin-registrar') return serieDelDescanso;
  return primeraSinRegistrar(filas, serieDelDescanso)?.setIndex ?? focoActual;
}

// ─── API-TRN-17 ─────────────────────────────────────────────────────────────────────────────────

const mismaSerie = (a: SerieLocal, b: SerieLocal) => a.prescriptionId === b.prescriptionId && a.serie.setIndex === b.serie.setIndex;

/**
 * `exercises` entero para API-TRN-17: lo que el borrador del servidor ya tiene, menos lo que la persona destildó, más las
 * series pendientes del teléfono.
 * - `incluidas`: las que viajan en este pedido;
 * - `ocupadas`: las que el servidor ya tiene con ese número, o un ejercicio registrado por resumen. No se pisan.
 * - `quitadasAplicadas`: las destildadas que el servidor tenía y este pedido saca; `quitadasSinEfecto`, las que el
 *   servidor ya no tiene (nunca llegaron): no hace falta mandar nada por ellas.
 * Un ejercicio que se queda sin series por haberlas destildado sale del pedido, salvo que se haya sustituido (DL-151): la
 * sustitución se conserva, y «Antes de finalizar» dice que le falta una serie.
 * Solo viaja lo que la persona registró: un placeholder no es una serie.
 */
export function ejerciciosParaGuardar(
  borrador: Pick<BorradorDeEjecucion, 'exercises'>,
  locales: readonly SerieLocal[],
  quitadas: readonly FilaQuitada[] = [],
): { readonly exercises: EjercicioRegistradoEntrada[]; readonly incluidas: SerieLocal[]; readonly ocupadas: SerieLocal[]; readonly quitadasAplicadas: FilaQuitada[]; readonly quitadasSinEfecto: FilaQuitada[] } {
  const quitadasAplicadas = quitadas.filter((q) => guardadasDe(borrador, q.prescriptionId).some((s) => s.setIndex === q.setIndex));
  const quitadasSinEfecto = quitadas.filter((q) => !quitadasAplicadas.includes(q));
  const exercises: EjercicioRegistradoEntrada[] = borrador.exercises.flatMap((e): EjercicioRegistradoEntrada[] => {
    if (!e.sets) return [{ prescriptionId: e.prescriptionId, performedExerciseVersionId: e.performedExerciseVersionId, executionSummary: e.executionSummary ?? { description: '' } }];
    const sets = e.sets.filter((s) => !esQuitada(quitadasAplicadas, e.prescriptionId, s.setIndex));
    if (sets.length === 0 && e.sets.length > 0 && !e.substituted) return [];
    return [{ prescriptionId: e.prescriptionId, performedExerciseVersionId: e.performedExerciseVersionId, sets }];
  });
  const incluidas: SerieLocal[] = [];
  const ocupadas: SerieLocal[] = [];
  for (const l of locales) {
    if (l.enConflicto || incluidas.some((i) => mismaSerie(i, l))) continue;
    let ejercicio = exercises.find((e) => e.prescriptionId === l.prescriptionId);
    if (!ejercicio) {
      ejercicio = { prescriptionId: l.prescriptionId, performedExerciseVersionId: l.performedExerciseVersionId, sets: [] };
      exercises.push(ejercicio);
    }
    if (!('sets' in ejercicio) || ejercicio.sets.some((s) => s.setIndex === l.serie.setIndex)) {
      ocupadas.push(l);
      continue;
    }
    ejercicio.sets.push(l.serie);
    incluidas.push(l);
  }
  for (const e of exercises) if ('sets' in e) e.sets.sort((a, b) => a.setIndex - b.setIndex);
  return { exercises, incluidas, ocupadas, quitadasAplicadas, quitadasSinEfecto };
}

/**
 * Si dos series registradas dicen lo mismo (para reconocer una pendiente que el servidor ya guardó). También cómo se
 * cargaron y cuánto duraron (DL-161): ausente es `TYPED` y sin tiempo. Y de dónde salió cada valor (ED-70): una clave
 * que falta es «sin saber», y el servidor devuelve las claves en su orden, así que se comparan una por una.
 */
export function mismosDatos(a: SerieEjecutadaApi, b: SerieEjecutadaApi): boolean {
  return (
    a.setIndex === b.setIndex &&
    a.completedRepetitions === b.completedRepetitions &&
    a.rir === b.rir &&
    a.perceivedExertion === b.perceivedExertion &&
    (a.load === null ? b.load === null : b.load !== null && a.load.value === b.load.value && a.load.unit === b.load.unit) &&
    (a.recordedAs ?? 'TYPED') === (b.recordedAs ?? 'TYPED') &&
    (a.durationSeconds ?? null) === (b.durationSeconds ?? null) &&
    CAMPOS_CON_ORIGEN.every((c) => a.fieldOrigins?.[c] === b.fieldOrigins?.[c])
  );
}

/**
 * Las series del teléfono frente a un borrador recién leído: las que el servidor ya tiene igual salen (llegaron aunque
 * se perdió la respuesta); las que tiene con ese número y otros datos quedan en conflicto, salvo que la persona haya
 * destildado la del servidor (`quitadas`): entonces la del teléfono la reemplaza. Las demás siguen pendientes.
 */
export function conciliarSeries(locales: readonly SerieLocal[], borrador: Pick<BorradorDeEjecucion, 'exercises'>, quitadas: readonly FilaQuitada[] = []): SerieLocal[] {
  return locales.flatMap((l): SerieLocal[] => {
    const delServidor = guardadasDe(borrador, l.prescriptionId).find((s) => s.setIndex === l.serie.setIndex);
    if (!delServidor) return [{ ...l, enConflicto: false }];
    if (esQuitada(quitadas, l.prescriptionId, l.serie.setIndex)) return [{ ...l, enConflicto: false }];
    return mismosDatos(delServidor, l.serie) ? [] : [{ ...l, enConflicto: true }];
  });
}

// ─── El resumen antes de finalizar ──────────────────────────────────────────────────────────────

export interface ResumenDelEjercicio {
  readonly prescriptionId: string;
  /** El ejercicio planificado. */
  readonly nombre: string;
  /** El que se registra en su lugar, si se sustituyó (DL-151); `null` si no. Las dos puntas se muestran. */
  readonly ejecutado: string | null;
  readonly registradas: number;
  readonly planificadas: number;
  /** Las de calentamiento registradas: no cuentan como series, y se nombran si es lo único que se hizo. Ausente: ninguna. */
  readonly calentamientos?: number;
  /** Las series planificadas que no tienen registro. La ausencia no es «no realizada» (DL-106). */
  readonly sinRegistrar: readonly number[];
  /** Las series sin registrar que tienen algo escrito (PA-01): se nombran para registrarlas o descartarlas. */
  readonly escritas: readonly number[];
  /** DL-178: el número efectivo de cada serie, por `setIndex` (`null`: calentamiento), para nombrarlas como la tabla. */
  readonly numeros?: ReadonlyMap<number, number | null>;
  /** Va por tiempo (ET3-D13): cuenta para saber si se hizo todo el plan, y no como una serie. */
  readonly cardio?: boolean;
}

/**
 * Por ejercicio, «N de M series registradas», las que quedan «Sin registrar», las escritas sin registrar y la
 * sustitución, si la hay. Una serie destildada (`quitadas`) cuenta como sin registrar.
 */
export function resumenDelRegistro(
  sesion: SesionConObjetivos,
  borrador: Pick<BorradorDeEjecucion, 'exercises'> | null,
  locales: readonly SerieLocal[],
  quitadas: readonly FilaQuitada[] = [],
  escritas: EscritasDeLaSesion = {},
): ResumenDelEjercicio[] {
  return sesion.prescriptions.map((p) => {
    const delEjercicio = escritasDelEjercicio(escritas, p.prescriptionId);
    const filas = filasDelEjercicio(p, guardadasVigentes(borrador, p.prescriptionId, quitadas), locales, 0, undefined, delEjercicio.keys());
    const registrado = borrador?.exercises.find((e) => e.prescriptionId === p.prescriptionId);
    const calentamientos = filas.filter((f) => f.tipo !== 'WORKING' && f.estado !== 'sin-registrar').length;
    return {
      prescriptionId: p.prescriptionId,
      nombre: p.exerciseName,
      ...(calentamientos > 0 ? { calentamientos } : {}),
      ejecutado: registrado?.substituted ? registrado.performedExerciseName : null,
      // DL-178: la cuenta y la barra de la sesión son de las series efectivas; el calentamiento se registra y no cuenta.
      registradas: filas.filter((f) => f.tipo === 'WORKING' && f.estado !== 'sin-registrar').length,
      planificadas: filas.filter((f) => f.tipo === 'WORKING' && f.planificada).length,
      sinRegistrar: filas.filter((f) => f.tipo === 'WORKING' && f.planificada && f.estado === 'sin-registrar').map((f) => f.setIndex),
      escritas: filas.filter((f) => f.estado === 'sin-registrar' && hayAlgoEscrito(delEjercicio.get(f.setIndex) ?? FILA_VACIA)).map((f) => f.setIndex),
      numeros: new Map(filas.map((f) => [f.setIndex, f.numero] as const)),
      ...(vaPorCardio(p) ? { cardio: true } : {}),
    };
  });
}

/** Una serie escrita y sin registrar, con lo que se registraría al tildarla (o por qué no se puede). */
export interface PendienteDeRegistrar {
  readonly prescriptionId: string;
  readonly nombre: string;
  readonly setIndex: number;
  readonly planificada: boolean;
  readonly lectura: LecturaDeFila;
}

/**
 * Lo escrito sin registrar de toda la sesión (PA-01), en el orden de la rutina: lo que «Antes de finalizar» ofrece
 * registrar de una. Cada una se lee como al tildarla (`serieAlTildar`): lo escrito y, en lo vacío, lo planificado.
 */
export function pendientesDeRegistrar(
  sesion: SesionConObjetivos,
  borrador: Pick<BorradorDeEjecucion, 'exercises'> | null,
  locales: readonly SerieLocal[],
  quitadas: readonly FilaQuitada[],
  escritas: EscritasDeLaSesion,
  /** DL-192: la notación del plan, para leer el esfuerzo escrito como al tildar. */
  notacion: NotacionDelEsfuerzo = 'RIR',
  /** DL-202: si el plan pide el esfuerzo de cada serie, como al tildar. */
  pideElEsfuerzo: boolean | null = true,
): PendienteDeRegistrar[] {
  return sesion.prescriptions.flatMap((p) => {
    const delEjercicio = escritasDelEjercicio(escritas, p.prescriptionId);
    if (delEjercicio.size === 0) return [];
    const filas = filasDelEjercicio(p, guardadasVigentes(borrador, p.prescriptionId, quitadas), locales, 0, undefined, delEjercicio.keys());
    return filas.flatMap((f): PendienteDeRegistrar[] => {
      const escrita = delEjercicio.get(f.setIndex);
      if (f.estado !== 'sin-registrar' || !escrita || !hayAlgoEscrito(escrita)) return [];
      return [{ prescriptionId: p.prescriptionId, nombre: p.exerciseName, setIndex: f.setIndex, planificada: f.planificada, lectura: serieAlTildar(escrita, f.objetivo, f.setIndex, escrita.unidad, f.tipo, notacion, seMuestraElEsfuerzoDeLaSerie(pideElEsfuerzo, f.tipo)) }];
    });
  });
}

/** El primer motivo por el que una serie escrita no se puede registrar, dicho en una frase. */
export function motivoDeLaLectura(lectura: Extract<LecturaDeFila, { readonly ok: false }>): string {
  const e = lectura.errores;
  return e.fila ?? e.carga ?? e.repeticiones ?? e.rir ?? e.tiempo ?? COPY_ENTRENAMIENTO_POR_SERIE.faltaUnDato;
}

/**
 * Lo que impediría confirmar el borrador, dicho antes de cerrar la corrida: así la sesión no queda cerrada sin poder
 * registrarse. Repite, del lado del teléfono, los mínimos de API-TRN-18 (`EXECUTION_DRAFT_NOT_READY`). `null` si está listo.
 */
export function problemaParaConfirmar(b: Pick<BorradorDeEjecucion, 'sessionCondition' | 'exercises' | 'sessionSummary'> | null): string | null {
  if (!b) return 'Todavía no se cargó la sesión.';
  if (!b.sessionCondition) return 'Falta indicar cómo resultó la sesión.';
  if (b.sessionCondition === 'NOT_COMPLETED') return null;
  const series = b.exercises.flatMap((e) => e.sets ?? []);
  const resumenes = b.exercises.filter((e) => e.executionSummary).length + (b.sessionSummary ? 1 : 0);
  if (series.length === 0 && resumenes === 0) return 'Registrá al menos una serie antes de finalizar.';
  // DL-223: el cardio se registra con su duración, sin carga ni repeticiones (`serieConDatos`).
  if (series.some((s) => !serieConDatos(s))) return 'Hay una serie sin carga, repeticiones ni duración.';
  // Un ejercicio por serie sin ninguna serie (SET_REQUIRED). Desde la sesión enfocada solo lo deja una sustitución hecha
  // antes de la primera serie (DL-151): se dice cuál, y cómo se resuelve.
  const vacio = b.exercises.find((e) => e.sets !== null && e.sets.length === 0);
  if (vacio) {
    return vacio.substituted
      ? `Sustituiste «${vacio.prescribedExerciseName}» por «${vacio.performedExerciseName}», pero no registraste ninguna serie de ese ejercicio. Registrá una, o pasá a ese ejercicio y volvé al planificado desde «${COPY_ENTRENAMIENTO.sustituirEjercicio}».`
      : `«${vacio.performedExerciseName}» no tiene series registradas. Registrá una antes de finalizar.`;
  }
  return null;
}

/** La unidad con la que se escribe la carga de un ejercicio: la de su objetivo, si tiene; si no, kg. */
export function unidadDelEjercicio(p: Pick<PrescripcionConObjetivos, 'sets' | 'suggestedLoad'> | null): Unidad {
  return p?.sets.find((s) => s.target.suggestedLoad)?.target.suggestedLoad?.unit ?? p?.suggestedLoad?.unit ?? 'kg';
}

// ─── La disposición ─────────────────────────────────────────────────────────────────────────────

/** La columna del número de serie. */
export const ANCHO_DE_LA_COLUMNA_SERIE = 34;
/** La columna de la casilla: el área de toque mínima de 44 dp (PA-02), que no crece con la letra. */
export const ANCHO_DE_LA_CASILLA = 44;
/** Lo mínimo para que «12–16» o «Sin indicar» entren en una celda sin cortarse, con la letra normal. */
export const ANCHO_MINIMO_DE_CELDA = 48;
export const SEPARACION_DE_CELDAS = 4;
/** kg, Rep., RIR y Tiempo (PA-02). */
export const CELDAS_POR_FILA = 4;

/**
 * Tabla o tarjetas apiladas. Serie · kg · Rep · RIR · Tiempo y la casilla: con la letra grande, las cuatro celdas no
 * entran sin cortar el objetivo, y cada serie pasa a una tarjeta con sus campos, en el mismo orden y con las mismas
 * acciones. `ancho` es el de la fila, sin los rellenos de la pantalla.
 */
export function disposicionDeLaTabla(ancho: number, escalaDeLetra: number): 'tabla' | 'tarjetas' {
  const escala = Math.max(1, escalaDeLetra);
  if (escala >= 1.6) return 'tarjetas';
  const celda = (ancho - ANCHO_DE_LA_COLUMNA_SERIE * escala - ANCHO_DE_LA_CASILLA - (CELDAS_POR_FILA + 1) * SEPARACION_DE_CELDAS) / CELDAS_POR_FILA;
  return celda >= ANCHO_MINIMO_DE_CELDA * escala ? 'tabla' : 'tarjetas';
}
