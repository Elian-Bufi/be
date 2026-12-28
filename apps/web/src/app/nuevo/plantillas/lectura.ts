/**
 * Cómo se lee una plantilla de entrenamiento en la versión nueva, sin React (`test/nuevo-plantillas.test.mjs`).
 *
 * Una plantilla tuya, una de BE y el plan de una persona llegan con formas distintas. Acá pasan a la misma —semanas,
 * sesiones y ejercicios con lo que se indica— y de esa salen la tapa, la lámina, la sesión en su tiempo y la comparación.
 * - **Una semana a la vez.** Una plantilla puede tener varias fases o microciclos: cada uno es una semana distinta, y sumar
 *   todas sus sesiones contaría lo mismo varias veces. Se mira una, se dice cuál es y se puede elegir otra.
 * - **Las cuentas son las de BE** (`@be/domain`): una serie cuenta 1 en las zonas principales del ejercicio y ½ en las que
 *   acompañan, las aproximaciones no cuentan y la duración es la de `duracionEstimadaDeLaSesion`.
 * - **Lo que no se sabe no es cero.** Un ejercicio sin músculos cargados, uno que no dice cuántas series lleva o una sesión sin
 *   descansos indicados se dicen como lo que falta; no suman nada en silencio.
 */
import {
  cardioDe,
  cardioEnPalabras,
  descansoEnPalabras,
  DIAS_DE_LA_SEMANA,
  distribucionPorMusculo,
  duracionEstimadaDeLaSesion,
  enumerarZonas,
  esPorTiempo,
  ETIQUETA_DE_BASE_DE_CARGA,
  fechasDeLasFases,
  nombreDeLaFase,
  numero,
  PESO_DEL_ROL,
  progresionEnPalabras,
  ROTULOS_DEL_CARDIO,
  SEGUNDOS_POR_REPETICION,
  soloRepeticiones,
  tiempoDeLaSerie,
  type BaseDeCarga,
  type BaseDeRepeticiones,
  type BloqueParaLeer,
  type DistribucionDeLaFase,
  type DuracionEstimadaDeLaSesion,
  type IdDeZonaMuscular,
  type LoQueSeHace,
  type PlanConObjetivos,
  type ContenidoDePlantillaDeBe,
  type PlantillaDeBeApi,
  type PlantillaDeEntrenamiento,
} from '@be/domain';
import { partesParaLeer } from '../../pro/advisees/training/bloques-en-la-lectura';
import { definicionDe } from './definicion-de-be';

// ─── Lo leído ─────────────────────────────────────────────────────────────────────────────────

export interface ZonaDelEjercicio {
  readonly zoneId: string;
  readonly role: 'PRIMARY' | 'SECONDARY';
}
/** Las zonas de cada ejercicio, por su identidad (`exerciseId`): salen de su ficha visual. */
export type ZonasDeLosEjercicios = ReadonlyMap<string, readonly ZonaDelEjercicio[]>;

export interface SerieLeida {
  readonly aproximacion: boolean;
  readonly repeticiones: { readonly min: number; readonly max: number } | null;
  /** Lo que dura, en segundos, si se indica por tiempo (DL-263): va en lugar de las repeticiones. */
  readonly tiempo: number | null;
  readonly rir: number | null;
  /** El descanso que sigue, en segundos; `null` si no está indicado. */
  readonly descanso: number | null;
  /** «20 kg»: la carga de referencia, si se guardó. */
  readonly carga: string | null;
}

export interface EjercicioLeido {
  /** Único dentro de su semana. */
  readonly clave: string;
  readonly exerciseId: string | null;
  readonly nombre: string;
  /** Falso si el ejercicio ya no está en tu catálogo (o, en una de BE, si no se encontró). */
  readonly disponible: boolean;
  readonly series: readonly SerieLeida[];
  /** Cuántas son efectivas (sin las aproximaciones); `null` si no se indicó: todavía no tiene series, o la indicación no lo dice. */
  readonly efectivas: number | null;
  /** Cuántas aproximaciones se arman recién con la carga de cada persona: no están entre las series ni en la cuenta del tiempo. */
  readonly porArmar: number;
  /** «65», si la intensidad se indica en porcentaje de la repetición máxima. */
  readonly porcentajeDelMaximo: number | null;
  /** «3 × 10 · 65 % RM»: la indicación tal como viene escrita, en una de BE. */
  readonly indicacion: string | null;
  /** «30 min · zona 2»: lo que se indica de un cardio, que no tiene series. */
  readonly cardio: string | null;
  /** Los minutos de un cardio, si los dice. */
  readonly minutosDeCardio: number | null;
  /** Las repeticiones son de cada lado: «10 por lado». */
  readonly porLado: boolean;
  /** Lo demás que se indicó, con su rótulo: «Tiempo: 30 s», de una plancha. */
  readonly aparte: readonly string[];
  readonly nota: string | null;
}

/** Los ejercicios como se hacen: uno suelto, o los de un bloque juntos. */
export interface ParteDeLaSesion {
  readonly bloque: {
    readonly nombre: string;
    /** «En vueltas · se alternan 2 ejercicios · 3 vueltas». */
    readonly detalle: string | null;
    readonly enVueltas: boolean;
    readonly vueltas: number | null;
    /** El descanso al terminar cada vuelta, en segundos, si se indicó. */
    readonly descanso: number | null;
  } | null;
  readonly ejercicios: readonly EjercicioLeido[];
}

export interface SesionLeida {
  readonly clave: string;
  readonly nombre: string;
  readonly indicaciones: string | null;
  readonly ejercicios: readonly EjercicioLeido[];
  readonly partes: readonly ParteDeLaSesion[];
  /** Cuánto dura, con la cuenta de BE; `null` si lo indicado no alcanza para estimarla. */
  readonly duracion: DuracionEstimadaDeLaSesion | null;
}

export interface SemanaLeida {
  readonly clave: string;
  readonly nombre: string;
  readonly proposito: string | null;
  /** Cuántas semanas dura, si la plantilla lo dice. */
  readonly semanas: number | null;
  /** «Lineal: +2,5 kg por semana», si la plantilla dice cómo avanza. */
  readonly progresion: string | null;
  /** Cuántos días de la semana ocupa, si el plan tiene los días puestos; si no, uno por sesión. */
  readonly dias: number | null;
  /** Todas las de una semana: en el plan de una persona, la que hace dos días está dos veces. */
  readonly sesiones: readonly SesionLeida[];
}

export interface PlantillaLeida {
  readonly de: 'BE' | 'TUYA';
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly semanas: readonly SemanaLeida[];
}

/** Lo que se hace en una serie: repeticiones o tiempo, una de las dos. */
function loIndicadoEn(indicado: LoQueSeHace | null | undefined): Pick<SerieLeida, 'repeticiones' | 'tiempo'> {
  const r = soloRepeticiones(indicado);
  return {
    repeticiones: !r ? null : 'value' in r ? { min: r.value, max: r.value } : { min: r.min, max: r.max },
    tiempo: esPorTiempo(indicado) ? indicado.seconds : null,
  };
}

type SesionDeLaPlantilla = NonNullable<PlantillaDeEntrenamiento['structure']['blocks'][number]['sessions']>[number];
type SesionDelPlan = PlanConObjetivos['blocks'][number]['sessions'][number];

const cargaEnTexto = (c: { readonly value: number; readonly unit: string } | null | undefined): string | null => (c ? `${numero(c.value)} ${c.unit}` : null);

interface LoDemas {
  readonly professionalParameters?: readonly { readonly label: string; readonly value: string | number; readonly unit?: string | null }[] | null;
  readonly loadBasis?: BaseDeCarga | null;
  readonly repetitionBasis?: BaseDeRepeticiones | null;
}
const DEL_CARDIO: readonly string[] = Object.values(ROTULOS_DEL_CARDIO);
/** Lo que se indicó aparte de las series. De un cardio, su duración, su distancia y su intensidad ya están dichas. */
function loDemas(p: LoDemas, esCardio: boolean, series: readonly SerieLeida[]): Pick<EjercicioLeido, 'porLado' | 'aparte'> {
  const parametros = (p.professionalParameters ?? []).filter((q) => !esCardio || !DEL_CARDIO.includes(q.label));
  return {
    porLado: p.repetitionBasis === 'PER_SIDE',
    aparte: [
      ...parametros.map((q) => `${q.label}: ${typeof q.value === 'number' ? numero(q.value) : q.value}${q.unit ? `\u00a0${q.unit}` : ''}`),
      ...(p.loadBasis && series.some((s) => s.carga !== null) ? [`La carga: ${ETIQUETA_DE_BASE_DE_CARGA[p.loadBasis]}`] : []),
    ],
  };
}

/** Las que no son de aproximación. Un cardio no lleva; de uno al que todavía no se le pusieron series no se sabe cuántas: `null`, nunca cero. */
const cuantasEfectivas = (series: readonly SerieLeida[], esCardio: boolean): number | null => (esCardio ? 0 : series.length === 0 ? null : series.filter((x) => !x.aproximacion).length);

/**
 * Cuánto dura una sesión, si lo indicado alcanza para decirlo: algún descanso, o un cardio con minutos. Con las repeticiones
 * solas, la cuenta saldría mucho más corta de lo que la sesión es.
 */
function duracionDe(s: Pick<SesionLeida, 'ejercicios' | 'partes'>, indicada: Parameters<typeof duracionEstimadaDeLaSesion>[0]): DuracionEstimadaDeLaSesion | null {
  const alcanza = s.ejercicios.some((e) => (e.minutosDeCardio ?? 0) > 0 || e.series.some((x) => x.descanso !== null)) || s.partes.some((p) => p.bloque !== null && p.bloque.descanso !== null);
  return alcanza ? duracionEstimadaDeLaSesion(indicada) : null;
}

/** Las partes de una sesión, con la misma regla que el editor y la aplicación (`partesDeLaSesion`). */
function enPartes(prescripciones: readonly { readonly exerciseGroupId?: string | null }[], bloques: readonly BloqueParaLeer[] | null | undefined, ejercicios: readonly EjercicioLeido[]): ParteDeLaSesion[] {
  const conLugar = prescripciones.map((p, order) => ({ order, exerciseGroupId: p.exerciseGroupId ?? null }));
  return partesParaLeer({ prescriptions: conLugar, exerciseGroups: bloques ?? [] }).map((p) => {
    if (p.tipo === 'suelto') return { bloque: null, ejercicios: [ejercicios[p.ejercicio.order]] };
    const { groupId, nombre } = p.encabezado;
    // Uno al que no le pusiste nombre se llama como su tipo, y el detalle empieza diciéndolo otra vez.
    const detalle = p.encabezado.detalle?.startsWith(`${nombre} · `) ? p.encabezado.detalle.slice(nombre.length + 3) : p.encabezado.detalle;
    const guardado = bloques?.find((b) => b.groupId === groupId);
    const enVueltas = guardado?.kind === 'ROUNDS';
    return { bloque: { nombre, detalle, enVueltas, vueltas: enVueltas ? (guardado.rounds ?? null) : null, descanso: enVueltas ? (guardado.restAfterRoundSeconds ?? null) : null }, ejercicios: p.ejercicios.map((x) => ejercicios[x.order]) };
  });
}

const SIN_NADA_POR_ARMAR: ReadonlyMap<string, number> = new Map();

/** Una sesión de una plantilla tuya: lo que la serie no dice lo hereda del ejercicio. `porArmar`: cuántas aproximaciones calcula BE de cada uno. */
export function leerSesion(s: SesionDeLaPlantilla, clave: string, delCatalogo: PlantillaDeEntrenamiento['exercises'], porArmar = SIN_NADA_POR_ARMAR): SesionLeida {
  const ejercicios = s.prescriptions.map((p, i): EjercicioLeido => {
    const e = delCatalogo[p.exerciseVersionId];
    const cardio = cardioDe(p);
    const rirDeTodo = p.intensity?.criterion === 'RIR' ? p.intensity.target.value : null;
    const series: SerieLeida[] = cardio
      ? []
      : p.sets.map((x) => {
          const aproximacion = x.setKind === 'WARM_UP';
          return {
            aproximacion,
            ...loIndicadoEn(x.repetitions),
            rir: aproximacion ? null : (x.rir ?? rirDeTodo),
            descanso: x.restSeconds === undefined ? (p.restSeconds ?? null) : x.restSeconds,
            carga: cargaEnTexto(x.suggestedLoad === undefined ? p.suggestedLoad : x.suggestedLoad),
          };
        });
    return {
      clave: `${clave}-${i}`,
      exerciseId: e?.exerciseId ?? null,
      nombre: e?.exerciseName ?? 'Ejercicio que ya no está',
      disponible: e?.available ?? false,
      series,
      efectivas: cuantasEfectivas(series, cardio !== null),
      porArmar: cardio || series.some((x) => x.aproximacion) ? 0 : (porArmar.get(p.prescriptionId ?? '') ?? 0),
      porcentajeDelMaximo: p.intensity?.criterion === 'PERCENT_RM' ? p.intensity.target.value : null,
      indicacion: null,
      cardio: cardio ? cardioEnPalabras(cardio) : null,
      minutosDeCardio: cardio?.duracionMinutos ?? null,
      ...loDemas(p, cardio !== null, series),
      nota: p.note?.trim() || null,
    };
  });
  const partes = enPartes(s.prescriptions, s.exerciseGroups, ejercicios);
  return { clave, nombre: s.label, indicaciones: s.instructions?.trim() || null, ejercicios, partes, duracion: duracionDe({ ejercicios, partes }, s) };
}

/** Una sesión del plan de una persona: la API ya resolvió qué hereda cada serie (`target`). */
function leerSesionDelPlan(s: SesionDelPlan, clave: string): SesionLeida {
  const ejercicios = s.prescriptions.map((p, i): EjercicioLeido => {
    const cardio = cardioDe(p);
    const series: SerieLeida[] = cardio
      ? []
      : p.sets.map((x) => ({
          aproximacion: x.setKind === 'WARM_UP',
          ...loIndicadoEn(x.target.repetitions),
          rir: x.setKind === 'WARM_UP' ? null : x.target.rir,
          descanso: x.target.restSeconds,
          carga: cargaEnTexto(x.target.suggestedLoad),
        }));
    return {
      clave: `${clave}-${i}`,
      exerciseId: p.exerciseId,
      nombre: p.exerciseName,
      disponible: true,
      series,
      efectivas: cuantasEfectivas(series, cardio !== null),
      porArmar: 0,
      porcentajeDelMaximo: p.intensity?.criterion === 'PERCENT_RM' ? p.intensity.target.value : null,
      indicacion: null,
      cardio: cardio ? cardioEnPalabras(cardio) : null,
      minutosDeCardio: cardio?.duracionMinutos ?? null,
      ...loDemas(p, cardio !== null, series),
      nota: p.note?.trim() || null,
    };
  });
  const partes = enPartes(s.prescriptions, s.exerciseGroups, ejercicios);
  return { clave, nombre: s.label, indicaciones: s.instructions?.trim() || null, ejercicios, partes, duracion: duracionDe({ ejercicios, partes }, s) };
}

/** Una plantilla tuya. Cada fase es una semana; si se organiza en microciclos, cada microciclo lo es. */
export function leerPlantilla(p: Pick<PlantillaDeEntrenamiento, 'name' | 'description' | 'structure' | 'exercises' | 'planning'>): PlantillaLeida {
  const porArmar = new Map((p.planning?.warmUps ?? []).flatMap((w) => (w.mode === 'FROM_WORKING_LOAD' ? [[w.prescriptionId, w.workingLoadShares.length] as const] : [])));
  const semanas = p.structure.blocks.flatMap((b, i): SemanaLeida[] => {
    const nombre = nombreDeLaFase(b.label, i);
    const deLaFase = p.planning?.phases.find((f) => f.blockId === b.blockId)?.weeks ?? null;
    const progresion = p.planning?.progressions?.flatMap((x) => (x.blockId === b.blockId ? [progresionEnPalabras(x, 'kg')] : [])).join(' · ') || null;
    const microciclos = b.microcycles ?? [];
    if (microciclos.length === 0) {
      return [{ clave: `f${i}`, nombre, proposito: b.purpose?.trim() || null, semanas: deLaFase, progresion, dias: null, sesiones: (b.sessions ?? []).map((s, j) => leerSesion(s, `f${i}-s${j}`, p.exercises, porArmar)) }];
    }
    return microciclos.map((m, k) => ({
      clave: `f${i}-m${k}`,
      nombre: `${nombre} · ${m.label}`,
      proposito: m.purpose?.trim() || b.purpose?.trim() || null,
      semanas: null,
      progresion,
      dias: null,
      sesiones: m.sessions.map((s, j) => leerSesion(s, `f${i}-m${k}-s${j}`, p.exercises, porArmar)),
    }));
  });
  return { de: 'TUYA', nombre: p.name, descripcion: p.description?.trim() || null, semanas };
}

/**
 * El plan vigente de una persona, para ponerlo al lado de una plantilla. Los días salen de su agenda, si los tiene puestos: una
 * sesión que hace lunes y jueves va dos veces en su semana, con sus series y su tiempo, y una sin día, una vez (como en
 * `distribucionPorMusculo`).
 */
export function leerPlan(p: Pick<PlanConObjetivos, 'blocks' | 'agenda' | 'planning'>): PlantillaLeida {
  const susDias = (s: SesionDelPlan): number[] => [...new Set((p.agenda?.sessions ?? []).filter((x) => x.sessionId === s.sessionId).flatMap((x) => x.weekdays))].map((d) => DIAS_DE_LA_SEMANA.indexOf(d));
  const dias = (sesiones: readonly SesionDelPlan[]): number | null => new Set(sesiones.flatMap(susDias)).size || null;
  const enLaSemana = (sesiones: readonly SesionDelPlan[], de: string): SesionLeida[] =>
    sesiones
      .flatMap((s, j) => {
        const puestos = susDias(s);
        return (puestos.length > 0 ? puestos : [SIN_DIA]).map((dia, v) => ({ dia, sesion: leerSesionDelPlan(s, `${de}-s${j}${v > 0 ? `v${v}` : ''}`) }));
      })
      .sort((a, b) => a.dia - b.dia)
      .map((x) => x.sesion);
  const semanas = p.blocks.flatMap((b, i): SemanaLeida[] => {
    const nombre = nombreDeLaFase(b.label, i);
    if (b.microcycles.length === 0) {
      return [{ clave: `f${i}`, nombre, proposito: b.purpose, semanas: p.planning?.phases.find((f) => f.blockId === b.blockId)?.weeks ?? null, progresion: null, dias: dias(b.sessions), sesiones: enLaSemana(b.sessions, `f${i}`) }];
    }
    return b.microcycles.map((m, k) => ({ clave: `f${i}-m${k}`, nombre: `${nombre} · ${m.label}`, proposito: m.purpose, semanas: null, progresion: null, dias: dias(m.sessions), sesiones: enLaSemana(m.sessions, `f${i}-m${k}`) }));
  });
  return { de: 'TUYA', nombre: '', descripcion: null, semanas };
}
/** Las que no tienen día van al final, en su orden. */
const SIN_DIA = DIAS_DE_LA_SEMANA.length;

/** En qué fase del plan está hoy, si sus fechas lo dicen; si no, la primera con sesiones. */
export function semanaDeHoy(p: Pick<PlanConObjetivos, 'blocks' | 'planning'>, leido: PlantillaLeida, hoy: string): SemanaLeida | null {
  const cual = fechasDeLasFases(p.planning, p.blocks).findIndex((f) => f !== null && f.desde <= hoy && hoy <= f.hasta);
  return (cual >= 0 ? leido.semanas.find((s) => s.clave === `f${cual}` || s.clave.startsWith(`f${cual}-`)) : undefined) ?? semanaDeLaTapa(leido);
}

/**
 * Lo que dice la indicación de una plantilla de BE («3 × 10 · 65 % RM», «3 × 8–10»): cuántas series y cuántas repeticiones.
 * Si no empieza así, no se sabe cuántas series son: `null`, nunca cero.
 */
export function seriesDeLaIndicacion(texto: string): { readonly series: number; readonly repeticiones: { readonly min: number; readonly max: number } | null } | null {
  const m = /^(\d{1,2})\s*×\s*(\d{1,3})(?:\s*–\s*(\d{1,3}))?/.exec(texto.trim());
  if (!m) return null;
  const min = Number(m[2]);
  return { series: Number(m[1]), repeticiones: { min, max: m[3] ? Number(m[3]) : min } };
}

/**
 * Una plantilla de BE. Los descansos y las aproximaciones salen de su definición; si Administración la cambió, no se saben y no se
 * inventan. Del lado de Administración sí se saben: están en su contenido.
 */
export function leerPlantillaDeBe(t: PlantillaDeBeApi, contenido: ContenidoDePlantillaDeBe | null = null): PlantillaLeida {
  const definicion = definicionDe(t);
  return {
    de: 'BE',
    nombre: t.name,
    descripcion: t.description?.trim() || null,
    semanas: t.phases.map((f, i) => ({
      clave: `f${i}`,
      nombre: f.name,
      proposito: f.purpose?.trim() || null,
      semanas: f.weeks,
      progresion: f.progression?.trim() || null,
      dias: null,
      sesiones: f.sessions.map((s, j): SesionLeida => {
        const ejercicios = s.exercises.map((e, k): EjercicioLeido => {
          const dicho = seriesDeLaIndicacion(e.prescription);
          const dado = contenido?.phases[i]?.sessions[j]?.exercises[k];
          const definido = dado ? { descanso: dado.restSeconds, aproximaciones: dado.warmUpSets } : definicion?.fases[i].sesiones[j].ejercicios[k];
          return {
            clave: `f${i}-s${j}-${k}`,
            exerciseId: e.exerciseId,
            nombre: e.name,
            disponible: e.exerciseId !== null,
            series: dicho ? Array.from({ length: dicho.series }, () => ({ aproximacion: false, repeticiones: dicho.repeticiones, tiempo: null, rir: null, descanso: definido?.descanso ?? null, carga: null })) : [],
            efectivas: dicho ? dicho.series : null,
            porArmar: definido?.aproximaciones ?? 0,
            porcentajeDelMaximo: e.oneRepMaxShare,
            indicacion: e.prescription,
            cardio: null,
            minutosDeCardio: null,
            porLado: false,
            aparte: [],
            nota: null,
          };
        });
        const partes = ejercicios.map((e) => ({ bloque: null, ejercicios: [e] }));
        const indicada = { prescriptions: ejercicios.map((e) => ({ sets: e.series.map((x) => ({ repetitions: x.repeticiones, restSeconds: x.descanso })) })) };
        return { clave: `f${i}-s${j}`, nombre: s.label, indicaciones: null, ejercicios, partes, duracion: duracionDe({ ejercicios, partes }, indicada) };
      }),
    })),
  };
}

/** La semana con la que se presenta una plantilla: la primera que tiene sesiones. */
export const semanaDeLaTapa = (p: PlantillaLeida): SemanaLeida | null => p.semanas.find((s) => s.sesiones.length > 0) ?? p.semanas[0] ?? null;

/** Las identidades de los ejercicios de una plantilla, para pedir sus fichas: cada una una vez. */
export const ejerciciosDe = (plantillas: readonly PlantillaLeida[]): string[] => [
  ...new Set(plantillas.flatMap((p) => p.semanas.flatMap((s) => s.sesiones.flatMap((x) => x.ejercicios.flatMap((e) => (e.exerciseId ? [e.exerciseId] : [])))))),
];

// ─── Qué trabaja ──────────────────────────────────────────────────────────────────────────────

/** Los grupos con los que se lee una semana de un vistazo, de la cabeza a los pies. Entre todos cubren las 17 zonas, una vez cada una. */
export const GRUPOS = [
  { clave: 'hombros', nombre: 'Hombros', zonas: ['deltoides'] },
  { clave: 'pecho', nombre: 'Pecho', zonas: ['pectoral'] },
  { clave: 'espalda', nombre: 'Espalda', zonas: ['trapecio', 'romboides', 'dorsal', 'erectores'] },
  { clave: 'brazos', nombre: 'Brazos', zonas: ['biceps', 'triceps', 'antebrazo'] },
  { clave: 'core', nombre: 'Core', zonas: ['recto-abdominal', 'oblicuos'] },
  { clave: 'gluteos', nombre: 'Glúteos', zonas: ['gluteos'] },
  { clave: 'muslos', nombre: 'Muslos', zonas: ['cuadriceps', 'isquios', 'aductores'] },
  { clave: 'pantorrillas', nombre: 'Pantorrillas', zonas: ['gemelos', 'tibial'] },
] as const satisfies readonly { clave: string; nombre: string; zonas: readonly IdDeZonaMuscular[] }[];
export type Grupo = (typeof GRUPOS)[number];
export type ClaveDeGrupo = Grupo['clave'];

const zonasDelEjercicio = (e: EjercicioLeido, zonas: ZonasDeLosEjercicios): readonly ZonaDelEjercicio[] => (e.exerciseId ? (zonas.get(e.exerciseId) ?? []) : []);

/** Los que no tienen músculos cargados, cada uno una vez: no se sabe qué trabajan. Un cardio no lleva series, y no cuenta. */
export const sinMusculos = (ejercicios: readonly EjercicioLeido[], zonas: ZonasDeLosEjercicios): string[] => [...new Set(ejercicios.filter((e) => !e.cardio && zonasDelEjercicio(e, zonas).length === 0).map((e) => e.nombre.toLowerCase()))];
/** «No se sabe qué trabaja press de banca: no tiene músculos cargados.»; `null` si todos los tienen. */
export function loQueNoSeSabe(sinCargar: readonly string[]): string | null {
  if (sinCargar.length === 0) return null;
  const uno = sinCargar.length === 1;
  return `No se sabe qué ${uno ? 'trabaja' : 'trabajan'} ${enumerarZonas(sinCargar)}: no ${uno ? 'tiene' : 'tienen'} músculos cargados.`;
}

/** Cuánto cuenta una serie de este ejercicio en un grupo: 1 si alguna de sus zonas es principal, ½ si acompaña, 0 si no lo toca. */
export const pesoEnElGrupo = (e: EjercicioLeido, grupo: Grupo, zonas: ZonasDeLosEjercicios): number =>
  Math.max(0, ...zonasDelEjercicio(e, zonas).map((z) => ((grupo.zonas as readonly string[]).includes(z.zoneId) ? PESO_DEL_ROL[z.role] : 0)));

/** Las series de un grupo en una sesión. */
export const seriesDelGrupo = (s: SesionLeida, grupo: Grupo, zonas: ZonasDeLosEjercicios): number => s.ejercicios.reduce((n, e) => n + (e.efectivas ?? 0) * pesoEnElGrupo(e, grupo, zonas), 0);

/** Un grupo, con sus series de cada día de la semana y el total. */
export interface FilaDeLaMatriz {
  readonly clave: ClaveDeGrupo;
  readonly nombre: string;
  readonly porDia: readonly number[];
  /** De esas, cuántas son de ejercicios en los que el grupo solo acompaña: cada una cuenta media. */
  readonly mediasPorDia: readonly number[];
  readonly total: number;
}
export function matrizDeLaSemana(semana: SemanaLeida, zonas: ZonasDeLosEjercicios): FilaDeLaMatriz[] {
  return GRUPOS.map((g) => {
    const porDia = semana.sesiones.map((s) => seriesDelGrupo(s, g, zonas));
    const mediasPorDia = semana.sesiones.map((s) => s.ejercicios.reduce((n, e) => n + (pesoEnElGrupo(e, g, zonas) === PESO_DEL_ROL.SECONDARY ? (e.efectivas ?? 0) : 0), 0));
    return { clave: g.clave, nombre: g.nombre, porDia, mediasPorDia, total: porDia.reduce((a, b) => a + b, 0) };
  });
}

/** Las series por semana de cada una de las 17 zonas: la cuenta del editor (`distribucionPorMusculo`), con cada sesión una vez. */
export function distribucionDeLaSemana(sesiones: readonly SesionLeida[], zonas: ZonasDeLosEjercicios): DistribucionDeLaFase {
  return distribucionPorMusculo(sesiones.map((s) => ({ dias: [], ejercicios: s.ejercicios.filter((e) => !e.cardio).map((e) => ({ zonas: zonasDelEjercicio(e, zonas), seriesEfectivas: e.efectivas ?? 0 })) })));
}

/**
 * Los cuatro niveles del color, con cortes fijos: la misma cantidad de series se pinta igual en todas las plantillas, y se
 * pueden mirar una al lado de la otra. Con el máximo de cada una como techo, una plantilla de poco trabajo se vería igual
 * que una de mucho. No dicen cuánto conviene: solo cuánto hay.
 */
export const CORTES_DE_LA_SEMANA = [5, 10, 15] as const;
export const CORTES_DEL_DIA = [4, 7, 10] as const;
const nivel = (series: number, cortes: readonly number[]): 0 | 1 | 2 | 3 | 4 => (series <= 0 ? 0 : ((1 + cortes.filter((c) => series >= c).length) as 1 | 2 | 3 | 4));
export const nivelDeLaSemana = (series: number) => nivel(series, CORTES_DE_LA_SEMANA);
export const nivelDelDia = (series: number) => nivel(series, CORTES_DEL_DIA);

/** Lo que quiere decir cada color, con sus números, para quien toca la leyenda. */
export const QUE_DICE_EL_COLOR = {
  semana: `En el cuerpo, las series de la semana: menos de ${CORTES_DE_LA_SEMANA[0]}, de ${CORTES_DE_LA_SEMANA[0]} a ${CORTES_DE_LA_SEMANA[1] - 1}, de ${CORTES_DE_LA_SEMANA[1]} a ${CORTES_DE_LA_SEMANA[2] - 1}, y ${CORTES_DE_LA_SEMANA[2]} o más.`,
  dia: `En la tabla, las de ese día: hasta ${CORTES_DEL_DIA[0] - 1}, de ${CORTES_DEL_DIA[0]} a ${CORTES_DEL_DIA[1] - 1}, de ${CORTES_DEL_DIA[1]} a ${CORTES_DEL_DIA[2] - 1}, y ${CORTES_DEL_DIA[2]} o más.`,
  cuenta: 'Una serie cuenta entera en los músculos principales del ejercicio y media en los que acompañan. Las aproximaciones no cuentan.',
  noDice: 'El color dice cuánto hay, no cuánto conviene.',
} as const;

// ─── Cuánto lleva ─────────────────────────────────────────────────────────────────────────────

export interface ResumenDeLaSemana {
  readonly sesiones: number;
  readonly series: number;
  /** Ejercicios que no dicen cuántas series llevan: su cuenta queda afuera de `series`. */
  readonly sinSeries: number;
  readonly ejerciciosDistintos: number;
  /** De la sesión más corta a la más larga, y toda la semana. `null` si alguna no se puede estimar. */
  readonly minutos: { readonly min: number; readonly max: number; readonly total: number } | null;
}

export function resumenDeLaSemana(semana: SemanaLeida): ResumenDeLaSemana {
  const conEjercicios = semana.sesiones.filter((s) => s.ejercicios.length > 0);
  const todos = conEjercicios.flatMap((s) => s.ejercicios);
  const duraciones = conEjercicios.map((s) => s.duracion?.totalMinutos ?? null);
  const enteras = duraciones.filter((m): m is number => m !== null);
  return {
    sesiones: semana.sesiones.length,
    series: todos.reduce((n, e) => n + (e.efectivas ?? 0), 0),
    sinSeries: todos.filter((e) => e.efectivas === null).length,
    ejerciciosDistintos: new Set(todos.map((e) => e.exerciseId ?? e.nombre)).size,
    minutos: enteras.length > 0 && enteras.length === duraciones.length ? { min: Math.min(...enteras), max: Math.max(...enteras), total: enteras.reduce((a, b) => a + b, 0) } : null,
  };
}

// ─── La sesión en su tiempo ───────────────────────────────────────────────────────────────────

/** Cuánto lleva hacer una serie: lo que dura, si es por tiempo; si no, la cuenta de BE, con el punto medio de un rango. Por lado, el doble. Sin ninguna de las dos, no se sabe. */
export const segundosDeLaSerie = (s: SerieLeida, porLado: boolean): number => (s.tiempo ?? (s.repeticiones ? ((s.repeticiones.min + s.repeticiones.max) / 2) * SEGUNDOS_POR_REPETICION : 0)) * (porLado ? 2 : 1);

/** Si dice qué tan cerca del límite va: con repeticiones en reserva o con porcentaje del máximo. */
const diceLaIntensidad = (s: SerieLeida, porcentajeDelMaximo: number | null): boolean => s.rir !== null || porcentajeDelMaximo !== null;

/**
 * El alto con el que se dibuja una serie: qué tan cerca del límite se indica. Con repeticiones en reserva, la que llega a
 * cero es la más alta; con porcentaje del máximo, la más pesada. Sin ninguna de las dos no se sabe: va baja y más suave
 * (`sinIntensidad`), para que no parezca más exigente que una que sí lo dice.
 */
export function altoDeLaSerie(s: SerieLeida, porcentajeDelMaximo: number | null): number {
  if (s.aproximacion) return 0.32;
  if (s.rir !== null) return ALTO_MINIMO + (4 - Math.min(4, Math.max(0, s.rir))) * 0.12;
  if (porcentajeDelMaximo !== null) return ALTO_MINIMO + (Math.min(100, Math.max(50, porcentajeDelMaximo)) - 50) * 0.0096;
  return ALTO_MINIMO;
}
const ALTO_MINIMO = 0.52;

export interface SerieEnElTiempo {
  /** Desde cuándo y cuánto, en segundos desde que empieza la sesión. */
  readonly desde: number;
  readonly segundos: number;
  readonly alto: number;
  readonly aproximacion: boolean;
  /** No se indicó qué tan cerca del límite va: su alto no dice nada. */
  readonly sinIntensidad: boolean;
}
export interface EjercicioEnElTiempo {
  readonly ejercicio: EjercicioLeido;
  /** Cuándo empieza: su primera serie. */
  readonly desde: number;
  /** Lo que lleva, con sus descansos y sin lo que se hace en el medio. */
  readonly segundos: number;
  readonly series: readonly SerieEnElTiempo[];
  /** Qué lugar tiene entre los que se alternan, desde cero; `null` si va solo. */
  readonly turno: number | null;
}
/** Lo que va seguido: un ejercicio, o todos los de un bloque en vueltas. */
export interface TramoDeLaSesion {
  readonly desde: number;
  readonly segundos: number;
  readonly ejercicios: readonly EjercicioEnElTiempo[];
}
export interface SesionEnElTiempo {
  readonly segundos: number;
  readonly tramos: readonly TramoDeLaSesion[];
}

/** Lo que ocupa cada serie, con su descanso. Sin `serie`, un lugar vacío: un ejercicio que todavía no las tiene. */
interface Paso {
  readonly ocupa: number;
  readonly serie: Omit<SerieEnElTiempo, 'desde'> | null;
}
/**
 * Pone una cosa detrás de la otra, en el orden en que se hacen: en un bloque en vueltas, una serie de cada uno por vuelta y, al
 * terminarla, su descanso (`conDescansos`). Si alguno lleva aproximaciones, van antes: las vueltas son las últimas pasadas.
 */
function enOrden(s: SesionLeida, conDescansos: boolean, pasosDe: (e: EjercicioLeido) => readonly Paso[]): SesionEnElTiempo {
  let ahora = 0;
  const poner = (juntos: readonly EjercicioLeido[], vueltas = 0, alTerminarCadaUna = 0): TramoDeLaSesion => {
    const desde = ahora;
    const cadaUno = juntos.map((ejercicio, i) => ({ ejercicio, pasos: pasosDe(ejercicio), turno: juntos.length > 1 ? i : null, empieza: null as number | null, segundos: 0, series: [] as SerieEnElTiempo[] }));
    const pasadas = Math.max(vueltas, ...cadaUno.map((e) => e.pasos.length));
    for (let pasada = 0; pasada < pasadas; pasada += 1) {
      for (const e of cadaUno) {
        const paso = e.pasos[pasada];
        if (!paso) continue;
        e.empieza ??= ahora;
        if (paso.serie) e.series.push({ ...paso.serie, desde: ahora });
        e.segundos += paso.ocupa;
        ahora += paso.ocupa;
      }
      if (pasadas - pasada <= vueltas) ahora += alTerminarCadaUna;
    }
    return { desde, segundos: ahora - desde, ejercicios: cadaUno.map(({ ejercicio, turno, empieza, segundos, series }) => ({ ejercicio, desde: empieza ?? desde, segundos, series, turno })) };
  };
  const tramos = s.partes.flatMap(({ bloque, ejercicios }) => (bloque?.enVueltas ? [conDescansos ? poner(ejercicios, bloque.vueltas ?? 0, bloque.descanso ?? 0) : poner(ejercicios)] : ejercicios.map((e) => poner([e]))));
  return { segundos: ahora, tramos };
}

/** Cómo se dibuja una serie, dure lo que dure. */
const comoSeVe = (x: SerieLeida, e: EjercicioLeido): Omit<SerieEnElTiempo, 'desde' | 'segundos'> => ({
  alto: altoDeLaSerie(x, e.porcentajeDelMaximo),
  aproximacion: x.aproximacion,
  sinIntensidad: !x.aproximacion && !diceLaIntensidad(x, e.porcentajeDelMaximo),
});

/**
 * Una sesión puesta en el tiempo: cada serie con lo que lleva hacerla y, después, su descanso. `null` si no se puede estimar
 * cuánto dura (`duracionDe`): se ven las series, no el tiempo.
 */
export function enSuTiempo(s: SesionLeida): SesionEnElTiempo | null {
  if (!s.duracion) return null;
  return enOrden(s, true, (e) => {
    if (e.cardio) {
      const segundos = (e.minutosDeCardio ?? 0) * 60;
      return segundos > 0 ? [{ ocupa: segundos, serie: { segundos, alto: 0.6, aproximacion: false, sinIntensidad: false } }] : [];
    }
    return e.series.map((x) => {
      const segundos = segundosDeLaSerie(x, e.porLado);
      return { ocupa: segundos + (x.descanso ?? 0), serie: { segundos, ...comoSeVe(x, e) } };
    });
  });
}

/** Las mismas series, parejas y una detrás de la otra: para cuando no hay un tiempo que dibujar. Acá `segundos` es solo el lugar que ocupan. */
export const enFila = (s: SesionLeida): SesionEnElTiempo =>
  enOrden(s, false, (e) => (e.series.length === 0 ? [{ ocupa: 10, serie: null }] : e.series.map((x) => ({ ocupa: 10, serie: { segundos: 6, ...comoSeVe(x, e) } }))));

/** De esas no se sabe cuánto lleva hacerlas; su descanso, si está indicado, sí está en la cuenta. */
const seriesQueNoSuman = (n: number): string => (n === 1 ? 'De 1\u00a0serie sin repeticiones se cuenta solo el descanso.' : `De ${numero(n)}\u00a0series sin repeticiones se cuenta solo el descanso.`);
const FALTAN_LAS_POR_ARMAR = 'Faltan las aproximaciones: se arman con la carga de cada persona.';
const hayPorArmar = (sesiones: readonly SesionLeida[]): boolean => sesiones.some((s) => s.ejercicios.some((e) => e.porArmar > 0));

/** Qué quiere decir el dibujo de las sesiones de una semana: solo lo que en esa semana hay. */
export function queDicenLasBarras(sesiones: readonly SesionLeida[], conTiempo: boolean): string {
  const series = sesiones.flatMap((s) => s.ejercicios.flatMap((e) => e.series.map((x) => comoSeVe(x, e))));
  return [
    `Cada barra es una serie${conTiempo ? '; el aire, el descanso' : ''}${series.some((x) => !x.aproximacion && !x.sinIntensidad) ? '; el alto, qué tan cerca del límite' : ''}.`,
    series.some((x) => x.aproximacion) ? 'Hueca, la aproximación.' : null,
    series.some((x) => x.sinIntensidad) ? 'Más suave, sin intensidad indicada.' : null,
    conTiempo ? null : 'Los descansos no están indicados: no se puede estimar cuánto lleva.',
    hayPorArmar(sesiones) ? FALTAN_LAS_POR_ARMAR : null,
  ]
    .filter(Boolean)
    .join(' ');
}

/** Lo que hace falta saber para leer los minutos de una sesión: cómo van las vueltas y qué quedó afuera de la cuenta. */
export function sobreSuTiempo(s: SesionLeida): string[] {
  const enVueltas = s.partes.flatMap((p) => (p.bloque?.enVueltas ? [{ ...p.bloque, ejercicios: p.ejercicios }] : []));
  const sinDescanso = s.ejercicios.filter((e) => !enVueltas.some((b) => b.ejercicios.includes(e)) && e.series.length > 1 && e.series.every((x) => x.descanso === null)).map((e) => e.nombre.toLowerCase());
  return [
    ...enVueltas.map((b) => `«${b.nombre}» va en vueltas: sus ejercicios se alternan${b.descanso ? `, con ${descansoEnPalabras(b.descanso).replaceAll(' ', '\u00a0')} de descanso al terminar cada una` : ''}.`),
    ...(sinDescanso.length > 0 ? [`Sin descanso indicado: ${enumerarZonas(sinDescanso)}. Su tiempo sale más corto.`] : []),
    ...(s.duracion && s.duracion.seriesSinRepeticiones > 0 ? [seriesQueNoSuman(s.duracion.seriesSinRepeticiones)] : []),
  ];
}
/** Lo que el tiempo de toda una semana deja afuera, en un renglón; `null` si no falta nada. */
export function loQueElTiempoNoCuenta(sesiones: readonly SesionLeida[]): string | null {
  const sinRepeticiones = sesiones.reduce((n, s) => n + (s.duracion?.seriesSinRepeticiones ?? 0), 0);
  return [sinRepeticiones > 0 ? seriesQueNoSuman(sinRepeticiones) : null, hayPorArmar(sesiones) ? FALTAN_LAS_POR_ARMAR : null].filter(Boolean).join(' ') || null;
}

// ─── La planilla ──────────────────────────────────────────────────────────────────────────────

/** «8», «8–12» o, por tiempo, «40 s». */
const repeticionesEnTexto = ({ repeticiones: r, tiempo }: SerieLeida): string | null => (tiempo !== null ? tiempoDeLaSerie(tiempo).replaceAll(' ', '\u00a0') : !r ? null : r.min === r.max ? numero(r.min) : `${numero(r.min)}–${numero(r.max)}`);
const POR_LADO = '\u00a0por\u00a0lado';

/**
 * Lo que se hace de un ejercicio, en pocas palabras: «4 × 6–8» y «RIR 2». Son las series efectivas, con su
 * carga si la tienen; las aproximaciones y el descanso están en la planilla. Lo que cambia de una serie a otra no se resume con un rango: se dice una por una
 * («8-8-6-6», «1 min/40 s») o se dice que cambia. Sin repeticiones, lo que se indicó aparte es lo que hay que hacer («3 series, tiempo 30 s»).
 */
export function loQueSeHace(e: EjercicioLeido): { readonly cuanto: string; readonly como: string | null } | null {
  const escrito = e.cardio ?? e.indicacion;
  if (escrito) {
    const [cuanto, ...como] = escrito.split(' · ');
    return { cuanto, como: como.join(', ').replace('% RM', '% del 1RM') || null };
  }
  const efectivas = e.series.filter((s) => !s.aproximacion);
  if (efectivas.length === 0) return e.series.length > 0 ? { cuanto: cuantos(e.series.length, 'aproximación', 'aproximaciones'), como: null } : null;
  const iguales = (v: readonly (string | null)[]) => v.every((x) => x === v[0]);
  const repeticiones = efectivas.map(repeticionesEnTexto);
  const rires = efectivas.map((s) => (s.rir === null ? null : `RIR ${numero(s.rir)}`));
  const conTiempo = efectivas.some((s) => s.tiempo !== null);
  const unaPorUna = iguales(repeticiones) ? null : repeticiones.every((r) => r !== null && !r.includes('–')) ? repeticiones.join(conTiempo ? '/' : '-') : conTiempo ? 'cada serie, distinta' : 'repeticiones por serie';
  const intensidad = e.porcentajeDelMaximo !== null ? `${numero(e.porcentajeDelMaximo)} % del 1RM` : iguales(rires) ? rires[0] : 'RIR por serie';
  const lado = e.porLado ? POR_LADO : '';
  const cargas = efectivas.map((s) => s.carga);
  const carga = iguales(cargas) ? cargas[0] : 'carga por serie';
  const enVezDeRepeticiones = repeticiones.every((r) => r === null) ? e.aparte.map((a) => a.replace(': ', ' ').toLowerCase()) : [];
  return {
    cuanto: iguales(repeticiones) && repeticiones[0] ? `${numero(efectivas.length)} × ${repeticiones[0]}${lado}` : enSeries(efectivas.length),
    como: [unaPorUna && `${unaPorUna}${lado}`, ...enVezDeRepeticiones, carga, intensidad].filter(Boolean).join(', ') || null,
  };
}

/** Las columnas de la planilla de una sesión: cada número va debajo de la suya, y la que nadie usa no está. Con poco lugar vale el título corto. */
export const COLUMNAS = [
  { clave: 'repeticiones', titulo: 'Repeticiones', corto: 'Reps', enLargo: null },
  { clave: 'rir', titulo: 'RIR', corto: null, enLargo: 'repeticiones en reserva, cuántas más se podrían hacer' },
  { clave: 'maximo', titulo: '% del 1RM', corto: null, enLargo: 'la carga con la que se puede hacer una sola repetición' },
  { clave: 'carga', titulo: 'Carga', corto: null, enLargo: null },
  { clave: 'descanso', titulo: 'Descanso', corto: null, enLargo: null },
] as const;
export type ClaveDeColumna = (typeof COLUMNAS)[number]['clave'];

/**
 * Las series iguales que van seguidas, juntas en una fila. Lo que no se indicó es `null`: se ve una raya, no un cero. Las
 * aproximaciones van juntas aunque cambien de una a otra, y se dicen una por una («3 de aproximación, 8, 5 y 3»); si cambia su
 * descanso, van en filas distintas.
 */
export type FilaDeSeries = { readonly cuantas: number; readonly aproximacion: boolean } & Readonly<Record<ClaveDeColumna, string | null>>;
const vanJuntas = (a: FilaDeSeries, b: FilaDeSeries): boolean =>
  a.aproximacion === b.aproximacion && COLUMNAS.every(({ clave }) => a[clave] === b[clave] || (a.aproximacion && clave !== 'descanso' && a[clave] !== null && b[clave] !== null));
/** «8, 5 y 3», «20, 40 y 60 kg»: lo que tienen todos iguales se dice una vez, y la unidad también. */
function cadaUna(valores: readonly (string | null)[]): string | null {
  const [primero] = valores;
  if (primero === null || valores.every((v) => v === primero)) return primero;
  // «1:30 min» no se parte: el número y su unidad no se separan en los dos puntos.
  const partes = valores.map((v) => /^([\d.,–]+)(?!:)(.*)$/.exec(v ?? ''));
  const cola = partes[0]?.[2];
  return cola !== undefined && partes.every((p) => p?.[2] === cola) ? `${enumerarZonas(partes.map((p) => p![1]))}${cola}` : enumerarZonas(valores.map((v) => v ?? 'sin indicar'));
}
export function filasDeSeries(e: EjercicioLeido): FilaDeSeries[] {
  const grupos: FilaDeSeries[][] = [];
  for (const s of e.series) {
    const repeticiones = repeticionesEnTexto(s);
    const una: FilaDeSeries = {
      cuantas: 1,
      aproximacion: s.aproximacion,
      repeticiones: repeticiones && e.porLado ? `${repeticiones}${POR_LADO}` : repeticiones,
      rir: s.rir === null ? null : numero(s.rir),
      maximo: s.aproximacion || e.porcentajeDelMaximo === null ? null : numero(e.porcentajeDelMaximo),
      carga: s.carga,
      descanso: s.descanso === null ? null : s.descanso === 0 ? 'sin pausa' : descansoEnPalabras(s.descanso),
    };
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && vanJuntas(ultimo[ultimo.length - 1], una)) ultimo.push(una);
    else grupos.push([una]);
  }
  return grupos.map((g) => COLUMNAS.reduce<FilaDeSeries>((fila, { clave }) => ({ ...fila, [clave]: cadaUna(g.map((x) => x[clave])) }), { ...g[0], cuantas: g.length }));
}
export interface Columna {
  readonly clave: ClaveDeColumna;
  readonly titulo: string;
  readonly corto: string | null;
  readonly enLargo: string | null;
}
/** Las que esa sesión usa. La primera se llama como lo que lleva: repeticiones, tiempo o de las dos. */
export function columnasDe(s: SesionLeida): Columna[] {
  const filas = s.ejercicios.flatMap(filasDeSeries);
  const series = s.ejercicios.flatMap((e) => e.series);
  const [conTiempo, conRepeticiones] = [series.some((x) => x.tiempo !== null), series.some((x) => x.repeticiones !== null)];
  return COLUMNAS.filter((c) => filas.some((f) => f[c.clave] !== null)).map((c) =>
    c.clave !== 'repeticiones' || !conTiempo ? c : conRepeticiones ? { ...c, titulo: 'Reps o tiempo', corto: 'Cuánto' } : { ...c, titulo: 'Tiempo', corto: null },
  );
}

const cuantos = (n: number, uno: string, varios: string): string => `${numero(n)}\u00a0${n === 1 ? uno : varios}`;
export const enSesiones = (n: number): string => cuantos(n, 'sesión', 'sesiones');
export const enEjercicios = (n: number): string => cuantos(n, 'ejercicio', 'ejercicios');
export const enSeries = (n: number): string => cuantos(n, 'serie', 'series');
export const enSemanas = (n: number): string => cuantos(n, 'semana', 'semanas');
/** «3 aproximaciones antes, según la carga»: las que BE arma recién con la de cada persona. */
export const enAproximaciones = (n: number): string => `${cuantos(n, 'aproximación', 'aproximaciones')} antes, según la carga`;
/** «27 series»; «más de 27 series» si alguno no dice cuántas lleva. `null` si no hay ninguna que decir: es todo cardio. */
export function cuantasSeries(ejercicios: readonly EjercicioLeido[]): string | null {
  const dichas = ejercicios.reduce((n, e) => n + (e.efectivas ?? 0), 0);
  if (ejercicios.some((e) => e.efectivas === null)) return dichas === 0 ? 'sin series indicadas' : `más de ${enSeries(dichas)}`;
  return dichas === 0 ? null : enSeries(dichas);
}
/** «30 a 43 min», «30 min». El número y su unidad van unidos: al partir el renglón, no se separan. */
const enMinutos = (n: number): string => `${numero(n)}\u00a0min`;
export const rangoDeMinutos = (m: { readonly min: number; readonly max: number }): string => (m.min === m.max ? enMinutos(m.min) : `${numero(m.min)}\u00a0a\u00a0${enMinutos(m.max)}`);
/** «2 h 28 min», «45 min», «2 h». */
export function enHoras(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return [h > 0 ? `${numero(h)}\u00a0h` : null, m > 0 || h === 0 ? enMinutos(m) : null].filter(Boolean).join(' ');
}

/**
 * El renglón de la tapa: «4 sesiones · 47 series · 30 a 43 min». Si su duración no se puede estimar, dice cuántas semanas dura.
 * Con más de una fase, los números son los de la primera: el pie de la lista lo dice, y el detalle muestra las otras.
 */
export function renglonDeLaTapa(p: PlantillaLeida): string {
  const semana = semanaDeLaTapa(p);
  if (!semana || semana.sesiones.length === 0) return 'Todavía sin sesiones';
  const r = resumenDeLaSemana(semana);
  const semanas = p.semanas.reduce<number | null>((n, s) => (n === null || s.semanas === null ? null : n + s.semanas), 0);
  return [
    enSesiones(r.sesiones),
    r.ejerciciosDistintos === 0 ? 'todavía sin ejercicios' : cuantasSeries(semana.sesiones.flatMap((s) => s.ejercicios)),
    r.minutos ? rangoDeMinutos(r.minutos) : null,
    !r.minutos && semanas ? enSemanas(semanas) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Lo mismo que muestran el cuerpo y la tabla de una tapa, en palabras: para el lector de pantalla. */
export function trabajoEnPalabras(semana: SemanaLeida, zonas: ZonasDeLosEjercicios): string {
  const ejercicios = semana.sesiones.flatMap((s) => s.ejercicios);
  const conSeries = ejercicios.filter((e) => !e.cardio);
  if (conSeries.length === 0) return ejercicios.length === 0 ? 'Todavía no tiene ejercicios.' : 'No lleva series: es cardio.';
  if (conSeries.every((e) => zonasDelEjercicio(e, zonas).length === 0)) return 'Sus ejercicios no tienen músculos cargados.';
  const noSeSabe = loQueNoSeSabe(sinMusculos(ejercicios, zonas));
  const matriz = matrizDeLaSemana(semana, zonas);
  const trabajados = matriz.filter((f) => f.total > 0);
  if (trabajados.length === 0) return ['No dice cuántas series lleva.', noSeSabe].filter(Boolean).join(' ');
  const sin = matriz.filter((f) => f.total === 0).map((f) => f.nombre.toLowerCase());
  const lista = trabajados.map((f) => `${f.nombre.toLowerCase()}, ${enSeries(f.total)} por semana en ${cuantos(f.porDia.filter((n) => n > 0).length, 'día', 'días')}`).join('; ');
  return [`Trabaja ${lista}.`, sin.length > 0 ? `${noSeSabe ? 'Sin series contadas' : 'Sin series'}: ${sin.join(', ')}.` : null, noSeSabe].filter(Boolean).join(' ');
}
