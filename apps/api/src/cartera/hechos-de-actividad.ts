import type { Alcance, Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

export interface Actividad {
  readonly lastActivityAt: string | null;
  readonly activityCount: number;
}
export const SIN_ACTIVIDAD: Actividad = { lastActivityAt: null, activityCount: 0 };

/** Un grupo de `groupBy` por asesorado: cuántos registros y el último, en el período. */
interface GrupoDeActividad {
  readonly asesoradoId: string;
  readonly _count: { readonly _all: number };
  readonly _max: { readonly momentoDeOcurrencia: Date | null };
}

/** La clave de una persona en un área, para los hechos que se leen por conjuntos. */
export const clavePar = (asesoradoId: string, alcance: Alcance): string => `${alcance}|${asesoradoId}`;

/**
 * La actividad registrada con un profesional, por persona y área, una sentencia por área: la leen la cartera (API-CAR-01, en
 * un período) y los seguimientos (API-CAR-02, sin cota), con una sola definición de qué es actividad. Recibe por área
 * exactamente los asesorados que el PDP permitió; una persona sin registros no está en el resultado.
 */
export async function actividadPorConjuntos(tx: Tx, profesionalId: string, ids: Readonly<Record<Alcance, readonly string[]>>, lapso?: { gte?: Date; lt?: Date }): Promise<Map<string, Actividad>> {
  const enElLapso = lapso ? { momentoDeOcurrencia: lapso } : {};
  const actividad = new Map<string, Actividad>();
  const anotar = (alcance: Alcance, grupos: readonly GrupoDeActividad[]): void => {
    for (const g of grupos) actividad.set(clavePar(g.asesoradoId, alcance), { lastActivityAt: g._max.momentoDeOcurrencia?.toISOString() ?? null, activityCount: g._count._all });
  };
  if (ids.NUTRICION.length > 0) {
    // DL-121: una ingesta anulada por su titular no es actividad.
    const comidas = await tx.ingestaNutricional.groupBy({
      by: ['asesoradoId'],
      where: { asesoradoId: { in: [...ids.NUTRICION] }, versionDePlan: { plan: { profesionalId } }, anulacion: { is: null }, ...enElLapso },
      _count: { _all: true },
      _max: { momentoDeOcurrencia: true },
    });
    anotar('NUTRICION', comidas);
  }
  if (ids.ENTRENAMIENTO.length > 0) {
    const sesiones = await tx.ejecucionDeEntrenamiento.groupBy({
      by: ['asesoradoId'],
      where: { asesoradoId: { in: [...ids.ENTRENAMIENTO] }, versionDePlan: { plan: { profesionalId } }, ...enElLapso },
      _count: { _all: true },
      _max: { momentoDeOcurrencia: true },
    });
    anotar('ENTRENAMIENTO', sesiones);
  }
  if (ids.ANTROPOMETRIA.length > 0) {
    // Solo las REGISTRADAS son un dato (REG-06-214 inciso 4), como en API-DSH-03.
    const tomas = await tx.evaluacionAntropometrica.groupBy({
      by: ['asesoradoId'],
      where: { profesionalId, asesoradoId: { in: [...ids.ANTROPOMETRIA] }, estado: 'REGISTRADA', ...enElLapso },
      _count: { _all: true },
      _max: { momentoDeOcurrencia: true },
    });
    anotar('ANTROPOMETRIA', tomas);
  }
  return actividad;
}
