/**
 * Sus sesiones, con cada serie al lado de lo que indicaba el plan que regía ese día, para la banda y para el cuerpo. Sin React ni red
 * (`test/nuevo-ficha-general.test.mjs`).
 * - **Lo que vale es el registro vigente:** el corregido, si se corrigió. Lo de calentamiento no cuenta (DL-178).
 * - **Lo que se hizo es lo que cuenta:** si se cambió un ejercicio por otro, sus series y sus músculos son los del que se hizo.
 * - **Kilos y libras no se mezclan,** y entre ejercicios no se suman kilos: con mancuernas, BE no sabe si se anotó una o las dos.
 * - **Lo indicado y lo registrado van uno al lado del otro,** sin restarlos y sin calificar.
 */
import {
  esZonaMuscular,
  numero,
  numerosEfectivos,
  PESO_DEL_ROL,
  registradasEfectivas,
  registroVigente,
  semanasDelPeriodo,
  seriesEfectivas,
  seriesElegidasDeLaSesion,
  valorDeEpleyALaVista,
  type EjecucionDeEntrenamiento,
  type EjercicioEncontrado,
  type Prescripcion,
} from '@be/domain';
import { rangoDe, type DelEjercicio, type Muestra, type Rango } from './mirada';

export type Unidad = 'kg' | 'lb';
export interface Franja {
  readonly min: number;
  readonly max: number;
}
export interface Serie {
  /** Contando solo las que valen: 1, 2, 3. */
  readonly numero: number;
  readonly carga: number | null;
  readonly unidad: Unidad | null;
  readonly reps: number | null;
  readonly rir: number | null;
  readonly repsIndicadas: Franja | null;
}
export interface EjercicioHecho {
  /** El del catálogo; si no se sabe cuál es, el de esa versión. */
  readonly id: string;
  readonly nombre: string;
  readonly series: readonly Serie[];
  /** Cuántas indicaba el plan. */
  readonly indicadas: number;
  readonly rirIndicado: number | null;
  /** La estimación de la serie de más carga de la sesión, solo si BE la calcula para ese ejercicio (DL-171). */
  readonly rm: { readonly valor: number; readonly unidad: Unidad } | null;
}
export type ComoFue = 'hecha' | 'con-cambios' | 'no-realizada';
export interface Sesion {
  readonly id: string;
  readonly dia: string;
  readonly nombre: string;
  readonly como: ComoFue;
  readonly ejercicios: readonly EjercicioHecho[];
}

const COMO_FUE: Readonly<Record<EjecucionDeEntrenamiento['original']['sessionCondition'], ComoFue>> = { COMPLETED: 'hecha', COMPLETED_WITH_DEVIATION: 'con-cambios', NOT_COMPLETED: 'no-realizada' };
const franjaDe = (r: Prescripcion['sets'][number]['repetitions']): Franja | null => (r === null ? null : 'value' in r ? { min: r.value, max: r.value } : { min: r.min, max: r.max });

/** Qué ejercicio del catálogo es cada versión: lo dicen los planes de esas sesiones y, para uno que se cambió, el catálogo. */
function ejercicioDeCadaVersion(ejecuciones: readonly EjecucionDeEntrenamiento[], catalogo: readonly EjercicioEncontrado[]): ReadonlyMap<string, string> {
  const de = new Map(catalogo.map((e) => [e.versionId, e.exerciseId]));
  for (const x of ejecuciones) for (const p of x.plannedSession.prescriptions) de.set(p.exerciseVersionId, p.exerciseId);
  return de;
}

export function sesionesDe(ejecuciones: readonly EjecucionDeEntrenamiento[], catalogo: readonly EjercicioEncontrado[] = []): Sesion[] {
  const porVersion = ejercicioDeCadaVersion(ejecuciones, catalogo);
  const vistas = new Set<string>();
  return ejecuciones
    .filter((x) => x.effectiveView.kind !== 'NOT_RESOLVABLE' && !vistas.has(x.executionId) && vistas.add(x.executionId))
    .map((x): Sesion => {
      const r = registroVigente(x);
      return {
        id: x.executionId,
        dia: x.date,
        nombre: x.plannedSession.label,
        como: COMO_FUE[r.sessionCondition],
        ejercicios: r.exercises.map((e): EjercicioHecho => {
          const p = x.plannedSession.prescriptions.find((q) => q.prescriptionId === e.prescriptionId);
          const id = porVersion.get(e.performedExerciseVersionId) ?? e.performedExerciseVersionId;
          const cuentan = registradasEfectivas(e.sets ?? [], p?.sets ?? []);
          const numeros = numerosEfectivos([...(p?.sets ?? []), ...(e.sets ?? [])]);
          const [elegida] = seriesElegidasDeLaSesion(
            cuentan.map((s) => ({ exerciseId: id, fuente: 'PERSONA' as const, recordedAs: s.recordedAs, fieldOrigins: s.fieldOrigins, load: s.load, completedRepetitions: s.completedRepetitions, rir: s.rir, sustituido: e.substituted, fechaCivil: x.date })),
            { incluirOrientativas: false },
          );
          return {
            id,
            nombre: e.performedExerciseName,
            series: cuentan.map((s) => ({
              numero: numeros.get(s.setIndex) ?? s.setIndex,
              carga: s.load?.value ?? null,
              unidad: s.load?.unit ?? null,
              reps: s.completedRepetitions,
              rir: s.rir,
              repsIndicadas: franjaDe(p?.sets.find((q) => q.setIndex === s.setIndex)?.repetitions ?? null),
            })),
            indicadas: seriesEfectivas(p?.sets ?? []).length,
            rirIndicado: p?.intensity?.criterion === 'RIR' ? p.intensity.target.value : null,
            rm: elegida ? { valor: valorDeEpleyALaVista(elegida.estimacion), unidad: elegida.unidad } : null,
          };
        }),
      };
    })
    .sort((a, b) => a.dia.localeCompare(b.dia));
}

export const enEsasFechas = <T extends { readonly dia: string }>(que: readonly T[], { desde, hasta }: Rango): T[] => que.filter((x) => x.dia >= desde && x.dia <= hasta);
export const realizada = (s: Sesion): boolean => s.como !== 'no-realizada';

// ─── De un ejercicio ──────────────────────────────────────────────────────────────────────────

export interface EjercicioDeLaLista {
  readonly id: string;
  readonly nombre: string;
  readonly sesiones: number;
  readonly conCarga: boolean;
}
/** Los que hizo, del que más al que menos; entre iguales, primero los que llevan carga y en el orden en que los hace. */
export function ejerciciosDe(sesiones: readonly Sesion[]): EjercicioDeLaLista[] {
  const todos = new Map<string, { nombre: string; sesiones: number; conCarga: boolean; puesto: number }>();
  for (const s of sesiones)
    s.ejercicios.forEach((e, puesto) => {
      if (e.series.length === 0) return;
      const hay = todos.get(e.id);
      todos.set(e.id, { nombre: e.nombre, sesiones: (hay?.sesiones ?? 0) + 1, conCarga: (hay?.conCarga ?? false) || e.series.some((x) => (x.carga ?? 0) > 0), puesto: Math.min(hay?.puesto ?? puesto, puesto) });
    });
  return [...todos]
    .sort(([, a], [, b]) => Number(b.conCarga) - Number(a.conCarga) || b.sesiones - a.sesiones || a.puesto - b.puesto || a.nombre.localeCompare(b.nombre, 'es'))
    .map(([id, { nombre, sesiones: n, conCarga }]) => ({ id, nombre, sesiones: n, conCarga }));
}

/** El que más hizo últimamente, si en esas fechas lo hizo; si no, el que más hizo en ellas. No cambia por correr las fechas. */
export function elDeSiempre(sesiones: readonly Sesion[], suyos: readonly EjercicioDeLaLista[], hoy: string): string | null {
  const deAhora = ejerciciosDe(enEsasFechas(sesiones, rangoDe({ tipo: 'semanas', semanas: 12 }, hoy)))[0]?.id;
  return deAhora && suyos.some((e) => e.id === deAhora) ? deAhora : (suyos[0]?.id ?? null);
}
/** La misma banda, con el ejercicio que se ve dicho por su nombre. */
export const conSuEjercicio = (m: Muestra, elQueSeVe: string | null): Muestra => ('ejercicio' in m && m.ejercicio === null && elQueSeVe ? { ...m, ejercicio: elQueSeVe } : m);

/** Lo que hizo de un ejercicio en una sesión. */
export interface VezDelEjercicio {
  readonly dia: string;
  readonly sesionId: string;
  readonly hecho: EjercicioHecho;
  /** La serie de más carga; a igual carga, la de más repeticiones. */
  readonly mejor: Serie | null;
}
export function vecesDe(sesiones: readonly Sesion[], ejercicio: string): VezDelEjercicio[] {
  return sesiones.flatMap((s) =>
    s.ejercicios
      .filter((e) => e.id === ejercicio && e.series.length > 0)
      .map((hecho) => ({ dia: s.dia, sesionId: s.id, hecho, mejor: [...hecho.series].filter((x) => (x.carga ?? 0) > 0).sort((a, b) => b.carga! - a.carga! || (b.reps ?? 0) - (a.reps ?? 0))[0] ?? null })),
  );
}
/** La unidad en que carga ese ejercicio: la de la última vez. Las de la otra no se dibujan en el mismo eje. */
export const unidadDe = (veces: readonly VezDelEjercicio[]): Unidad | null => veces.filter((v) => v.mejor).at(-1)?.mejor?.unidad ?? null;

export interface PuntoDeUnDia {
  readonly dia: string;
  readonly valor: number;
}
/** Un valor por sesión: la carga más alta o lo que BE estima con ella. */
export const puntosDe = (veces: readonly VezDelEjercicio[], que: 'carga' | 'rm', unidad: Unidad | null): PuntoDeUnDia[] =>
  veces.flatMap(({ dia, hecho, mejor }) => {
    if (que === 'rm') return hecho.rm && hecho.rm.unidad === unidad ? [{ dia, valor: hecho.rm.valor }] : [];
    return mejor && mejor.unidad === unidad ? [{ dia, valor: mejor.carga! }] : [];
  });

/** Un punto por serie, con lo que se le indicaba. */
export interface PuntoDeUnaSerie extends PuntoDeUnDia {
  readonly numero: number;
  readonly indicado: Franja | null;
}
export const seriesDe = (veces: readonly VezDelEjercicio[], que: 'reps' | 'rir'): PuntoDeUnaSerie[] =>
  veces.flatMap(({ dia, hecho }) =>
    hecho.series.flatMap((s) => {
      const valor = que === 'reps' ? s.reps : s.rir;
      const indicado = que === 'reps' ? s.repsIndicadas : hecho.rirIndicado === null ? null : { min: hecho.rirIndicado, max: hecho.rirIndicado };
      return valor === null ? [] : [{ dia, valor, numero: s.numero, indicado }];
    }),
  );
/** Dónde quedó una serie frente a lo indicado. No dice si está bien: dice dónde está. */
export const dondeQuedo = ({ valor, indicado }: Pick<PuntoDeUnaSerie, 'valor' | 'indicado'>): 'adentro' | 'afuera' | 'sin-indicar' => (!indicado ? 'sin-indicar' : valor >= indicado.min && valor <= indicado.max ? 'adentro' : 'afuera');

const conDecimales = (n: number): string => numero(n, 2);
/** «50 kg × 7, RIR 1»; «12 repeticiones» si no lleva carga. */
export function serieEnPalabras(s: Serie, conElRir = true): string {
  const rir = conElRir && s.rir !== null ? `, RIR ${conDecimales(s.rir)}` : '';
  if (s.carga !== null && s.carga > 0) return `${conDecimales(s.carga)} ${s.unidad}${s.reps === null ? '' : ` × ${s.reps}`}${rir}`;
  return s.reps === null ? 'sin repeticiones anotadas' : `${s.reps === 1 ? '1 repetición' : `${s.reps} repeticiones`}${rir}`;
}

// ─── Por músculo ──────────────────────────────────────────────────────────────────────────────

export type ZonasDeCadaUno = ReadonlyMap<string, readonly { readonly zoneId: string; readonly role: 'PRIMARY' | 'SECONDARY' }[]>;
export const zonasDelCatalogo = (catalogo: readonly EjercicioEncontrado[]): ZonasDeCadaUno => new Map(catalogo.map((e) => [e.exerciseId, e.muscleZones]));

/** Las series de unas sesiones en cada músculo: 1 si es principal del ejercicio y ½ si acompaña, como en el editor (DL-196). */
export function seriesPorMusculo(sesiones: readonly Sesion[], zonas: ZonasDeCadaUno): ReadonlyMap<string, number> {
  const suma = new Map<string, number>();
  for (const s of sesiones)
    for (const e of s.ejercicios) {
      const papel = new Map<string, 'PRIMARY' | 'SECONDARY'>();
      for (const z of zonas.get(e.id) ?? []) if (esZonaMuscular(z.zoneId) && papel.get(z.zoneId) !== 'PRIMARY') papel.set(z.zoneId, z.role);
      for (const [zona, rol] of papel) if (e.series.length > 0) suma.set(zona, (suma.get(zona) ?? 0) + e.series.length * PESO_DEL_ROL[rol]);
    }
  return suma;
}

export interface SemanaDeSesiones {
  readonly desde: string;
  readonly hasta: string;
  readonly sesiones: readonly Sesion[];
}
/** Las semanas de esas fechas, con lo que hizo en cada una. */
export const semanasDe = (sesiones: readonly Sesion[], { desde, hasta }: Rango): SemanaDeSesiones[] =>
  semanasDelPeriodo(desde, hasta).map((s) => {
    const suya = { desde: s.lunes < desde ? desde : s.lunes, hasta: s.domingo > hasta ? hasta : s.domingo };
    return { ...suya, sesiones: enEsasFechas(sesiones, suya).filter(realizada) };
  });
/** Una semana con sesiones de esas fechas, en promedio: en cada músculo, y cuántas entraron. */
export function semanaPromedio(semanas: readonly SemanaDeSesiones[], zonas: ZonasDeCadaUno): { readonly series: ReadonlyMap<string, number>; readonly semanas: number } {
  const con = semanas.filter((s) => s.sesiones.length > 0);
  const suma = seriesPorMusculo(
    con.flatMap((s) => s.sesiones),
    zonas,
  );
  return { series: new Map([...suma].map(([zona, n]) => [zona, n / con.length])), semanas: con.length };
}

/** Las series que hizo en unas sesiones y las que indicaban esas mismas; de un ejercicio o de todos. */
export function cuantasSeries(sesiones: readonly Sesion[], ejercicio: string | null): { readonly hechas: number; readonly indicadas: number } {
  const suyos = sesiones.flatMap((s) => s.ejercicios.filter((e) => ejercicio === null || e.id === ejercicio));
  return { hechas: suyos.reduce((t, e) => t + e.series.length, 0), indicadas: suyos.reduce((t, e) => t + e.indicadas, 0) };
}

export const enSesiones = (n: number): string => (n === 1 ? '1 sesión' : `${numero(n)} sesiones`);
export const enSeries = (n: number): string => (n === 1 ? '1 serie' : `${numero(n, 1)} series`);

/** Qué se puede mirar de un ejercicio: lo que no llegó a registrar no se ofrece. */
export function quePuedeVerse(veces: readonly VezDelEjercicio[]): DelEjercicio[] {
  return [
    ...(veces.some((v) => v.mejor) ? (['carga'] as const) : []),
    ...(veces.some((v) => v.hecho.rm) ? (['rm'] as const) : []),
    ...(veces.some((v) => v.hecho.series.some((s) => s.reps !== null)) ? (['reps'] as const) : []),
    ...(veces.some((v) => v.hecho.series.some((s) => s.rir !== null)) ? (['rir'] as const) : []),
    'series',
  ];
}
