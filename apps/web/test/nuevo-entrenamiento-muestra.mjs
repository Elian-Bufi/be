/**
 * Una muestra chica de sesiones de entrenamiento, con la forma que devuelve la API: cada una pasa por su contrato. La usan las pruebas
 * de Entrenamiento en la ficha nueva (`nuevo-entrenamiento-*.test.mjs`).
 */
import { register } from 'node:module';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', ${JSON.stringify(import.meta.url)}).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const D = await import('../../../packages/domain/dist/index.js');

export const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
export const [PERSONA, PLAN, OTRO_PLAN, PRO] = [1, 2, 3, 4].map(id);
/** El ejercicio y su versión: el mismo número, en dos series distintas de identificadores. */
export const [SENTADILLA, REMO, PLANCHA, CAMINATA, PRENSA] = [11, 12, 13, 14, 15].map(id);
const version = (exerciseId) => exerciseId.replace('-0000-4000', '-0001-4000');
export const NOMBRE = { [SENTADILLA]: 'Sentadilla trasera con barra', [REMO]: 'Remo sentado en polea baja', [PLANCHA]: 'Plancha', [CAMINATA]: 'Caminata', [PRENSA]: 'Prensa' };

export const kg = (value) => ({ value, unit: 'kg' });
/** Una serie: la carga (o `null`), las repeticiones y el RIR. */
export const serie = (load, completedRepetitions, rir = null, mas = {}) => ({ load, completedRepetitions, rir, perceivedExertion: null, ...mas });
/** `[indicado, lo que hizo]`: una lista de series, una frase, o `{ otro, series }` si hizo otro ejercicio. */
const registrado = ([indicado, hizo], i) => {
  const suyo = hizo?.otro ?? indicado;
  const series = Array.isArray(hizo) ? hizo : (hizo?.series ?? null);
  return {
    prescriptionId: `p${i + 1}`,
    prescribedExerciseVersionId: version(indicado),
    prescribedExerciseName: NOMBRE[indicado],
    performedExerciseVersionId: version(suyo),
    performedExerciseName: NOMBRE[suyo],
    substituted: suyo !== indicado,
    sets: series?.map((s, k) => ({ setIndex: k + 1, ...s })) ?? null,
    executionSummary: typeof hizo === 'string' ? { description: hizo } : null,
  };
};
const registro = (ejercicios, mas = {}) => ({
  granularity: mas.sessionCondition === 'NOT_COMPLETED' ? null : 'SET',
  sessionCondition: 'COMPLETED',
  reason: null,
  exercises: ejercicios.flatMap((e, i) => (e[1] === null ? [] : [registrado(e, i)])),
  sessionSummary: null,
  ...mas,
});

let n = 1000;
/** Una sesión de ese día. `ejercicios`: `[[SENTADILLA, [serie(…)]], …]`; con `null`, estaba indicado y no registró nada. */
export function sesion(date, ejercicios, { nombre = 'Día 1', planId = PLAN, noPudo = null, correccion = null, hora = 15, repeticiones = [{ value: 8 }, { value: 8 }, { value: 8 }] } = {}) {
  n += 1;
  return D.EjecucionDeEntrenamientoSchema.parse({
    executionId: id(n),
    state: 'REGISTERED',
    adviseeId: PERSONA,
    planId,
    snapshotDigest: 'a'.repeat(64),
    occurrenceId: id(n + 50000),
    date,
    timeZone: 'America/Argentina/Buenos_Aires',
    plannedSession: {
      sessionId: nombre.replace(/\W/g, '').toLowerCase(),
      label: nombre,
      order: 1,
      instructions: null,
      prescriptions: ejercicios.map(([exerciseId], i) => ({ prescriptionId: `p${i + 1}`, order: i + 1, exerciseId, exerciseVersionId: version(exerciseId), exerciseName: NOMBRE[exerciseId], sets: repeticiones.map((repetitions, k) => ({ setIndex: k + 1, repetitions, note: null })), intensity: null, suggestedLoad: null, professionalParameters: [], note: null })),
      blockId: 'f1',
      blockLabel: 'Fase 1',
      microcycleId: null,
      microcycleLabel: null,
    },
    original: noPudo === null ? registro(ejercicios) : registro([], { sessionCondition: 'NOT_COMPLETED', reason: noPudo }),
    corrections: correccion ? [{ correctionId: id(n + 90000), previousCorrectionId: null, reason: correccion.motivo, correction: registro(correccion.ejercicios), author: { identityId: PERSONA, displayName: 'Ana R.' }, authorRole: 'ADVISEE', recordedAt: `${date}T22:00:00.000Z` }] : [],
    effectiveView: correccion ? { kind: 'CORRECTED', correctionId: id(n + 90000) } : { kind: 'ORIGINAL' },
    occurredAt: `${date}T${hora}:00:00.000Z`,
    recordedAt: `${date}T${hora + 1}:00:00.000Z`,
  });
}
