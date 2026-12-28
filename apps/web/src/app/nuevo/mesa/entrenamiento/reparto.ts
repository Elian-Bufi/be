/**
 * Cuántas series por semana le tocan a cada músculo en la fase que se mira, sin React: la cuenta es la del dominio (una serie vale 1 en
 * los principales y ½ en los que acompañan, por cada día que va la sesión). El cardio y las aproximaciones no cuentan. En un plan viejo
 * que guardaba cada semana aparte, es la semana que se está mirando.
 */
import { cardioDe, distribucionPorMusculo, equilibrios, seriesEfectivasDe, type AgendaDeEntrenamiento, type DistribucionDeLaFase, type Equilibrio, type ZonaDistribuida } from '@be/domain';
import type { ZonaDelEjercicio } from '../../plantillas/lectura';
import type { Citados, SesionE } from './borrador';
import { diasDe } from './dias';

export interface Reparto {
  /** De más a menos series. */
  readonly zonas: readonly ZonaDistribuida[];
  readonly pares: readonly Equilibrio[];
  readonly maximo: number;
  readonly sesionesSinDias: number;
  readonly sinMusculos: number;
}

export function repartoDe(sesiones: readonly SesionE[], agenda: AgendaDeEntrenamiento | null, citados: Citados, zonas: ReadonlyMap<string, readonly ZonaDelEjercicio[]>): Reparto {
  const d: DistribucionDeLaFase = distribucionPorMusculo(
    sesiones.map((s) => ({
      dias: diasDe(agenda, s.sessionId),
      ejercicios: s.prescriptions.filter((p) => !cardioDe(p)).map((p) => ({ zonas: zonas.get(citados[p.exerciseVersionId]?.exerciseId ?? '') ?? [], seriesEfectivas: seriesEfectivasDe(p) })),
    })),
  );
  return { zonas: d.zonas.filter((z) => z.series > 0).sort((a, b) => b.series - a.series), pares: equilibrios(d), maximo: d.maximo, sesionesSinDias: d.sesionesSinDias, sinMusculos: d.ejerciciosSinZonas };
}
