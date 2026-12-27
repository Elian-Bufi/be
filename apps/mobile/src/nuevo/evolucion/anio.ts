/**
 * El último año de mediciones de la persona, en una sola respuesta. La API (API-ANT-06) lee de a 92 días como mucho: se
 * piden cuatro tramos seguidos y se unen acá, así una pantalla puede mostrar todas las tomas del año.
 *
 * - **Si un tramo falla, falla la lectura.** Un año con un agujero que la persona no ve sería decir algo que no se sabe.
 * - **Los grupos de comparabilidad se vuelven a nombrar.** La API los numera en cada respuesta («cmp-1»): el mismo número
 *   puede ser otro grupo en el tramo de al lado. Al unir, dos puntos son del mismo grupo solo si comparten protocolo,
 *   método y unidad (REG-06-162).
 * - **Los días sin medición siguen siendo huecos,** también los de un tramo en el que la medida no aparece. No se completa,
 *   no se arrastra y no se interpola nada (REG-06-165/166).
 */
import type { EvolucionResponse, Resultado } from '@be/domain';
import { sumarDias } from '../inicio/dia';

export type DatosDeEvolucion = EvolucionResponse['data'];
type Serie = DatosDeEvolucion['metrics'][number];
type Punto = Serie['series'][number];
type Hueco = Serie['gaps'][number];
type Grupo = Serie['comparability']['groups'][number];

/** Lo más que acepta la API en un pedido. */
export const DIAS_POR_TRAMO = 92;
/** Los tramos que se leen: 90 días (los de siempre) y tres de 92. Son 366 días: un año entero, también si es bisiesto. */
export const TRAMOS_HACIA_ATRAS = 3;

export interface ApiDelAnio {
  miEvolucionAntropometrica(token: string, periodo?: { periodStart: string; periodEnd: string }): Promise<Resultado<EvolucionResponse>>;
}

/** Los tramos anteriores al que empieza en `inicio`, del más nuevo al más viejo. */
export function tramosAnteriores(inicio: string, cuantos = TRAMOS_HACIA_ATRAS): readonly { readonly periodStart: string; readonly periodEnd: string }[] {
  const tramos: { periodStart: string; periodEnd: string }[] = [];
  let fin = sumarDias(inicio, -1);
  for (let i = 0; i < cuantos; i++) {
    const desde = sumarDias(fin, -(DIAS_POR_TRAMO - 1));
    tramos.push({ periodStart: desde, periodEnd: fin });
    fin = sumarDias(desde, -1);
  }
  return tramos;
}

/** El primer pedido va solo: dice hasta dónde llega «hoy» para la API y, si no hay acceso, no se pide nada más. */
export async function leerMiAnio(api: ApiDelAnio, token: string): Promise<Resultado<DatosDeEvolucion>> {
  const ultimo = await api.miEvolucionAntropometrica(token);
  if (!ultimo.ok) return ultimo;
  const anteriores = await Promise.all(tramosAnteriores(ultimo.datos.data.period.start).map((p) => api.miEvolucionAntropometrica(token, p)));
  const partes: DatosDeEvolucion[] = [ultimo.datos.data];
  for (const r of anteriores) {
    if (!r.ok) return r;
    partes.push(r.datos.data);
  }
  return { ok: true, datos: unirTramos(partes) };
}

const claveDelGrupo = (g: Grupo): string => `${g.protocolVersionId}|${g.methodVersionId ?? ''}|${g.unit}`;

/** Por qué dos puntos seguidos de tramos distintos no se comparan: lo mismo que la API dice adentro de un tramo. */
function motivos(antes: Grupo | undefined, ahora: Grupo | undefined): Punto['incomparableWithPrevious'] {
  if (!antes || !ahora) return [];
  const lista: Punto['incomparableWithPrevious'] = [];
  if (antes.protocolVersionId !== ahora.protocolVersionId) lista.push('PROTOCOL');
  if (antes.methodVersionId !== ahora.methodVersionId) lista.push('METHOD');
  if (antes.unit !== ahora.unit) lista.push('UNIT');
  return lista;
}

/** Dos huecos pegados son uno: el corte entre tramos no es un dato. */
function unirHuecos(huecos: readonly Hueco[]): Hueco[] {
  const unidos: Hueco[] = [];
  for (const h of huecos) {
    const ultimo = unidos[unidos.length - 1];
    if (ultimo && sumarDias(ultimo.to, 1) === h.from) unidos[unidos.length - 1] = { ...ultimo, to: h.to, days: ultimo.days + h.days };
    else unidos.push(h);
  }
  return unidos;
}

const diasDe = (p: DatosDeEvolucion['period']): number => Math.round((Date.parse(`${p.end}T12:00:00Z`) - Date.parse(`${p.start}T12:00:00Z`)) / 86_400_000) + 1;

/** Une tramos seguidos, en cualquier orden, en una respuesta con la misma forma que la de la API. */
export function unirTramos(partes: readonly DatosDeEvolucion[]): DatosDeEvolucion {
  const orden = [...partes].sort((a, b) => a.period.start.localeCompare(b.period.start));
  const primera = orden[0]!;
  const ultima = orden[orden.length - 1]!;
  const nombres = new Map<string, string>();
  const nombreNuevo = (g: Grupo): string => {
    const clave = claveDelGrupo(g);
    if (!nombres.has(clave)) nombres.set(clave, `cmp-${nombres.size + 1}`);
    return nombres.get(clave)!;
  };
  const metricas = [...new Set(orden.flatMap((p) => p.metrics.map((m) => m.metricCode)))].sort();
  const metrics = metricas.map((metricCode): Serie => {
    const series: Punto[] = [];
    const huecos: Hueco[] = [];
    const grupos = new Map<string, Grupo>();
    for (const parte of orden) {
      const m = parte.metrics.find((x) => x.metricCode === metricCode);
      if (!m) {
        huecos.push({ from: parte.period.start, to: parte.period.end, state: 'NO_DATA', days: diasDe(parte.period) });
        continue;
      }
      huecos.push(...m.gaps);
      const deEsteTramo = new Map(m.comparability.groups.map((g) => [g.comparabilityGroup, { ...g, comparabilityGroup: nombreNuevo(g) }]));
      for (const g of deEsteTramo.values()) grupos.set(g.comparabilityGroup, g);
      m.series.forEach((p, i) => {
        const grupo = deEsteTramo.get(p.comparabilityGroup);
        const anterior = series[series.length - 1];
        const incomparableWithPrevious = i === 0 && anterior ? motivos(grupos.get(anterior.comparabilityGroup), grupo) : p.incomparableWithPrevious;
        series.push({ ...p, comparabilityGroup: grupo?.comparabilityGroup ?? p.comparabilityGroup, incomparableWithPrevious });
      });
    }
    return { metricCode, series, gaps: unirHuecos(huecos), comparability: { groups: [...grupos.values()] } };
  });
  return {
    adviseeId: ultima.adviseeId,
    period: { start: primera.period.start, end: ultima.period.end, timeZone: ultima.period.timeZone },
    metrics,
    partialView: orden.some((p) => p.partialView),
    honesty: { interpolated: false, imputed: false, carriedForward: false },
  };
}
