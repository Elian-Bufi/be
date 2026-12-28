/**
 * Cómo queda la primera sesión en BE, sin React (`test/nuevo-primera-sesion.test.mjs`). Es una evaluación de Entrenamiento: por cada
 * ejercicio, lo que se observó (sus series, como se leen) y con qué arranca, calculado y con su método. Con quien ya entrena, la serie que
 * sirve queda además como su 1RM, que es de donde salen las cargas del plan.
 */
import { leerNumero, numero, type CrearEvaluacionDeEntrenamientoRequest, type EvaluacionDeEntrenamiento, type SumarUnoRMRequest } from '@be/domain';
import { arranque, cadaUna, conSuUnidad, laSerieEnPalabras, REPETICIONES_DEL_ARRANQUE, RESERVA_DEL_ARRANQUE, type Arranque, type Movimiento } from './regla';
import { conSeries, type Sesion } from './sesion';

type Dato = CrearEvaluacionDeEntrenamientoRequest['assessment']['entries'][number];

export const CONTEXTO: Readonly<Record<Sesion['camino'], string>> = { empieza: 'Primera sesión, con alguien que recién empieza', entrena: 'Primera sesión, con alguien que ya entrena' };
const ARRANCA = 'Arranca con: ';
const DE_CADA_UNA = 'kg cada una';
const UNIDAD = { kg: 'kg', seg: 's', reps: 'repeticiones' } as const;
const corto = (t: string, maximo: number): string => (t.length > maximo ? `${t.slice(0, maximo - 1).trimEnd()}…` : t);
const enMinuscula = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);

/** Las series y lo que se vio, en un renglón: es lo que se lee en «Sus evaluaciones». */
export const loObservado = ({ ejercicio, series, visto, nota }: Movimiento): string =>
  corto([`${cadaUna(ejercicio) ? 'Kilos de cada mancuerna: ' : ''}${series.map((s) => laSerieEnPalabras(ejercicio, s)).join(' · ')}`, visto.length > 0 ? `Se vio: ${visto.map(enMinuscula).join(', ')}` : '', nota.trim()].filter(Boolean).join('. '), 500);

/** De dónde sale con qué arranca: lo que pide BE de un dato calculado. */
export function suMetodo({ ejercicio }: Movimiento, a: Arranque): string {
  if (a.con !== a.daba) return `La eligió quien registra. Por las series daba ${conSuUnidad(ejercicio, a.daba)}.`;
  if (a.unoRM) return `Para ${REPETICIONES_DEL_ARRANQUE} repeticiones con ${RESERVA_DEL_ARRANQUE} en reserva, desde un 1RM estimado de ≈ ${numero(a.unoRM.valor, 1)} kg (Epley)${a.unoRM.orientativo ? ', orientativo' : ''}.`;
  if (a.leCosto) return `Menos que ${laSerieEnPalabras(ejercicio, a.serie)}: todas le costaron.`;
  return ejercicio.mide === 'kg' ? `La carga más alta que hizo cómoda: ${laSerieEnPalabras(ejercicio, a.serie)}.` : `Desde ${laSerieEnPalabras(ejercicio, a.serie)}.`;
}

export function laEvaluacion(s: Sesion, ahora: string): CrearEvaluacionDeEntrenamientoRequest | null {
  const entries = conSeries(s).flatMap((m): Dato[] => {
    const a = arranque(s.camino, m);
    return [
      { concept: corto(m.ejercicio.nombre, 120), value: loObservado(m), unit: null, source: 'OBSERVED', methodStatement: null },
      ...(a ? [{ concept: corto(`${ARRANCA}${m.ejercicio.nombre}`, 120), value: numero(a.con, 2), unit: cadaUna(m.ejercicio) ? DE_CADA_UNA : UNIDAD[m.ejercicio.mide], source: 'CALCULATED' as const, methodStatement: suMetodo(m, a) }] : []),
    ];
  });
  if (entries.length === 0) return null;
  return { occurredAt: s.empezo ?? ahora, assessment: { entries }, evidenceReferences: [], professionalNotes: s.nota.trim() || null, context: CONTEXTO[s.camino] };
}

/** Los 1RM que quedan, uno por ejercicio: la serie de la que sale. */
export const losUnoRM = (s: Sesion, dia: string): readonly SumarUnoRMRequest[] =>
  conSeries(s).flatMap((m): SumarUnoRMRequest[] => {
    const a = arranque(s.camino, m);
    return a?.unoRM ? [{ origin: 'CALIBRATION', exerciseId: m.ejercicio.exerciseId, localDate: dia, load: { value: a.serie.kg, unit: 'kg' }, completedRepetitions: a.serie.cuanto, rir: a.serie.quedaban, note: `De la primera sesión${cadaUna(m.ejercicio) ? ', con los kilos de cada mancuerna' : ''}` }] : [];
  });

/** Los kilos con los que arranca, si son kilos, y si son los de cada mancuerna. */
export const susKilos = ({ con, unidad }: Pick<ArranqueGuardado, 'con' | 'unidad'>): { readonly value: number; readonly deCadaUna: boolean } | null => {
  const value = unidad === UNIDAD.kg || unidad === DE_CADA_UNA ? leerNumero(con) : null;
  return value !== null && value > 0 ? { value, deCadaUna: unidad === DE_CADA_UNA } : null;
};

export interface ArranqueGuardado {
  readonly nombre: string;
  readonly con: string;
  readonly unidad: string;
  readonly ocurrio: string;
}
/** Con qué arranca cada ejercicio, de la última primera sesión que lo tenga: por su nombre. */
export function arranquesGuardados(evaluaciones: readonly Pick<EvaluacionDeEntrenamiento, 'occurredAt' | 'assessment'>[]): ReadonlyMap<string, ArranqueGuardado> {
  const van = new Map<string, ArranqueGuardado>();
  for (const e of [...evaluaciones].sort((x, y) => x.occurredAt.localeCompare(y.occurredAt)))
    for (const x of e.assessment.entries) if (x.source === 'CALCULATED' && x.concept.startsWith(ARRANCA)) van.set(x.concept.slice(ARRANCA.length), { nombre: x.concept.slice(ARRANCA.length), con: typeof x.value === 'number' ? numero(x.value, 2) : x.value, unidad: x.unit ?? '', ocurrio: e.occurredAt });
  return van;
}
