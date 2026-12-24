/**
 * La definición de una Plantilla de BE que viene con la página (`PLANTILLAS_DE_BE`), sin React (`test/nuevo-plantillas.test.mjs`).
 *
 * La lista de BE (API-TPB-01) trae cada ejercicio con su indicación escrita («3 × 10 · 65 % RM»), sin los descansos, las
 * aproximaciones ni la progresión en números; la definición los tiene. Vale solo si es la misma: si Administración la creó o
 * la cambió, lo que la lista no dice no se sabe, y no se inventa.
 */
import { plantillaDeBe, renglonDelEjercicioDeBe, type PlantillaDeBe, type PlantillaDeBeApi } from '@be/domain';

/** Las mismas fases, sesiones e indicaciones, en orden. */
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

export function definicionDe(t: PlantillaDeBeApi): PlantillaDeBe | null {
  const definicion = plantillaDeBe(t.key, t.version);
  return definicion && esLaMisma(definicion, t) ? definicion : null;
}
