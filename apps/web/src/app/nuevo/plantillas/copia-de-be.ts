/**
 * «Hacer mi copia» de una Plantilla de BE: lo que se guarda como plantilla tuya, sin React (`test/nuevo-plantillas.test.mjs`).
 *
 * La lista de BE (API-TPB-01) trae cada ejercicio con su indicación escrita («3 × 10 · 65 % RM»), sin los descansos, las
 * series de aproximación ni la progresión. Eso está en la definición de BE que viene con la página (`PLANTILLAS_DE_BE`):
 * - **Si lo que llegó es esa misma definición,** la copia sale entera, armada con la misma cuenta que un plan nuevo.
 * - **Si no** (la creó o la cambió Administración), sale lo que se lee y se dice qué falta: nada se inventa.
 *
 * Los identificadores de cada fase, sesión y ejercicio son estables: la planificación los nombra y la API los conserva.
 */
import {
  armarPlantillaDeBe,
  plantillaDeBe,
  referenciaDelEjercicioDeBe,
  renglonDelEjercicioDeBe,
  type EjercicioResuelto,
  type EstructuraDePlanDeEntrenamientoEntrada,
  type PlanificacionDeLaPlantilla,
  type PlantillaDeBe,
  type PlantillaDeBeApi,
} from '@be/domain';
import { seriesDeLaIndicacion } from './lectura';

export interface CopiaDeBe {
  readonly estructura: EstructuraDePlanDeEntrenamientoEntrada;
  readonly planificacion: PlanificacionDeLaPlantilla;
  /** Los ejercicios que no están en el catálogo, por su nombre: no entran. */
  readonly noEntran: readonly string[];
  /** Si lleva los descansos, las aproximaciones y la progresión de BE. */
  readonly entera: boolean;
}

/** Si lo que mandó la API es la definición que viene con la página: las mismas fases, sesiones e indicaciones, en orden. */
const esLaMisma = (s: PlantillaDeBe, t: PlantillaDeBeApi): boolean =>
  s.fases.length === t.phases.length &&
  s.fases.every((f, i) => {
    const sesiones = t.phases[i].sessions;
    return (
      f.semanas === t.phases[i].weeks &&
      f.sesiones.length === sesiones.length &&
      f.sesiones.every((x, j) => x.ejercicios.length === sesiones[j].exercises.length && x.ejercicios.every((e, k) => renglonDelEjercicioDeBe(e) === sesiones[j].exercises[k].prescription))
    );
  });

/** `versionDe`: la versión vigente de un ejercicio del catálogo, o `null` si no está. */
export function copiaDeBe(t: PlantillaDeBeApi, versionDe: (exerciseId: string) => string | null): CopiaDeBe {
  const definicion = plantillaDeBe(t.key, t.version);
  if (definicion && esLaMisma(definicion, t)) {
    const catalogo = new Map<string, EjercicioResuelto>();
    definicion.fases.forEach((f, i) =>
      f.sesiones.forEach((s, j) =>
        s.ejercicios.forEach((e, k) => {
          const { exerciseId, name } = t.phases[i].sessions[j].exercises[k];
          const exerciseVersionId = exerciseId ? versionDe(exerciseId) : null;
          if (exerciseId && exerciseVersionId) catalogo.set(referenciaDelEjercicioDeBe(e), { exerciseId, exerciseVersionId, nombre: name });
        }),
      ),
    );
    const { estructura, planificacion, noDisponibles } = armarPlantillaDeBe(definicion, catalogo);
    return { estructura, planificacion, noEntran: noDisponibles, entera: true };
  }
  return loQueSeLee(t, versionDe);
}

function loQueSeLee(t: PlantillaDeBeApi, versionDe: (exerciseId: string) => string | null): CopiaDeBe {
  const noEntran = new Set<string>();
  const withoutIntensity: string[] = [];
  const blocks = t.phases.map((f, i) => ({
    blockId: `be-${i + 1}`,
    label: f.name,
    purpose: f.purpose || null,
    sessions: f.sessions.map((s, j) => ({
      sessionId: `be-${i + 1}-${j + 1}`,
      label: s.label,
      prescriptions: s.exercises.flatMap((e, k) => {
        const exerciseVersionId = e.exerciseId ? versionDe(e.exerciseId) : null;
        if (!exerciseVersionId) {
          noEntran.add(e.name);
          return [];
        }
        const prescriptionId = `be-${i + 1}-${j + 1}-${k + 1}`;
        if (e.oneRepMaxShare === null) withoutIntensity.push(prescriptionId);
        const leida = seriesDeLaIndicacion(e.prescription);
        const r = leida?.repeticiones ?? null;
        const repetitions = r === null ? null : r.min === r.max ? { value: r.min } : { min: r.min, max: r.max };
        return [
          {
            prescriptionId,
            exerciseVersionId,
            sets: Array.from({ length: leida?.series ?? 0 }, () => ({ repetitions })),
            intensity: e.oneRepMaxShare === null ? null : { criterion: 'PERCENT_RM' as const, target: { value: e.oneRepMaxShare, reference: null } },
            suggestedLoad: null,
          },
        ];
      }),
    })),
  }));
  const planificacion: PlanificacionDeLaPlantilla = {
    weeks: t.weeks,
    phases: t.phases.map((f, i) => ({ blockId: `be-${i + 1}`, weeks: f.weeks })),
    intensity: t.intensity,
    ...(withoutIntensity.length > 0 ? { withoutIntensity } : {}),
  };
  return { estructura: { blocks }, planificacion, noEntran: [...noEntran], entera: false };
}
