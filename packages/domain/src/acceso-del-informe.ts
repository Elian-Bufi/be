/**
 * DL-236 · qué acceso pide cada gráfico de un informe de revisión (RN-INF-04: solo entra lo que el control de accesos deja
 * leer, y al reabrirlo se redibuja con el acceso de ese momento). Va aparte de `informe-de-revision.ts` porque lee el
 * catálogo de series y el registro de los sugeridos, que los contratos de Nutrición y Entrenamiento no pueden importar.
 */
import type { Alcance } from './alcance';
import type { GraficoDelEnfoque } from './grafico-guardado';
import { graficoSugerido } from './graficos-sugeridos';
import { serieDisponible } from './series-disponibles';

export interface AccesoDelGrafico {
  /** Los alcances que tiene que permitir el PDP con esa persona (el área de cada serie: los g/kg piden dos). */
  readonly alcances: readonly Alcance[];
  /** Si dibuja el registro diario de la persona: lo ve quien recibe sus hábitos (DL-209; DL-165 D-9). */
  readonly habitos: boolean;
}

/**
 * Lo que pide un gráfico de Analizar para verse: los alcances de sus series (de un sugerido, los del registro; una medida
 * del cuerpo suma Antropometría) y si alguna es del registro diario. Una serie que no existe no pide nada: la valida antes
 * `problemasDelInforme`.
 */
export function accesoDelGrafico(g: GraficoDelEnfoque): AccesoDelGrafico {
  const alcances = new Set<Alcance>();
  let habitos = false;
  const series = g.kind === 'SUGGESTED' ? [...(graficoSugerido(g.chartId)?.series ?? []), ...(g.bodyMetric ? [g.bodyMetric] : [])] : g.series.map((s) => s.metricId);
  if (g.kind === 'SUGGESTED') for (const a of graficoSugerido(g.chartId)?.alcances ?? []) alcances.add(a);
  for (const id of series) {
    const s = serieDisponible(id);
    if (!s) continue;
    for (const a of s.acceso.alcances) alcances.add(a);
    if (s.acceso.caso === 'HABITOS_COMPARTIDOS') habitos = true;
  }
  return { alcances: [...alcances].sort(), habitos };
}

/** Si el gráfico se puede ver con lo que hoy se permite: todos sus alcances y, si los pide, los hábitos. */
export function graficoVisible(a: AccesoDelGrafico, permitidos: ReadonlySet<Alcance>, recibeLosHabitos: boolean): boolean {
  return a.alcances.every((x) => permitidos.has(x)) && (!a.habitos || recibeLosHabitos);
}
