/** Qué meses se muestran en el almanaque y cómo se lo recorre con el teclado, sin React. */
import { finDelPlan, mesDe, otroMes, semanasQueSumanLasFases, sumarDias, type PlanificacionDelPlan } from '@be/domain';
import type { Bloques } from './borrador';

/** Sin una duración escrita, cuántos meses se muestran. */
const SIN_FIN = 3;

/** Los meses que toca el plan, del primero al último. Sin duración, hasta donde lleguen las fases. */
export function mesesDelPlan(plan: PlanificacionDelPlan, bloques: Bloques, hoy: string): readonly string[] {
  const primero = mesDe(plan.startDate ?? hoy);
  const semanas = plan.weeks ?? semanasQueSumanLasFases(plan, bloques);
  const ultimo = plan.startDate && semanas > 0 ? mesDe(finDelPlan(plan.startDate, semanas)) : otroMes(primero, SIN_FIN - 1);
  const meses = [primero];
  while (meses[meses.length - 1]! < ultimo) meses.push(otroMes(meses[meses.length - 1]!, 1));
  return meses;
}

/** De un día con sesión a otro: ← y → al vecino; ↑ y ↓, el más cercano una semana antes o después; Inicio y Fin, a las puntas. */
export function vecinoDe(fechas: readonly string[], desde: string, tecla: string): string | null {
  const n = fechas.indexOf(desde);
  if (n < 0) return null;
  switch (tecla) {
    case 'ArrowLeft':
      return fechas[n - 1] ?? null;
    case 'ArrowRight':
      return fechas[n + 1] ?? null;
    case 'ArrowUp': {
      const tope = sumarDias(desde, -7);
      return fechas.filter((f) => f <= tope).pop() ?? null;
    }
    case 'ArrowDown': {
      const piso = sumarDias(desde, 7);
      return fechas.find((f) => f >= piso) ?? null;
    }
    case 'Home':
      return fechas[0] ?? null;
    case 'End':
      return fechas[fechas.length - 1] ?? null;
    default:
      return null;
  }
}
