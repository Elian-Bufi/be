/**
 * El peso de la balanza frente al de la toma (propuesta de datos diarios del 2026-12-02): dos fuentes, dos carriles
 * separados con **la misma escala**, y las tomas marcadas en los dos. Nunca una sola línea: no se unen, no se promedian y
 * ninguna corrige a la otra. La toma la mide el profesional (un rombo lleno); la balanza la declara la persona (un
 * círculo hueco). Los puntos de cada carril tampoco se unen entre sí: son días sueltos.
 *
 * Es puro: lo prueba `apps/web/test/evolucion-y-registro-diario.test.mjs`.
 */
import { cantidad, type DiaDelRegistroLeido } from '@be/domain';
import { extremosDelCarril } from '../carriles';
import type { MarcasDelEje } from '../ejes';

export interface PesoDelDia {
  readonly fecha: string;
  readonly valor: number;
}

export interface PesoDeDosFuentes {
  /** Lo que cargó la persona, día por día, dentro del período. */
  readonly balanza: readonly PesoDelDia[];
  /** El peso de cada toma del período. */
  readonly toma: readonly PesoDelDia[];
  /** Una sola escala para los dos carriles: así se comparan sin mezclarse. */
  readonly escala: MarcasDelEje;
  /** Los días con las dos fuentes, del más nuevo al más viejo. */
  readonly mismosDias: readonly { readonly fecha: string; readonly balanza: number; readonly toma: number }[];
}

/** Las dos fuentes en el período; `null` si no hay ninguna de las dos. */
export function pesoDeDosFuentes(dias: readonly DiaDelRegistroLeido[], tomas: readonly PesoDelDia[], periodo: { readonly desde: string; readonly hasta: string }): PesoDeDosFuentes | null {
  const dentro = (f: string) => f >= periodo.desde && f <= periodo.hasta;
  const balanza = dias
    .filter((d) => dentro(d.date) && typeof d.weightKg === 'number' && Number.isFinite(d.weightKg))
    .map((d) => ({ fecha: d.date, valor: d.weightKg as number }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const toma = tomas.filter((t) => dentro(t.fecha)).sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (balanza.length === 0 && toma.length === 0) return null;
  const escala = extremosDelCarril([...balanza, ...toma].map((p) => p.valor), 'kg', { enteros: false });
  const deLaBalanza = new Map(balanza.map((p) => [p.fecha, p.valor]));
  const mismosDias = toma.flatMap((t) => (deLaBalanza.has(t.fecha) ? [{ fecha: t.fecha, balanza: deLaBalanza.get(t.fecha)!, toma: t.valor }] : [])).reverse();
  return { balanza, toma, escala, mismosDias };
}

/** La línea fija que va debajo: por qué pueden diferir y que ninguna corrige a la otra. */
export const DOS_INSTRUMENTOS = 'Son dos instrumentos y, casi siempre, dos horarios y otra ropa: no se unen, no se promedian y ninguno corrige al otro.';

/**
 * Lo que se dice de los días con las dos fuentes, a la vista y para el lector de pantalla: «El 28 nov: 64,9 kg en su
 * balanza y 64,2 kg en la toma.» (los tres más recientes). Una resta no se hace: no hay una fuente de referencia.
 */
export function losMismosDias(p: PesoDeDosFuentes, fecha: (f: string) => string): string[] {
  return p.mismosDias.slice(0, 3).map((d) => `El ${fecha(d.fecha)}: ${cantidad(d.balanza, 'kg')} en su balanza y ${cantidad(d.toma, 'kg')} en la toma.`);
}

/** El resumen para el lector de pantalla: cuántos de cada uno, con su rango, y los mismos días. */
export function lecturaDelPeso(p: PesoDeDosFuentes, fecha: (f: string) => string): string {
  const rango = (xs: readonly PesoDelDia[]) => {
    if (xs.length === 0) return 'ninguno en el período';
    const valores = xs.map((x) => x.valor);
    const min = Math.min(...valores);
    const max = Math.max(...valores);
    return `${xs.length} ${xs.length === 1 ? 'día' : 'días'}, ${min === max ? cantidad(min, 'kg') : `de ${cantidad(min, 'kg')} a ${cantidad(max, 'kg')}`}`;
  };
  return [`Peso de la toma, rombo lleno: ${rango(p.toma)}.`, `Peso de su balanza, círculo hueco: ${rango(p.balanza)}.`, 'Los dos carriles usan la misma escala.', ...losMismosDias(p, fecha)].join(' ');
}
