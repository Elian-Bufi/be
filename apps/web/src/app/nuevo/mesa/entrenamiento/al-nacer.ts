/**
 * Los kilos de un plan recién nacido de una plantilla tuya, sin React. La plantilla dice «80 %» y no de quién: al darla, los kilos salen
 * del 1RM de la persona. Con una de BE lo hace el servidor; con una tuya, la mesa, la primera vez que se abre el borrador.
 * - **Llena solo lo que está vacío.** Lo que la plantilla ya traía con kilos queda, y si no son los de su 1RM se dice.
 * - **Es un cambio más:** se ve, se dice y se deshace.
 */
import type { UnoRMVigente, VersionDePlanDeEntrenamiento } from '@be/domain';
import type { Citados, Estado } from './borrador';
import { cargasDeHoy, conLosKilos, kilosDe, losQueVanEnPorcentaje, sinKilos } from './kilos';

/** Los que ya se miraron en esta pestaña: si se deshace, no se vuelve a hacer al abrirlo de nuevo. Solo sus identificadores. */
const YA = new Set<string>();
export const yaTieneSusKilos = (planId: string): void => void YA.add(planId);
/** Un borrador que salió de una plantilla y que nadie tocó todavía: sigue en su primera versión. */
export const esperaSusKilos = (p: Pick<VersionDePlanDeEntrenamiento, 'planId' | 'state' | 'version' | 'templateOrigin'>): boolean => p.state === 'DRAFT' && Boolean(p.templateOrigin) && p.version === 'v1' && !YA.has(p.planId);

export interface LosKilosAlNacer {
  readonly estado: Estado;
  /** Qué se hizo; `null`, si no se puso nada. */
  readonly que: string | null;
  /** Lo que conviene mirar: otros kilos que los de su 1RM, o en otra unidad; `null`, si nada. */
  readonly quedaron: string | null;
}

export function losKilosAlNacer(e: Estado, citados: Citados, nombreDe: (version: string) => string, de: ReadonlyMap<string, UnoRMVigente>): LosKilosAlNacer {
  const { estado } = conLosKilos(e, citados, nombreDe, de, () => false);
  const despues = losQueVanEnPorcentaje(estado, citados, nombreDe);
  let [puestos, sinSu1RM, conOtros, enOtraUnidad] = [0, 0, 0, 0];
  losQueVanEnPorcentaje(e, citados, nombreDe).forEach((x, i) => {
    const vigente = de.get(x.exerciseId);
    const quedo = despues[i]!.veces;
    if (!vigente) {
      if (x.veces.some(sinKilos)) sinSu1RM += 1;
      return;
    }
    if (x.veces.some((p, k) => sinKilos(p) && !sinKilos(quedo[k]!))) puestos += 1;
    const suyos = quedo.map((p) => kilosDe(estado, p, vigente.valor, x.nombre));
    if (suyos.includes(null)) enOtraUnidad += 1;
    else if (quedo.some((p, k) => cargasDeHoy(p).some((c) => c.value !== suyos[k]!.value || c.unit !== suyos[k]!.unit))) conOtros += 1;
  });
  const dice = (n: number, uno: string, varios: string): string[] => (n === 0 ? [] : [n === 1 ? uno : varios]);
  const paraMirar = [
    ...dice(conOtros, '1 ejercicio quedó con otros kilos, que no son los de su 1RM.', `${conOtros} ejercicios quedaron con otros kilos, que no son los de su 1RM.`),
    ...dice(enOtraUnidad, 'En 1 ejercicio hay cargas en otra unidad que su 1RM: esas no se tocaron.', `En ${enOtraUnidad} ejercicios hay cargas en otra unidad que su 1RM: esas no se tocaron.`),
  ];
  const quedaron = paraMirar.join(' ') || null;
  if (estado === e) return { estado, que: null, quedaron };
  const hecho = puestos === 0 ? 'Kilos al día con su 1RM.' : `Kilos puestos desde su 1RM en ${puestos === 1 ? '1 ejercicio' : `${puestos} ejercicios`}.`;
  return { estado, que: [hecho, ...dice(sinSu1RM, 'A 1 le falta el 1RM.', `A ${sinSu1RM} les falta el 1RM.`), ...paraMirar].join(' '), quedaron };
}
