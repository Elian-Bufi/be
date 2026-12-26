/**
 * La corrección de una sesión registrada (PA-04, decisión de Dirección del 2026-11-02): la lógica, sin React. La pantalla
 * es `pantallas/correccion-de-entrenamiento.tsx`.
 *
 * - **Se arma con lo que rige y con lo planificado** (`estadoInicial`): cada ejercicio es una tarjeta y cada serie una
 *   fila, como en la sesión. Las series registradas vienen escritas; las planificadas que no se registraron aparecen
 *   vacías, con el plan en gris, para cargarlas: así se suma lo que faltó. Un ejercicio planificado que no se registró
 *   aparece entero, con todas sus series en gris.
 * - **Se lee con las reglas del registro** (`leerFila`, y `serieAlTildar` en una serie sin registro): los mismos números,
 *   los mismos límites y los mismos textos. Nunca se fabrica una serie: una fila vacía sin tildar no viaja. En una serie
 *   registrada, lo gris es referencia y no se envía.
 * - **Lo que no se toca queda igual**, con su forma de carga (`recordedAs`), su esfuerzo percibido y su duración
 *   (DL-161). Lo que se escribe va como `TYPED`: lo escribió la persona. La duración no se inventa: una serie que se
 *   suma va sin ella, y una que se reescribe conserva la que tenía.
 * - **De dónde salió cada valor** (ED-70; DL-171), en una serie que se reescribe: lo que la persona cambia pasa a
 *   `PERSON`; lo que no cambia conserva su origen (`PLAN` si la serie se había tildado con lo planificado, la clave que
 *   tenía si ya la traía, ninguna si es de antes de la procedencia). Una serie que se suma lleva el de la casilla.
 * - **La casilla de cada serie** (Dirección, 2026-11-02), al final de la fila, como en la sesión. **Quitar una serie es
 *   destildarla**: queda tachada, con «Deshacer» (o se vuelve a tildar) hasta registrar la corrección, y «Qué cambia» lo
 *   dice («Se quita la serie 3 de Sentadilla»). Las demás conservan su número (la API admite huecos; solo prohíbe
 *   duplicados). El registro original no se toca nunca (REG-06-116).
 * - **Sumar lo que faltó**, con las mismas reglas que la casilla de la sesión (`serieAlTildar`): lo que se escribe en una
 *   serie sin registro la tilda y viaja como `TYPED`, con lo planificado que se veía en gris en lo que quedó vacío;
 *   tildarla sin escribir nada la suma con lo planificado de esa serie (`AS_PLANNED`, «como el plan»). Un rango de
 *   repeticiones no se convierte en un número, y sin plan (una serie agregada) va solo lo escrito: nada se fabrica.
 * - **El orden** es el de lo que rige y después lo sumado, en el orden de la sesión: la API compara en orden para
 *   decir «la corrección no cambia nada», y sin esto una corrección sin cambios parecería un cambio.
 * - **El motivo** se elige de un toque, o se escribe (B10-06:868-886: «Requiere: motivo, cambio»).
 */
import {
  cantidad,
  COPY_ENTRENAMIENTO,
  COPY_REGISTRO_POR_NIVELES,
  numero,
  registroVigente,
  type EjecucionDeEntrenamiento,
  type CampoConOrigen,
  type EjercicioRegistradoEntrada,
  type ObjetivoDeSerie,
  type OrigenDelValor,
  type RegistroDeEjecucion,
  type SerieEjecutadaApi,
  type SesionConObjetivos,
  tipoDeSerie,
  type TipoDeSerie,
} from '@be/domain';
import { cardioDeLaPrescripcion, leerLaDuracionDelCardio, serieDelCardio, TEXTOS_DEL_CARDIO } from './cronometro-del-cardio';
import { esfuerzoEnLaFrase, esfuerzoParaEditar, rotuloDelEsfuerzo, type NotacionDelEsfuerzo } from './esfuerzo-en-la-app';
import { ANCHO_DE_LA_CASILLA, FILA_VACIA, hayAlgoEscrito, leerFila, MAXIMO_DE_SERIES, origenesDeLaSerie, puedeRegistrar, serieAlTildar, sinNumerosEnElPlan, textoDeTiempo, unidadDelEjercicio, type ErroresDeFila, type FilaEscrita, type Unidad } from './series-de-la-sesion';

export type Condicion = 'COMPLETED' | 'COMPLETED_WITH_DEVIATION' | 'NOT_COMPLETED';

/** De dónde sale una fila: lo registrado que rige, una serie planificada sin registro, o una que suma la persona. */
export type OrigenDeFila = 'registrada' | 'planificada' | 'nueva';

export interface FilaEnCorreccion {
  readonly setIndex: number;
  readonly origen: OrigenDeFila;
  readonly escrita: FilaEscrita;
  readonly unidad: Unidad;
  /** Destildada: una registrada se quita hasta registrar la corrección, y «Deshacer» la devuelve. No viaja. */
  readonly quitada: boolean;
  /** Una serie sin registro, tildada sin escribir nada: se suma con lo planificado (`AS_PLANNED`). */
  readonly tildada: boolean;
  /** Lo registrado que rige, en una fila `registrada`; `null` en las demás. */
  readonly antes: SerieEjecutadaApi | null;
  /** El objetivo de esa serie, que se muestra en gris; `null` en una serie de más o sin plan por serie. */
  readonly objetivo: ObjetivoDeSerie | null;
  /** DL-178: si es de calentamiento (por el plan o por lo registrado). Ausente: efectiva. */
  readonly tipo?: TipoDeSerie;
  /** DL-192: la notación del esfuerzo del plan; el RIR se escribe y se lee así. Ausente: RIR. */
  readonly notacion?: NotacionDelEsfuerzo;
  /**
   * DL-202 (EP-D05): el ejercicio no muestra el campo del esfuerzo: el plan no lo pide y ninguna de sus series lo tiene
   * registrado. Lo que se suma así va sin esfuerzo. Ausente: con el campo, como siempre.
   */
  readonly sinEsfuerzo?: true;
}

export interface EjercicioEnCorreccion {
  readonly prescriptionId: string;
  /** El ejercicio planificado. */
  readonly nombre: string;
  /** El que se registró en su lugar, si se sustituyó; `null` si no. */
  readonly ejecutado: string | null;
  readonly performedExerciseVersionId: string;
  /** Si estaba en lo que rige. Uno que no estaba aparece entero en gris, para sumarlo. */
  readonly estaba: boolean;
  readonly filas: readonly FilaEnCorreccion[];
  /** El resumen del ejercicio, en un registro por resumen; `null` en uno por serie. */
  readonly resumen: string | null;
  /**
   * DL-199 · un cardio, en un registro por serie: se corrige con lo suyo (cuánto duró, o el resumen con que se
   * registró), nunca con carga, repeticiones ni RIR. Entonces `filas` va vacío. Ausente: un ejercicio de fuerza.
   */
  readonly cardio?: CardioEnCorreccion;
}

/** Lo de un cardio en la corrección: lo indicado, lo que rige y lo que se escribe. */
export interface CardioEnCorreccion {
  /** «30 min · 5 km · zona 2», como lo muestra la sesión. */
  readonly indicado: string;
  /** La serie del cardio (la primera del plan). */
  readonly setIndex: number;
  /**
   * `duracion`: se escribe cuánto duró («32:10»), como en el registro rápido. `resumen`: se registró contándolo («15
   * minutos de caminata») y se corrige ese texto, para mostrar lo mismo que el registro original.
   */
  readonly forma: 'duracion' | 'resumen';
  /** Lo escrito: la duración o el resumen. Arranca con lo que rige. */
  readonly texto: string;
  /** La serie registrada que rige (con su duración), o `null`. */
  readonly antes: SerieEjecutadaApi | null;
  /** El resumen con que se registró, o `null`. */
  readonly resumenAntes: string | null;
}

/** Los motivos de un toque, y «Otro» para escribirlo. */
export type MotivoDeCorreccion = 'falto-cargar' | 'otro-numero' | 'como-resulto' | 'otro';

export interface EstadoDeCorreccion {
  readonly condicion: Condicion;
  /** El comentario de la sesión (el `reason` del registro). */
  readonly comentario: string;
  /** `SET`: por serie. `EXERCISE_OR_SESSION`: por resumen. Una sesión registrada sin series se corrige por serie. */
  readonly forma: 'SET' | 'EXERCISE_OR_SESSION';
  readonly ejercicios: readonly EjercicioEnCorreccion[];
  readonly resumenDeSesion: string;
  /** Si lo que rige es «No pude realizarla»: entonces se puede contar cómo fue en lugar de cargar las series. */
  readonly sinDatosAntes: boolean;
  readonly motivo: MotivoDeCorreccion | null;
  readonly otroMotivo: string;
  /** DL-192: la notación del esfuerzo del plan (API-SER-02), para los textos de los cambios. Ausente: RIR. */
  readonly notacion?: NotacionDelEsfuerzo;
}

// ─── Los textos ─────────────────────────────────────────────────────────────────────────────────

/** Los textos de la corrección. Ninguno califica: describen lo registrado y lo que cambia. */
export const TEXTOS_DE_LA_CORRECCION = {
  titulo: COPY_ENTRENAMIENTO.corregirRegistro,
  bajada: 'Cambiá lo que haga falta. Lo que registraste antes no se borra.',
  comoResulto: '¿Cómo resultó la sesión?',
  realizada: 'Realizada',
  conDesvio: 'Realizada con desvío',
  comentario: 'Comentario sobre la sesión (opcional)',
  sinSeries: 'Con «No pude realizarla», la corrección queda sin series. Lo que registraste sigue en el registro original.',
  enGris: 'En gris: lo planificado. Para sumar una serie sin registro, tildala así, o escribí solo lo que fue distinto: lo que dejes vacío queda con lo planificado.',
  sinRegistrar: 'Sin registrar',
  conResumen: 'Registrado con un resumen',
  registradas: (n: number, de: number) => `${numero(n, 0)} de ${numero(de, 0)} ${de === 1 ? 'serie registrada' : 'series registradas'}`,
  agregarSerie: 'Agregar una serie',
  /** La fila tachada de una serie destildada: se quita al registrar la corrección. */
  seQuita: (n: number) => `Se quita la serie ${n}`,
  deshacer: 'Deshacer',
  nueva: 'Nueva',
  /** La serie tildada sin escribir nada, como en la sesión (DL-161). */
  comoElPlan: COPY_REGISTRO_POR_NIVELES.comoElPlan,
  // La casilla de cada serie: su nombre, y la pista según lo que hace tocarla.
  casillaDeLaSerie: (n: number, ejercicio: string) => `Serie ${n} de ${ejercicio}`,
  pistaParaQuitar: 'Destildala para quitarla de la corrección.',
  pistaParaDejar: 'Tildala para dejarla como estaba.',
  pistaParaSumar: 'Tildala para sumarla con lo planificado, o escribí lo que hiciste.',
  pistaParaNoSumar: 'Destildala para no sumarla.',
  antes: (texto: string) => `Antes: ${texto}`,
  unidad: 'Unidad de la carga',
  resumenDelEjercicio: COPY_ENTRENAMIENTO.resumenDelEjercicio,
  resumenDeLaSesion: COPY_ENTRENAMIENTO.resumenDeLaSesion,
  prefieroContarlo: 'Prefiero contar cómo fue, sin series',
  contaComoFue: 'Contá cómo fue la sesión',
  queCambia: 'Qué cambia',
  sinCambiosTodavia: 'Todavía no cambiaste nada.',
  cambios: (n: number) => (n === 1 ? '1 cambio' : `${numero(n, 0)} cambios`),
  porQue: '¿Por qué corregís?',
  motivos: {
    'falto-cargar': 'Me faltó cargar algo',
    'otro-numero': 'Anoté un número distinto',
    'como-resulto': 'Cambió cómo resultó',
    otro: 'Otro motivo',
  },
  otroMotivo: 'Contá el motivo',
  nota: 'El registro original no se borra: vos y tu profesional siguen viéndolo, con esta corrección al lado.',
  registrar: 'Registrar corrección',
  cancelar: 'Cancelar',
  registrada: 'Corrección registrada. El registro original se conserva.',
  // Los errores: cada uno dice qué hacer.
  faltaElMotivo: 'Contá por qué corregís el registro.',
  sinCambios: 'La corrección no cambia nada del registro.',
  vaciada: (n: number) => `Anotá la carga o las repeticiones de la serie ${n}, o destildala para quitarla.`,
  // DL-199: el cardio se corrige con lo suyo.
  indicado: TEXTOS_DEL_CARDIO.indicado,
  duracionDelCardio: TEXTOS_DEL_CARDIO.duracion,
  ayudaDeLaDuracion: TEXTOS_DEL_CARDIO.ayudaDeLaDuracion,
  resumenDelCardio: 'Cómo fue',
  cardioRegistrado: (texto: string) => `Registrado: ${texto}`,
  cardioVaciado: 'Escribí cuánto duró el cardio.',
  resumenVaciado: 'Contá cómo fue el cardio.',
  sinNingunaSerie: 'Para una sesión realizada, dejá al menos una serie.',
  sinNada: 'Contá cómo fue la sesión.',
  revisaLasSeries: 'Revisá las series marcadas.',
  seriesYResumen: 'Con series, el resumen de la sesión no va: borralo o quitá las series.',
  datoNoAceptado: 'Hay un dato de la corrección que no se puede guardar. Revisalo y volvé a intentar.',
  conflicto: 'Este registro cambió mientras lo corregías: por ejemplo, lo corrigió tu profesional. Mirá la versión nueva antes de seguir.',
  verLaVersionNueva: 'Ver la versión nueva',
  loQueEscribiste: 'la corrección del registro',
} as const;

const T = TEXTOS_DE_LA_CORRECCION;

/** «Realizada», «Realizada con desvío» o «No pude realizarla»: las opciones de la condición. */
export const CONDICIONES: readonly { readonly valor: Condicion; readonly texto: string }[] = [
  { valor: 'COMPLETED', texto: T.realizada },
  { valor: 'COMPLETED_WITH_DEVIATION', texto: T.conDesvio },
  { valor: 'NOT_COMPLETED', texto: COPY_ENTRENAMIENTO.noPudeRealizarla },
];

export const MOTIVOS: readonly MotivoDeCorreccion[] = ['falto-cargar', 'otro-numero', 'como-resulto', 'otro'];

// ─── Lo que rige, como entrada ──────────────────────────────────────────────────────────────────

/** Un registro corregido, con la forma que pide API-TRN-20 (`RegistroDeEjecucionEntradaSchema`). */
export interface RegistroCorregido {
  readonly granularity: 'SET' | 'EXERCISE_OR_SESSION' | null;
  readonly sessionCondition: Condicion;
  readonly reason: string | null;
  readonly exercises: EjercicioRegistradoEntrada[];
  readonly sessionSummary: { readonly description: string } | null;
}

/** Lo que rige, escrito como una corrección: es contra lo que se compara para saber si algo cambió. */
export function registroComoEntrada(r: RegistroDeEjecucion): RegistroCorregido {
  return {
    granularity: r.granularity,
    sessionCondition: r.sessionCondition,
    reason: r.reason,
    exercises: r.exercises.map((e) =>
      e.sets
        ? { prescriptionId: e.prescriptionId, performedExerciseVersionId: e.performedExerciseVersionId, sets: [...e.sets] }
        : { prescriptionId: e.prescriptionId, performedExerciseVersionId: e.performedExerciseVersionId, executionSummary: { description: e.executionSummary?.description ?? '' } },
    ),
    sessionSummary: r.sessionSummary,
  };
}

/** El mismo valor escrito siempre igual (las claves ordenadas): para comparar dos registros sin depender del orden de las claves. */
export function canonico(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map(canonico).join(',')}]`;
  if (valor && typeof valor === 'object') {
    return `{${Object.keys(valor)
      .filter((k) => (valor as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonico((valor as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(valor);
}

// ─── El estado inicial ──────────────────────────────────────────────────────────────────────────

/**
 * Un número ya guardado, escrito dentro de un campo: solo cambia el punto decimal por la coma. No va `numero`, que es
 * para mostrar y separa los miles con punto: lo que se precarga tiene que volver de `leerNumero` idéntico.
 */
export const paraEditar = (v: number): string => String(v).replace('.', ',');

/** Una serie registrada, escrita en su fila tal como está. DL-192: en RPE, el esfuerzo como su opción, con el RIR guardado. */
export function filaDeLaSerie(s: SerieEjecutadaApi, notacion: NotacionDelEsfuerzo = 'RIR'): FilaEscrita {
  return {
    carga: s.load ? paraEditar(s.load.value) : '',
    repeticiones: s.completedRepetitions === null ? '' : paraEditar(s.completedRepetitions),
    rir: s.rir === null ? '' : notacion === 'RPE' ? esfuerzoParaEditar(s.rir, notacion) : paraEditar(s.rir),
    ...(notacion === 'RPE' && s.rir !== null ? { rirAnterior: s.rir } : {}),
  };
}

const unidadDe = (u: string | undefined, porDefecto: Unidad): Unidad => (u === 'kg' || u === 'lb' ? u : porDefecto);

/**
 * DL-199 · lo de un cardio en la corrección, o `null` si la prescripción no es de cardio. Si se registró contándolo,
 * se corrige ese texto; si no, cuánto duró, con la duración registrada ya escrita («15:00»).
 */
export function cardioEnCorreccion(p: SesionConObjetivos['prescriptions'][number], sets: readonly SerieEjecutadaApi[] | null, resumen: string | null): CardioEnCorreccion | null {
  const c = cardioDeLaPrescripcion(p);
  if (!c) return null;
  // Uno registrado con la tabla (más de una serie, o carga y repeticiones sin duración) se corrige como se registró.
  if (sets && sets.length > 1) return null;
  const antes = sets?.[0] ?? null;
  if (antes && antes.durationSeconds == null && (antes.load !== null || antes.completedRepetitions !== null)) return null;
  if (resumen !== null && !antes) return { indicado: c.indicado, setIndex: c.setIndex, forma: 'resumen', texto: resumen, antes: null, resumenAntes: resumen };
  const segundos = antes?.durationSeconds ?? null;
  return { indicado: c.indicado, setIndex: antes?.setIndex ?? c.setIndex, forma: 'duracion', texto: segundos ? textoDeTiempo(segundos) : '', antes, resumenAntes: null };
}

/**
 * El estado con el que abre la corrección: lo que rige, más lo planificado que no se registró. `sesion` es la de
 * API-SER-02 (con el objetivo de cada serie) o, si no se pudo leer, la de la ocurrencia (`sesionDesdeLaOcurrencia`).
 * DL-202 (EP-D05): `pideElEsfuerzo`, el `askSetEffort` de API-SER-02. Sin pedirlo, un ejercicio con algún esfuerzo
 * registrado lo sigue mostrando (se corrige lo que hay); uno sin ninguno, no.
 */
export function estadoInicial(
  x: Pick<EjecucionDeEntrenamiento, 'original' | 'corrections' | 'effectiveView'>,
  sesion: SesionConObjetivos,
  notacion: NotacionDelEsfuerzo = 'RIR',
  pideElEsfuerzo = true,
): EstadoDeCorreccion {
  // DL-192: cada fila lleva la notación del plan solo si es RPE; en RIR, la forma de siempre.
  const conNotacion = notacion === 'RPE' ? { notacion } : {};
  const base = registroVigente(x);
  const forma = base.granularity === 'EXERCISE_OR_SESSION' ? 'EXERCISE_OR_SESSION' : 'SET';
  const prescripcion = (id: string) => sesion.prescriptions.find((p) => p.prescriptionId === id) ?? null;
  const ejercicios: EjercicioEnCorreccion[] = [];
  for (const e of base.exercises) {
    const p = prescripcion(e.prescriptionId);
    const porDefecto = unidadDelEjercicio(p);
    const filas: FilaEnCorreccion[] = [];
    // DL-199: un cardio se corrige con lo que se registró (cuánto duró o cómo fue), no con la tabla de series.
    const cardio = forma === 'SET' && p ? cardioEnCorreccion(p, e.sets ?? null, e.executionSummary?.description ?? null) : null;
    if (cardio) {
      ejercicios.push({ prescriptionId: e.prescriptionId, nombre: e.prescribedExerciseName, ejecutado: e.substituted ? e.performedExerciseName : null, performedExerciseVersionId: e.performedExerciseVersionId, estaba: true, filas: [], resumen: null, cardio });
      continue;
    }
    if (forma === 'SET') {
      for (const s of e.sets ?? []) {
        const planificada = p?.sets.find((x) => x.setIndex === s.setIndex);
        const tipo: TipoDeSerie = s.setKind === 'WARM_UP' || planificada?.setKind === 'WARM_UP' ? 'WARM_UP' : 'WORKING';
        filas.push({ setIndex: s.setIndex, origen: 'registrada', escrita: filaDeLaSerie(s, notacion), unidad: unidadDe(s.load?.unit, porDefecto), quitada: false, tildada: false, antes: s, objetivo: planificada?.target ?? null, tipo, ...conNotacion });
      }
      for (const ps of p?.sets ?? []) {
        if (filas.some((f) => f.setIndex === ps.setIndex)) continue;
        filas.push({ setIndex: ps.setIndex, origen: 'planificada', escrita: FILA_VACIA, unidad: porDefecto, quitada: false, tildada: false, antes: null, objetivo: ps.target, tipo: tipoDeSerie(ps), ...conNotacion });
      }
      filas.sort((a, b) => a.setIndex - b.setIndex);
    }
    ejercicios.push({
      prescriptionId: e.prescriptionId,
      nombre: e.prescribedExerciseName,
      ejecutado: e.substituted ? e.performedExerciseName : null,
      performedExerciseVersionId: e.performedExerciseVersionId,
      estaba: true,
      filas,
      resumen: forma === 'EXERCISE_OR_SESSION' ? (e.executionSummary?.description ?? '') : null,
    });
  }
  // Lo planificado que no se registró, en el orden de la sesión, después de lo que rige.
  for (const p of sesion.prescriptions) {
    if (ejercicios.some((e) => e.prescriptionId === p.prescriptionId)) continue;
    const unidad = unidadDelEjercicio(p);
    const cardio = forma === 'SET' ? cardioEnCorreccion(p, null, null) : null;
    if (cardio) {
      ejercicios.push({ prescriptionId: p.prescriptionId, nombre: p.exerciseName, ejecutado: null, performedExerciseVersionId: p.exerciseVersionId, estaba: false, filas: [], resumen: null, cardio });
      continue;
    }
    ejercicios.push({
      prescriptionId: p.prescriptionId,
      nombre: p.exerciseName,
      ejecutado: null,
      performedExerciseVersionId: p.exerciseVersionId,
      estaba: false,
      filas: forma === 'SET' ? p.sets.map((s) => ({ setIndex: s.setIndex, origen: 'planificada' as const, escrita: FILA_VACIA, unidad, quitada: false, tildada: false, antes: null, objetivo: s.target, tipo: tipoDeSerie(s), ...conNotacion })) : [],
      resumen: forma === 'EXERCISE_OR_SESSION' ? '' : null,
    });
  }
  // DL-202: sin pedir el esfuerzo de cada serie, el ejercicio sin ningún esfuerzo registrado no muestra el campo.
  const conElCampo = (ej: EjercicioEnCorreccion): EjercicioEnCorreccion =>
    pideElEsfuerzo || ej.filas.some((f) => f.antes?.rir !== null && f.antes?.rir !== undefined) ? ej : { ...ej, filas: ej.filas.map((f) => ({ ...f, sinEsfuerzo: true as const })) };
  return {
    condicion: base.sessionCondition,
    comentario: base.reason ?? '',
    forma,
    ejercicios: ejercicios.map(conElCampo),
    resumenDeSesion: base.sessionSummary?.description ?? '',
    sinDatosAntes: base.sessionCondition === 'NOT_COMPLETED',
    motivo: null,
    otroMotivo: '',
    ...conNotacion,
  };
}

// ─── Los cambios que hace la persona ────────────────────────────────────────────────────────────

export type AccionDeCorreccion =
  | { readonly tipo: 'condicion'; readonly condicion: Condicion }
  | { readonly tipo: 'comentario'; readonly texto: string }
  | { readonly tipo: 'escribir'; readonly prescriptionId: string; readonly setIndex: number; readonly campo: keyof FilaEscrita; readonly texto: string }
  | { readonly tipo: 'unidad'; readonly prescriptionId: string; readonly unidad: Unidad }
  // La casilla de la serie: destildar es «quitar»; volver a tildar una destildada, «deshacer»; tildar una sin registro, «tildar».
  | { readonly tipo: 'quitar' | 'deshacer' | 'tildar'; readonly prescriptionId: string; readonly setIndex: number }
  | { readonly tipo: 'agregar'; readonly prescriptionId: string }
  | { readonly tipo: 'resumen'; readonly prescriptionId: string; readonly texto: string }
  | { readonly tipo: 'resumen-de-sesion'; readonly texto: string }
  // DL-199: lo escrito en un cardio (cuánto duró, o cómo fue).
  | { readonly tipo: 'cardio'; readonly prescriptionId: string; readonly texto: string }
  | { readonly tipo: 'motivo'; readonly motivo: MotivoDeCorreccion }
  | { readonly tipo: 'otro-motivo'; readonly texto: string };

function cambiarEjercicio(e: EstadoDeCorreccion, prescriptionId: string, cambio: (ej: EjercicioEnCorreccion) => EjercicioEnCorreccion): EstadoDeCorreccion {
  return { ...e, ejercicios: e.ejercicios.map((ej) => (ej.prescriptionId === prescriptionId ? cambio(ej) : ej)) };
}

function cambiarFila(e: EstadoDeCorreccion, prescriptionId: string, setIndex: number, cambio: (f: FilaEnCorreccion) => FilaEnCorreccion): EstadoDeCorreccion {
  return cambiarEjercicio(e, prescriptionId, (ej) => ({ ...ej, filas: ej.filas.map((f) => (f.setIndex === setIndex ? cambio(f) : f)) }));
}

/** El estado después de un cambio. Puro: la pantalla lo usa con `useReducer`. */
export function corregir(e: EstadoDeCorreccion, a: AccionDeCorreccion): EstadoDeCorreccion {
  switch (a.tipo) {
    case 'condicion':
      return { ...e, condicion: a.condicion };
    case 'comentario':
      return { ...e, comentario: a.texto };
    case 'escribir':
      // Escribir en una serie sin registro la tilda: lo escrito es para sumarlo.
      return cambiarFila(e, a.prescriptionId, a.setIndex, (f) => {
        const escrita = { ...f.escrita, [a.campo]: a.texto };
        return { ...f, escrita, quitada: f.origen !== 'registrada' && hayAlgoEscrito(escrita) ? false : f.quitada };
      });
    case 'unidad':
      // La unidad es del ejercicio: pasa a todas sus filas, también a las registradas (una carga anotada en otra unidad).
      return cambiarEjercicio(e, a.prescriptionId, (ej) => ({ ...ej, filas: ej.filas.map((f) => ({ ...f, unidad: a.unidad })) }));
    case 'quitar':
      return cambiarFila(e, a.prescriptionId, a.setIndex, (f) => ({ ...f, quitada: true }));
    case 'deshacer':
      return cambiarFila(e, a.prescriptionId, a.setIndex, (f) => ({ ...f, quitada: false }));
    case 'tildar':
      return cambiarFila(e, a.prescriptionId, a.setIndex, (f) => ({ ...f, quitada: false, tildada: f.origen !== 'registrada' }));
    case 'agregar':
      return cambiarEjercicio(e, a.prescriptionId, (ej) => {
        const siguiente = Math.max(0, ...ej.filas.map((f) => f.setIndex)) + 1;
        if (siguiente > MAXIMO_DE_SERIES) return ej;
        const unidad = unidadDelEjercicioEnCorreccion(ej) ?? ej.filas[0]?.unidad ?? 'kg';
        // DL-192: la fila nueva lleva la notación del plan, como las demás: en RPE se elige el RPE y se lee como su RIR.
        return { ...ej, filas: [...ej.filas, { setIndex: siguiente, origen: 'nueva', escrita: FILA_VACIA, unidad, quitada: false, tildada: false, antes: null, objetivo: null, ...(e.notacion === 'RPE' ? { notacion: e.notacion } : {}), ...(ej.filas[0]?.sinEsfuerzo ? { sinEsfuerzo: true as const } : {}) }] };
      });
    case 'resumen':
      return cambiarEjercicio(e, a.prescriptionId, (ej) => ({ ...ej, resumen: a.texto }));
    case 'resumen-de-sesion':
      return { ...e, resumenDeSesion: a.texto };
    case 'cardio':
      return cambiarEjercicio(e, a.prescriptionId, (ej) => (ej.cardio ? { ...ej, cardio: { ...ej.cardio, texto: a.texto } } : ej));
    case 'motivo':
      return { ...e, motivo: a.motivo };
    case 'otro-motivo':
      return { ...e, otroMotivo: a.texto };
  }
}

/** La unidad de las filas de un ejercicio, o `null` si hay filas en kg y en lb a la vez. */
export function unidadDelEjercicioEnCorreccion(ej: Pick<EjercicioEnCorreccion, 'filas'>): Unidad | null {
  const unidades = new Set(ej.filas.map((f) => f.unidad));
  return unidades.size === 1 ? ([...unidades][0] as Unidad) : unidades.size === 0 ? 'kg' : null;
}

/** Si se puede sumar otra serie a este ejercicio (el contrato admite hasta 50). */
export const sePuedeAgregar = (ej: Pick<EjercicioEnCorreccion, 'filas'>): boolean => Math.max(0, ...ej.filas.map((f) => f.setIndex)) < MAXIMO_DE_SERIES;

/** «2 de 3 series registradas» o «Sin registrar», según lo que rige: lo que se escribe todavía no cuenta. */
export function estadoDelEjercicio(ej: EjercicioEnCorreccion): string {
  if (ej.cardio) return ej.cardio.resumenAntes !== null ? T.conResumen : ej.cardio.antes?.durationSeconds ? T.cardioRegistrado(textoDeTiempo(ej.cardio.antes.durationSeconds)) : ej.cardio.antes ? TEXTOS_DEL_CARDIO.registrado : T.sinRegistrar;
  if (ej.resumen !== null) return ej.estaba ? T.conResumen : T.sinRegistrar;
  // DL-178: la cuenta es de las series efectivas; el calentamiento se corrige igual, pero no cuenta.
  const efectivas = ej.filas.filter((f) => f.tipo !== 'WARM_UP');
  const registradas = efectivas.filter((f) => f.origen === 'registrada').length;
  const planificadas = efectivas.filter((f) => f.origen !== 'nueva').length;
  return registradas === 0 ? T.sinRegistrar : T.registradas(registradas, Math.max(planificadas, registradas));
}

// ─── El registro corregido ──────────────────────────────────────────────────────────────────────

/** La clave de una fila, para ubicar sus errores. */
export const claveDeFila = (prescriptionId: string, setIndex: number): string => `${prescriptionId}#${setIndex}`;

export type ConstruccionDeLaCorreccion =
  | { readonly ok: true; readonly correction: RegistroCorregido }
  | { readonly ok: false; readonly mensaje: string; readonly errores: ReadonlyMap<string, ErroresDeFila> };

const mismaCarga = (a: SerieEjecutadaApi['load'], b: SerieEjecutadaApi['load']): boolean => (a === null ? b === null : b !== null && a.value === b.value && a.unit === b.unit);
/** Si lo leído de una fila dice lo mismo que lo registrado: carga con su unidad, repeticiones y RIR. */
const mismosValores = (a: SerieEjecutadaApi, b: SerieEjecutadaApi): boolean => mismaCarga(a.load, b.load) && a.completedRepetitions === b.completedRepetitions && a.rir === b.rir;

/**
 * ED-70: de dónde sale cada valor de una serie registrada que la persona reescribe. Lo que cambió lo escribió ella
 * (`PERSON`); lo que no cambió conserva su origen: `PLAN` en una serie tildada con lo planificado (`AS_PLANNED`, donde
 * todo vino del plan), la clave que ya tenía, o ninguna en una serie de antes de la procedencia, que no se sabe quién
 * escribió. Un valor vaciado no lleva clave. Nunca le pasa a un valor el origen de otro.
 *
 * Una carga con el mismo número y otra unidad no la escribió la persona en esa fila: cambiar la unidad es del ejercicio y
 * arrastra todas sus filas. Conserva `PERSON` si ya lo era; si no, queda sin clave («sin saber»): ni del plan, que decía
 * otra unidad, ni de la persona, que no escribió ese número.
 */
export function origenesAlReescribir(nueva: SerieEjecutadaApi, antes: SerieEjecutadaApi): SerieEjecutadaApi['fieldOrigins'] {
  const igual = { load: mismaCarga(nueva.load, antes.load), completedRepetitions: nueva.completedRepetitions === antes.completedRepetitions, rir: nueva.rir === antes.rir };
  const soloLaUnidad = !igual.load && nueva.load !== null && antes.load !== null && nueva.load.value === antes.load.value;
  const origen = (c: CampoConOrigen): OrigenDelValor | undefined => {
    if (nueva[c] === null) return undefined;
    if (c === 'load' && soloLaUnidad) return antes.recordedAs !== 'AS_PLANNED' && antes.fieldOrigins?.load === 'PERSON' ? 'PERSON' : undefined;
    if (!igual[c]) return 'PERSON';
    return antes.recordedAs === 'AS_PLANNED' ? 'PLAN' : antes.fieldOrigins?.[c];
  };
  return origenesDeLaSerie({ load: origen('load'), completedRepetitions: origen('completedRepetitions'), rir: origen('rir') });
}

/**
 * La serie que se registra con una fila, o sus errores; `null` si la fila no viaja (destildada, o vacía y sin tildar).
 * Una registrada que no cambió vuelve tal cual: conserva su forma de carga, su esfuerzo y su duración. Una sin registro
 * se lee como la casilla de la sesión: tildada sin escribir nada, con lo planificado de esa serie; con algo escrito, lo
 * escrito y, en lo que quedó vacío, lo planificado que se veía en gris (lo que se ve es lo que viaja).
 */
export function serieDeLaFila(f: FilaEnCorreccion): { readonly serie: SerieEjecutadaApi | null; readonly errores: ErroresDeFila | null } {
  if (f.quitada) return { serie: null, errores: null };
  if (f.origen !== 'registrada') {
    if (!hayAlgoEscrito(f.escrita) && !f.tildada) return { serie: null, errores: null };
    const alTildar = serieAlTildar(f.escrita, f.objetivo, f.setIndex, f.unidad, f.tipo, f.notacion, !f.sinEsfuerzo);
    return alTildar.ok ? { serie: alTildar.serie, errores: null } : { serie: null, errores: alTildar.errores };
  }
  if (f.antes && registradaPorTiempo(f) && !puedeRegistrar(f.escrita)) return serieDelTiempo(f, f.antes);
  const lectura = leerFila(f.escrita, f.setIndex, f.unidad, f.notacion);
  if (!lectura.ok) {
    // Una registrada vaciada no se borra en silencio: se quita, o se le anota un dato.
    const vaciada = !hayAlgoEscrito(f.escrita);
    return { serie: null, errores: vaciada ? { fila: T.vaciada(f.setIndex) } : lectura.errores };
  }
  if (f.antes && mismosValores(lectura.serie, f.antes)) return { serie: f.antes, errores: null };
  const fieldOrigins = f.antes ? origenesAlReescribir(lectura.serie, f.antes) : undefined;
  const serie: SerieEjecutadaApi = {
    ...lectura.serie,
    perceivedExertion: f.antes?.perceivedExertion ?? null,
    // Escrita por la persona en la corrección (DL-161).
    recordedAs: 'TYPED',
    ...(f.antes?.durationSeconds !== undefined ? { durationSeconds: f.antes.durationSeconds } : {}),
    ...(fieldOrigins ? { fieldOrigins } : {}),
    // DL-178: corregir los valores no cambia el tipo: el calentamiento sigue siéndolo.
    ...(f.tipo === 'WARM_UP' ? { setKind: 'WARM_UP' as const } : {}),
  };
  return { serie, errores: null };
}

/** Una registrada con cuánto duró, sin carga ni repeticiones: la plancha (DL-223). */
export const registradaPorTiempo = (f: Pick<FilaEnCorreccion, 'antes'>): boolean => f.antes !== null && f.antes.load === null && f.antes.completedRepetitions === null && (f.antes.durationSeconds ?? 0) > 0;

/** Si de esta serie se anota cuánto duró: se registró así, o el plan no le pide carga ni repeticiones. */
export const vaPorTiempoEnLaCorreccion = (f: Pick<FilaEnCorreccion, 'antes' | 'objetivo' | 'origen'>): boolean => registradaPorTiempo(f) || (f.origen === 'planificada' && f.objetivo !== null && sinNumerosEnElPlan(f.objetivo));

/**
 * La serie por tiempo que se corrige: sin tocarla vuelve tal cual, con lo escrito cambia cuánto duró o su esfuerzo. No tener
 * carga ni repeticiones no es un dato que falte: antes impedía corregir cualquier otra cosa de la sesión.
 */
function serieDelTiempo(f: FilaEnCorreccion, antes: SerieEjecutadaApi): { readonly serie: SerieEjecutadaApi | null; readonly errores: ErroresDeFila | null } {
  const tiempo = f.escrita.tiempo === undefined ? null : leerLaDuracionDelCardio(f.escrita.tiempo);
  if (tiempo && !tiempo.ok) return { serie: null, errores: { tiempo: tiempo.error } };
  // El esfuerzo se lee como en las demás; la carga de esta lectura no se usa.
  const esfuerzo = leerFila({ ...f.escrita, carga: '0', repeticiones: '' }, f.setIndex, f.unidad, f.notacion);
  if (!esfuerzo.ok) return { serie: null, errores: esfuerzo.errores };
  const durationSeconds = tiempo ? tiempo.segundos : antes.durationSeconds;
  const rir = esfuerzo.serie.rir;
  if (durationSeconds === antes.durationSeconds && rir === antes.rir) return { serie: antes, errores: null };
  const fieldOrigins = origenesAlReescribir({ ...antes, rir }, antes);
  const { fieldOrigins: _anteriores, ...resto } = antes;
  return { serie: { ...resto, rir, recordedAs: 'TYPED', durationSeconds, ...(fieldOrigins ? { fieldOrigins } : {}) }, errores: null };
}

/**
 * DL-199 · lo que viaja de un cardio: lo registrado tal cual si no cambió; si no, la serie con la duración escrita (sin
 * carga, repeticiones ni RIR, como `serieDelCardio`) o el resumen escrito. Uno sin registro y sin nada escrito no viaja;
 * uno registrado y vaciado no se borra en silencio: es un error en su campo.
 */
function ejercicioDelCardio(ej: EjercicioEnCorreccion, c: CardioEnCorreccion): { readonly ejercicio: EjercicioRegistradoEntrada | null } | { readonly error: string } {
  const base = { prescriptionId: ej.prescriptionId, performedExerciseVersionId: ej.performedExerciseVersionId };
  const texto = c.texto.trim();
  if (c.forma === 'resumen') {
    if (texto === '') return { error: T.resumenVaciado };
    return { ejercicio: { ...base, executionSummary: { description: texto } } };
  }
  if (texto === '') return c.antes ? { error: T.cardioVaciado } : { ejercicio: null };
  const leida = leerLaDuracionDelCardio(texto);
  if (!leida.ok) return { error: leida.error };
  if (c.antes && c.antes.durationSeconds === leida.segundos) return { ejercicio: { ...base, sets: [c.antes] } };
  return { ejercicio: { ...base, sets: [serieDelCardio(c.setIndex, leida.segundos)] } };
}

/** El registro corregido que describe el estado, o lo que falta para poder registrarlo. No mira el motivo. */
export function construirCorreccion(e: EstadoDeCorreccion): ConstruccionDeLaCorreccion {
  const reason = e.comentario.trim() || null;
  if (e.condicion === 'NOT_COMPLETED') return { ok: true, correction: { granularity: null, sessionCondition: e.condicion, reason, exercises: [], sessionSummary: null } };
  const errores = new Map<string, ErroresDeFila>();
  if (e.forma === 'EXERCISE_OR_SESSION') {
    const exercises: EjercicioRegistradoEntrada[] = e.ejercicios
      .filter((ej) => (ej.resumen ?? '').trim() !== '')
      .map((ej) => ({ prescriptionId: ej.prescriptionId, performedExerciseVersionId: ej.performedExerciseVersionId, executionSummary: { description: (ej.resumen ?? '').trim() } }));
    const sessionSummary = e.resumenDeSesion.trim() ? { description: e.resumenDeSesion.trim() } : null;
    if (exercises.length === 0 && !sessionSummary) return { ok: false, mensaje: T.sinNada, errores };
    return { ok: true, correction: { granularity: 'EXERCISE_OR_SESSION', sessionCondition: e.condicion, reason, exercises, sessionSummary } };
  }
  const exercises: EjercicioRegistradoEntrada[] = [];
  for (const ej of e.ejercicios) {
    if (ej.cardio) {
      const r = ejercicioDelCardio(ej, ej.cardio);
      if ('error' in r) errores.set(claveDeFila(ej.prescriptionId, ej.cardio.setIndex), { fila: r.error });
      else if (r.ejercicio) exercises.push(r.ejercicio);
      continue;
    }
    const sets: SerieEjecutadaApi[] = [];
    for (const f of ej.filas) {
      const { serie, errores: deLaFila } = serieDeLaFila(f);
      if (deLaFila) errores.set(claveDeFila(ej.prescriptionId, f.setIndex), deLaFila);
      if (serie) sets.push(serie);
    }
    // Un ejercicio sin ninguna serie no viaja: no hay un ejercicio por serie vacío (SET_REQUIRED).
    if (sets.length > 0) exercises.push({ prescriptionId: ej.prescriptionId, performedExerciseVersionId: ej.performedExerciseVersionId, sets: sets.sort((a, b) => a.setIndex - b.setIndex) });
  }
  if (errores.size > 0) return { ok: false, mensaje: T.revisaLasSeries, errores };
  const resumen = e.sinDatosAntes ? e.resumenDeSesion.trim() : '';
  if (exercises.length > 0 && resumen) return { ok: false, mensaje: T.seriesYResumen, errores };
  // Desde «No pude realizarla» se puede contar cómo fue, sin series: el resumen es de la sesión entera.
  if (exercises.length === 0 && resumen) return { ok: true, correction: { granularity: 'EXERCISE_OR_SESSION', sessionCondition: e.condicion, reason, exercises: [], sessionSummary: { description: resumen } } };
  if (exercises.length === 0) return { ok: false, mensaje: T.sinNingunaSerie, errores };
  return { ok: true, correction: { granularity: 'SET', sessionCondition: e.condicion, reason, exercises, sessionSummary: null } };
}

/** El motivo de la corrección: el del toque, o el escrito con «Otro motivo». `null` si todavía no hay. */
export function motivoDeLaCorreccion(e: Pick<EstadoDeCorreccion, 'motivo' | 'otroMotivo'>): string | null {
  if (e.motivo === null) return null;
  if (e.motivo === 'otro') return e.otroMotivo.trim() || null;
  return T.motivos[e.motivo];
}

export type PedidoDeCorreccion = { readonly ok: true; readonly reason: string; readonly correction: RegistroCorregido } | { readonly ok: false; readonly mensaje: string; readonly errores: ReadonlyMap<string, ErroresDeFila> };

/** El pedido para API-TRN-20: el registro corregido, que cambie algo, y el motivo. */
export function pedidoDeCorreccion(e: EstadoDeCorreccion, base: RegistroDeEjecucion): PedidoDeCorreccion {
  const c = construirCorreccion(e);
  if (!c.ok) return c;
  // Corregir exige un cambio: una corrección igual a lo que rige no rectifica nada (B10-06:879-884).
  if (canonico(c.correction) === canonico(registroComoEntrada(base))) return { ok: false, mensaje: T.sinCambios, errores: new Map() };
  const reason = motivoDeLaCorreccion(e);
  if (!reason) return { ok: false, mensaje: T.faltaElMotivo, errores: new Map() };
  return { ok: true, reason, correction: c.correction };
}

// ─── Qué cambia ─────────────────────────────────────────────────────────────────────────────────

/** «58 kg · 8 reps · RIR 2»: una serie en una línea corta. Lo que no se anotó no se nombra. DL-192: «RPE 8» en RPE. */
export function textoCortoDeSerie(s: Pick<SerieEjecutadaApi, 'load' | 'completedRepetitions' | 'rir'> & Partial<Pick<SerieEjecutadaApi, 'durationSeconds'>>, notacion: NotacionDelEsfuerzo = 'RIR', comoSeDiceElTiempo: (segundos: number) => string = textoDeTiempo): string {
  // DL-199: la serie de un cardio no tiene carga ni repeticiones: se dice cuánto duró («15:00»).
  if (!s.load && s.completedRepetitions === null && s.durationSeconds) return comoSeDiceElTiempo(s.durationSeconds);
  const partes = [s.load ? cantidad(s.load.value, s.load.unit) : null, s.completedRepetitions === null ? null : `${numero(s.completedRepetitions, 0)} ${COPY_ENTRENAMIENTO.reps.toLowerCase()}`, s.rir === null ? null : esfuerzoEnLaFrase(s.rir, notacion)];
  return partes.filter((p): p is string => p !== null).join(' · ');
}

/**
 * Lo que cambia entre lo que rige y la corrección, en frases: «Cambia la serie 1 de Sentadilla: 58 kg · 8 reps → 60 kg ·
 * 8 reps», «Se suma la serie 2 de Press de banca (45 kg · 9 reps)», «Se quita la serie 3 de Sentadilla (55 kg · 3
 * reps)», «Cómo resultó: Realizada → Realizada con desvío». Con esto se cuenta cuántos cambios hay y se muestran antes de
 * registrar; lo que se quita se puede deshacer hasta entonces.
 */
export function cambiosEntre(antes: RegistroCorregido, despues: RegistroCorregido, nombreDe: (prescriptionId: string) => string, notacion: NotacionDelEsfuerzo = 'RIR'): string[] {
  const textoCorto = (s: SerieEjecutadaApi) => textoCortoDeSerie(s, notacion);
  // DL-199: en un cardio cambia cuánto duró, no la carga ni las repeticiones.
  const mismaSerie = (a: SerieEjecutadaApi, b: SerieEjecutadaApi) => mismosValores(a, b) && (a.load !== null || a.completedRepetitions !== null || (a.durationSeconds ?? null) === (b.durationSeconds ?? null));
  const cambios: string[] = [];
  if (antes.sessionCondition !== despues.sessionCondition) {
    // Con las palabras de las opciones que eligió la persona: «No pude realizarla», no la etiqueta del registro.
    const condicion = (valor: Condicion) => CONDICIONES.find((o) => o.valor === valor)?.texto ?? valor;
    cambios.push(`Cómo resultó: ${condicion(antes.sessionCondition)} → ${condicion(despues.sessionCondition)}`);
  }
  if ((antes.reason ?? '') !== (despues.reason ?? '')) cambios.push(despues.reason ? `Comentario de la sesión: «${despues.reason}»` : 'Se quita el comentario de la sesión');
  const series = (r: RegistroCorregido, id: string) => {
    const e = r.exercises.find((x) => x.prescriptionId === id);
    return e && 'sets' in e ? e.sets : [];
  };
  const resumen = (r: RegistroCorregido, id: string) => {
    const e = r.exercises.find((x) => x.prescriptionId === id);
    return e && 'executionSummary' in e ? e.executionSummary.description : null;
  };
  const ids = [...new Set([...antes.exercises, ...despues.exercises].map((e) => e.prescriptionId))];
  for (const id of ids) {
    const nombre = nombreDe(id);
    const [a, d] = [series(antes, id), series(despues, id)];
    const indices = [...new Set([...a, ...d].map((s) => s.setIndex))].sort((x, y) => x - y);
    for (const i of indices) {
      const [sa, sd] = [a.find((s) => s.setIndex === i), d.find((s) => s.setIndex === i)];
      if (sa && !sd) cambios.push(`Se quita la serie ${i} de ${nombre} (${textoCorto(sa)})`);
      else if (!sa && sd) cambios.push(`Se suma la serie ${i} de ${nombre}${sd.recordedAs === 'AS_PLANNED' ? `, ${T.comoElPlan}` : ''} (${textoCorto(sd)})`);
      else if (sa && sd && !mismaSerie(sa, sd)) cambios.push(`Cambia la serie ${i} de ${nombre}: ${textoCorto(sa)} → ${textoCorto(sd)}`);
    }
    const [ra, rd] = [resumen(antes, id), resumen(despues, id)];
    if (ra !== rd) cambios.push(ra === null ? `${nombre}: se suma un resumen` : rd === null ? `${nombre}: se quita el resumen` : `${nombre}: cambia el resumen`);
  }
  const [sa, sd] = [antes.sessionSummary?.description ?? null, despues.sessionSummary?.description ?? null];
  if (sa !== sd) cambios.push(sa === null ? 'Se suma un resumen de la sesión' : sd === null ? 'Se quita el resumen de la sesión' : 'Cambia el resumen de la sesión');
  return cambios;
}

/** Los cambios del estado frente a lo que rige; vacío si todavía no se puede armar el registro. */
export function cambiosDelEstado(e: EstadoDeCorreccion, base: RegistroDeEjecucion, nombreDe: (prescriptionId: string) => string): string[] {
  const c = construirCorreccion(e);
  return c.ok ? cambiosEntre(registroComoEntrada(base), c.correction, nombreDe, e.notacion) : [];
}

/** Si hay algo para preguntar antes de salir: un cambio en lo registrado, o un motivo escrito. */
export function hayAlgoSinGuardar(e: EstadoDeCorreccion, inicial: EstadoDeCorreccion): boolean {
  return canonico({ ...e, motivo: null, otroMotivo: '' }) !== canonico({ ...inicial, motivo: null, otroMotivo: '' }) || e.otroMotivo.trim() !== '';
}

/** Si lo que rige cambió entre dos lecturas de la ejecución (otra corrección, por ejemplo la del profesional). */
export function cambioLoQueRige(antes: Pick<EjecucionDeEntrenamiento, 'effectiveView' | 'corrections'>, ahora: Pick<EjecucionDeEntrenamiento, 'effectiveView' | 'corrections'>): boolean {
  return canonico(antes.effectiveView) !== canonico(ahora.effectiveView) || antes.corrections.length !== ahora.corrections.length;
}

// ─── Para dibujar ───────────────────────────────────────────────────────────────────────────────

/**
 * Cómo está una fila frente a lo que rige: igual, cambiada, quitada (una registrada destildada), sumada (una sin registro
 * con algo escrito o tildada) o vacía (una sin registro que no se suma: sin tildar, o destildada).
 */
export type EstadoDeLaFila = 'igual' | 'cambiada' | 'quitada' | 'sumada' | 'vacia';

export function estadoDeLaFila(f: FilaEnCorreccion): EstadoDeLaFila {
  if (f.origen !== 'registrada') return !f.quitada && (f.tildada || hayAlgoEscrito(f.escrita)) ? 'sumada' : 'vacia';
  if (f.quitada) return 'quitada';
  // Lo que no cambió vuelve tal cual: es la misma serie.
  return f.antes !== null && serieDeLaFila(f).serie === f.antes ? 'igual' : 'cambiada';
}

/** Si la casilla de la fila va tildada: lo que viaja en la corrección (lo registrado que queda y lo que se suma). */
export const filaTildada = (f: FilaEnCorreccion): boolean => {
  const estado = estadoDeLaFila(f);
  return estado !== 'quitada' && estado !== 'vacia';
};

/**
 * Si la fila va «como el plan»: una registrada así que no se tocó, o una sin registro tildada sin escribir nada. Las
 * escritas no llevan rótulo.
 */
export function filaComoElPlan(f: FilaEnCorreccion): boolean {
  const estado = estadoDeLaFila(f);
  if (f.origen === 'registrada') return estado === 'igual' && f.antes?.recordedAs === 'AS_PLANNED';
  return estado === 'sumada' && !hayAlgoEscrito(f.escrita);
}

/**
 * Lo que hace tocar la casilla de la fila, o los errores si tildarla no puede sumar nada: una serie sin registro, sin
 * nada escrito y sin un plan que se pueda registrar tal cual (sin objetivo, o con un rango de repeticiones y sin carga).
 */
export function alTocarLaCasilla(f: FilaEnCorreccion): { readonly accion: 'quitar' | 'deshacer' | 'tildar' } | { readonly errores: ErroresDeFila } {
  if (filaTildada(f)) return { accion: 'quitar' };
  if (f.origen === 'registrada') return { accion: 'deshacer' };
  if (hayAlgoEscrito(f.escrita)) return { accion: 'deshacer' };
  const comoElPlan = serieAlTildar(f.escrita, f.objetivo, f.setIndex, f.unidad, 'WORKING', f.notacion, !f.sinEsfuerzo);
  return comoElPlan.ok ? { accion: 'tildar' } : { errores: comoElPlan.errores };
}

/** La pista de la casilla para el lector de pantalla, según lo que hace tocarla. */
export function pistaDeLaCasilla(f: FilaEnCorreccion): string {
  if (f.origen === 'registrada') return filaTildada(f) ? T.pistaParaQuitar : T.pistaParaDejar;
  return filaTildada(f) ? T.pistaParaNoSumar : T.pistaParaSumar;
}

/** Los errores de una fila en una frase, con el nombre de cada campo: van debajo de la fila y en su nombre accesible. */
export function textoDeLosErrores(errores: ErroresDeFila | undefined, notacion: NotacionDelEsfuerzo = 'RIR'): string | null {
  if (!errores) return null;
  const nombre = { carga: COPY_ENTRENAMIENTO.carga, repeticiones: 'Repeticiones', rir: rotuloDelEsfuerzo(notacion) } as const;
  const partes = [errores.fila ?? null, ...(['carga', 'repeticiones', 'rir'] as const).map((c) => (errores[c] ? `${nombre[c]}: ${errores[c]}` : null))];
  const texto = partes.filter((p): p is string => p !== null).join(' ');
  return texto || null;
}

/** El ancho de la casilla al final de cada fila, en dp: el mismo de la sesión, con su área de toque de 44. */
export const ANCHO_DE_LA_CASILLA_EN_LA_CORRECCION = ANCHO_DE_LA_CASILLA;
const COLUMNA_SERIE = 44;
const SEPARACION = 6;
const CELDA_MINIMA = 56;

/**
 * Tabla o tarjetas, como en la sesión: con la letra grande, o si tres celdas no entran junto al número y a la casilla,
 * cada serie pasa a una tarjeta con sus tres campos. Las celdas de la corrección llevan solo números.
 */
export function disposicionDeLaCorreccion(ancho: number, escalaDeLetra: number): 'tabla' | 'tarjetas' {
  const escala = Math.max(1, escalaDeLetra);
  if (escala >= 1.6) return 'tarjetas';
  const celda = (ancho - COLUMNA_SERIE * escala - ANCHO_DE_LA_CASILLA_EN_LA_CORRECCION - 4 * SEPARACION) / 3;
  return celda >= CELDA_MINIMA * escala ? 'tabla' : 'tarjetas';
}
