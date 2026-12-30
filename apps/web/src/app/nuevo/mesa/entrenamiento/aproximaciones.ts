/**
 * Las aproximaciones de un ejercicio en la mesa, sin React: cuántas son y si las calcula BE, desde los kilos de trabajo, o van a mano.
 * Las cuentas son las del editor anterior (`pro/advisees/training/aproximaciones.ts`). Cómo se arman queda en la planificación: al
 * volver a entrar, BE sabe de dónde salieron. Nada se recalcula solo: si los kilos de trabajo cambian, se dice y se elige.
 */
import type { AproximacionesDelEjercicio, PlanificacionDelPlan } from '@be/domain';
import { aproximacionesPorOmision, coincidenConLosPorcentajes, conAproximacionesCalculadas, conLasAproximacionesSinRir, cuantasAproximaciones } from '../../../pro/advisees/training/aproximaciones';
import type { Estado, PrescripcionE } from './borrador';
import { conElEjercicio, sesionEn } from './cambios';
import type { Lugar } from './historia';
import { esCalentamiento, sumarCalentamiento, TOPE_DE_SERIES } from './series';

export type ComoSeArman = Omit<AproximacionesDelEjercicio, 'prescriptionId'>;

/** Las que ya estaban escritas sin decir cómo son a mano: ofrecer recalcularlas sería dudar de lo que alguien escribió. */
export function comoSeArman(plan: PlanificacionDelPlan, p: PrescripcionE, nombre: string): ComoSeArman {
  const dicho = plan.warmUps?.find((w) => w.prescriptionId === p.prescriptionId);
  const { prescriptionId: _suyo, ...como } = dicho ?? aproximacionesPorOmision(p, nombre, '');
  return dicho || cuantasAproximaciones(p) === 0 ? como : { ...como, mode: 'MANUAL' };
}

/** Hasta seis, y las que entren con las series que ya tiene. */
export const cuantasEntran = (p: PrescripcionE, tope: number): number => Math.min(tope, TOPE_DE_SERIES - p.sets.filter((s) => !esCalentamiento(s)).length);

function conTantas(p: PrescripcionE, cuantas: number): PrescripcionE {
  let r: PrescripcionE = { ...p, sets: [...p.sets.filter(esCalentamiento).slice(0, cuantas), ...p.sets.filter((s) => !esCalentamiento(s))] };
  while (cuantasAproximaciones(r) < cuantas) r = sumarCalentamiento(r);
  return r;
}

/** Al calcularlas cambian los kilos. Las repeticiones, la nota y el descanso que ya tenía cada una quedan; las que se suman repiten como la última. */
function conLoEscritoEnCadaUna(calculadas: readonly PrescripcionE['sets'][number][], antes: PrescripcionE): PrescripcionE['sets'] {
  const suyas = antes.sets.filter(esCalentamiento);
  let n = 0;
  return calculadas.map((s) => {
    if (!esCalentamiento(s)) return s;
    const suya = suyas[n++];
    const repetitions = (suya ?? suyas.at(-1))?.repetitions ?? s.repetitions;
    return !suya ? { ...s, repetitions } : { ...s, repetitions, ...(suya.restSeconds !== undefined ? { restSeconds: suya.restSeconds } : {}), ...(suya.note ? { note: suya.note } : {}) };
  });
}

/** Las de «Las calcula BE» que quedaron sin kilos porque no había de dónde sacarlos: ahora que hay, se llenan. Lo escrito no se toca. */
export function conLasQueEsperabanKilos(plan: PlanificacionDelPlan, p: PrescripcionE): PrescripcionE {
  const dicho = plan.warmUps?.find((w) => w.prescriptionId === p.prescriptionId);
  const suyas = p.sets.filter(esCalentamiento);
  if (dicho?.mode !== 'FROM_WORKING_LOAD' || suyas.length === 0 || suyas.some((s) => s.suggestedLoad)) return p;
  const calculadas = conAproximacionesCalculadas(p, dicho);
  return calculadas ? { ...p, ...conLasAproximacionesSinRir(p, { sets: conLoEscritoEnCadaUna(calculadas, p) }) } : p;
}

export function conAproximaciones(e: Estado, l: Lugar, n: number, como: ComoSeArman, cuantas: number, nuevoId: () => string): Estado {
  const p = sesionEn(e.bloques, l)?.prescriptions[n];
  if (!p) return e;
  const prescriptionId = p.prescriptionId ?? nuevoId();
  const dicho: AproximacionesDelEjercicio = { prescriptionId, ...como };
  const otras = (e.planificacion.warmUps ?? []).filter((w) => w.prescriptionId !== prescriptionId);
  const estado = conElEjercicio(e, l, n, (x) => {
    // Sin kilos de trabajo no hay de dónde calcular: quedan vacías, y se calculan cuando estén.
    const calculadas = cuantas > 0 && como.mode === 'FROM_WORKING_LOAD' ? conAproximacionesCalculadas(x, dicho) : null;
    // Sin un RIR pedido en el ejercicio, el contrato no acepta que una serie lo nombre.
    return { ...(calculadas ? { ...x, ...conLasAproximacionesSinRir(x, { sets: conLoEscritoEnCadaUna(calculadas, x) }) } : conTantas(x, cuantas)), prescriptionId };
  });
  return { ...estado, planificacion: { ...e.planificacion, warmUps: cuantas > 0 ? [...otras, dicho] : otras } };
}

/** Si las escritas son las que salen de los porcentajes. A mano, o sin kilos de trabajo, no hay con qué comparar. */
export const estanAlDia = (p: PrescripcionE, como: ComoSeArman): boolean => como.mode === 'MANUAL' || cuantasAproximaciones(p) === 0 || coincidenConLosPorcentajes(p, { ...como, prescriptionId: '' });
