/**
 * Las aproximaciones de un ejercicio en la mesa, sin React: cuántas son y si las calcula BE, desde los kilos de trabajo, o van a mano.
 * Las cuentas son las del editor anterior (`pro/advisees/training/aproximaciones.ts`). Cómo se arman queda en la planificación: al
 * volver a entrar, BE sabe de dónde salieron. Las que estaban vacías esperando los kilos de trabajo se llenan al escribirlos; las que ya
 * tienen kilos no se recalculan solas: si los de trabajo cambian, se dice y se elige.
 */
import { objetivosEfectivos, type AproximacionesDelEjercicio, type PlanificacionDelPlan } from '@be/domain';
import { aproximacionesPorOmision, coincidenConLosPorcentajes, conAproximacionesCalculadas, conLasAproximacionesSinRir, conLoEscritoEnCadaUna, cuantasAproximaciones } from '../../../pro/advisees/training/aproximaciones';
import type { Estado, PrescripcionE } from './borrador';
import { conElEjercicio, sesionEn } from './cambios';
import type { Lugar } from './historia';
import { esCalentamiento, quitarSerie, sumarCalentamiento, TOPE_DE_SERIES } from './series';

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

/**
 * Las de «Las calcula BE» que esperaban los kilos de trabajo: ahora que están, se calculan. En la copia de una plantilla de BE solo está
 * dicho cómo se arman, y nacen acá. Lo escrito no se toca, y si no entran todas las escritas quedan como estaban: no se borra ninguna.
 */
export function conLasQueEsperabanKilos(plan: PlanificacionDelPlan, p: PrescripcionE): PrescripcionE {
  const dicho = plan.warmUps?.find((w) => w.prescriptionId === p.prescriptionId);
  const suyas = p.sets.filter(esCalentamiento);
  if (dicho?.mode !== 'FROM_WORKING_LOAD' || suyas.some((s) => s.suggestedLoad)) return p;
  const calculadas = conAproximacionesCalculadas(p, dicho);
  const son = calculadas?.filter(esCalentamiento).length ?? 0;
  return calculadas && son >= suyas.length && son <= cuantasEntran(p, son) ? { ...p, ...conLasAproximacionesSinRir(p, { sets: conLoEscritoEnCadaUna(calculadas, p) }) } : p;
}

/** Al salir de una celda de kilos: se llenan las que esperaban. Solo si son las mismas filas: el foco ya está en otra, y no se puede correr. */
export function alEscribirLosKilos(plan: PlanificacionDelPlan, p: PrescripcionE): PrescripcionE {
  const r = conLasQueEsperabanKilos(plan, p);
  return r.sets.length === p.sets.length ? r : p;
}

/** Lo más pesado que puede ir una aproximación, en % de la carga de trabajo: el tope de los porcentajes que se escriben en la ventana. */
const TOPE_DE_LA_PARTE = 95;

/**
 * Qué conviene decir de los kilos de las que van a mano. Sin ninguno, la persona no sabe cuánto cargar. Y las del editor anterior no decían
 * nada y toman los del ejercicio (DL-122): el calentamiento queda con los kilos de trabajo, o pegado a ellos si después suben las series.
 */
export function kilosAMano(p: PrescripcionE, como: ComoSeArman): 'sin-kilos' | 'los-de-las-series' | null {
  const valen = objetivosEfectivos(p).map((o, n) => ({ carga: o.suggestedLoad, calienta: esCalentamiento(p.sets[n]!) }));
  const trabajo = valen.find((x) => !x.calienta && x.carga)?.carga;
  const suyas = valen.filter((x) => x.calienta).map((x) => x.carga);
  if (como.mode !== 'MANUAL' || !trabajo || suyas.length === 0) return null;
  if (suyas.every((carga) => !carga)) return 'sin-kilos';
  return suyas.some((carga) => carga?.unit === trabajo.unit && carga.value * 100 > trabajo.value * TOPE_DE_LA_PARTE) ? 'los-de-las-series' : null;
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

/** Al quitar la última aproximación deja de estar dicho cómo se arman: si no, volverían al calcular los kilos. */
export function sinLaSerie(e: Estado, l: Lugar, n: number, cual: number): Estado {
  const estado = conElEjercicio(e, l, n, (p) => quitarSerie(p, cual));
  const [antes, despues] = [e, estado].map((x) => sesionEn(x.bloques, l)?.prescriptions[n]);
  if (!antes || !despues || !e.planificacion.warmUps || cuantasAproximaciones(antes) === 0 || cuantasAproximaciones(despues) > 0) return estado;
  return { ...estado, planificacion: { ...estado.planificacion, warmUps: e.planificacion.warmUps.filter((w) => w.prescriptionId !== antes.prescriptionId) } };
}

/** Si las escritas son las que salen de los porcentajes. A mano, o sin kilos de trabajo, no hay con qué comparar. */
export const estanAlDia = (p: PrescripcionE, como: ComoSeArman): boolean => como.mode === 'MANUAL' || cuantasAproximaciones(p) === 0 || coincidenConLosPorcentajes(p, { ...como, prescriptionId: '' });
