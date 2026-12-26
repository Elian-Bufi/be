/**
 * DL-253 · los gráficos de una revisión como los puede leer la persona (API-INF-07): los que miró el profesional, sin las
 * series que el catálogo declara solo de él (`soloProfesional`: el 1RM que estima BE, DL-171). Un gráfico que se queda sin
 * series no va: la app dice que falta, y no lo completa.
 */
import { serieDisponible, type InstantaneaDeLosGraficos } from '@be/domain';

export function instantaneaParaLaPersona(instantanea: InstantaneaDeLosGraficos | null): InstantaneaDeLosGraficos | null {
  if (!instantanea) return null;
  const charts = instantanea.charts.flatMap((g) => {
    const series = g.series.filter((s) => serieDisponible(s.metricId, s.unit)?.acceso.soloProfesional !== true);
    return series.length > 0 ? [{ ...g, series }] : [];
  });
  return charts.length > 0 ? { ...instantanea, charts } : null;
}
