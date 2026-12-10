'use client';

/**
 * DL-240 · la instantánea de los gráficos del informe: armarla al registrar (con las mismas lecturas que dibujaron los
 * gráficos del armado) y dibujarla en las salidas, al instante y sin volver a pedir nada. Los colores son los tokens del
 * tema de cada salida (la presentación y el recap en Azul noche, el PDF en Claro); el recap usa el cian y el violeta.
 */
import { claveDelGraficoDelInforme, type GraficoDeLaInstantanea, type InformeDeRevision, type InstantaneaDeLosGraficos, LIMITES_DE_LA_INSTANTANEA } from '@be/domain';
import type { Resultado } from '../../../../lib/api';
import { leerSerieDelCatalogo } from '../graficos/lecturas';
import { REGISTRO_DE_GRAFICOS } from '../graficos/registros';
import type { SenalDibujable } from '../graficos/senales-en-el-grafico';
import { fechaDelEje, geometriaDeLaInstantanea, MEDIDAS_DEL_RECAP, MEDIDAS_POR_OMISION, valorDelEje, type Medidas } from './instantanea-reglas';

interface Lectura {
  readonly token: string;
  readonly asesoradoId: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
}

/**
 * Las series de cada gráfico de los hallazgos, ya calculadas, con la fecha de los datos. Lo que no se pudo leer (sin acceso,
 * sin datos o una serie que pide algo que el gráfico guardado no trae) no entra: esa salida lo dibuja en vivo.
 */
export async function armarLaInstantanea(lectura: Lectura, informe: InformeDeRevision, hoy: string): Promise<InstantaneaDeLosGraficos | null> {
  const charts: GraficoDeLaInstantanea[] = [];
  const vistas = new Set<string>();
  for (const h of informe.findings) {
    if (h.evidence?.kind !== 'CHARTS') continue;
    for (const g of h.evidence.charts) {
      const key = claveDelGraficoDelInforme(g);
      if (vistas.has(key) || charts.length >= LIMITES_DE_LA_INSTANTANEA.graficos) continue;
      vistas.add(key);
      const refs =
        g.kind === 'CUSTOM'
          ? g.series
          : (REGISTRO_DE_GRAFICOS.grafico(g.chartId)?.series ?? []).map((metricId) => ({ metricId, exerciseKey: g.exercise?.kind === 'FIXED' ? g.exercise.exerciseKey : null, setIndex: g.exercise?.kind === 'FIXED' ? g.exercise.setIndex : null, unit: g.exercise?.kind === 'FIXED' ? g.exercise.unit : null }));
      const periodo = { desde: h.evidence.period.start, hasta: h.evidence.period.end, hoy, desdeElVinculo: null };
      const series: GraficoDeLaInstantanea['series'][number][] = [];
      for (const ref of refs.slice(0, LIMITES_DE_LA_INSTANTANEA.seriesPorGrafico)) {
        try {
          const estado = await leerSerieDelCatalogo({ ...lectura, periodo }, ref, 'DAY');
          if (estado.tipo !== 'lista') continue;
          const s = estado.serie;
          series.push({
            metricId: ref.metricId,
            label: (s.label || ref.metricId).slice(0, 120),
            unit: (s.unit ?? '').slice(0, 40),
            points: s.points
              .filter((p) => p.date >= periodo.desde && p.date <= periodo.hasta)
              .slice(0, LIMITES_DE_LA_INSTANTANEA.puntosPorSerie)
              .map((p) => [p.date, p.value ?? null] as [string, number | null]),
          });
        } catch {
          // Una serie que no se pudo leer no entra; el gráfico se dibuja con las otras o en vivo.
        }
      }
      const title = g.kind === 'CUSTOM' ? g.title : (REGISTRO_DE_GRAFICOS.grafico(g.chartId)?.titulo ?? 'Gráfico');
      if (series.length > 0) charts.push({ key, title: title.slice(0, 120), period: { start: h.evidence.period.start, end: h.evidence.period.end }, series });
    }
  }
  return charts.length > 0 ? { dataAsOf: hoy, charts } : null;
}

export type VarianteDeLaInstantanea = 'presentacion' | 'pdf' | 'recap';

const COLORES: Readonly<Record<VarianteDeLaInstantanea, readonly string[]>> = {
  presentacion: ['var(--metrica-1)', 'var(--metrica-2)', 'var(--metrica-3)', 'var(--metrica-4)'],
  pdf: ['var(--metrica-1)', 'var(--metrica-2)', 'var(--metrica-3)', 'var(--metrica-4)'],
  // El recap, como el tablero 11: cian y violeta sobre Azul noche.
  recap: ['var(--cian)', 'var(--metrica-2)', 'var(--metrica-3)', 'var(--metrica-4)'],
};

/** Un gráfico guardado, dibujado: un carril por serie, el eje de fechas y las señales (tramos y días) sobre todos. */
export function GraficoDeLaInstantanea({
  grafico,
  senales,
  variante,
  primerColor = 0,
}: {
  grafico: GraficoDeLaInstantanea;
  senales: readonly SenalDibujable[];
  variante: VarianteDeLaInstantanea;
  /** El color de la primera serie: cada gráfico alineado empieza en el suyo, así no se confunden. */
  primerColor?: number;
}) {
  const medidas: Medidas = variante === 'recap' ? MEDIDAS_DEL_RECAP : MEDIDAS_POR_OMISION;
  const geo = geometriaDeLaInstantanea(grafico, medidas);
  const colores = COLORES[variante];
  const abajo = geo.alto - medidas.altoDelEje;
  const descripcion = `${grafico.title}, ${grafico.series.map((s) => s.label).join(', ')}, del ${fechaDelEje(grafico.period.start)} al ${fechaDelEje(grafico.period.end)}`;
  return (
    <figure className={`instantanea instantanea--${variante}`} data-instantanea={grafico.key}>
      <figcaption className="instantanea__titulo">{grafico.title}</figcaption>
      <svg className="instantanea__svg" viewBox={`0 0 ${medidas.ancho} ${geo.alto}`} width="100%" role="img" aria-label={descripcion}>
        {senales.map((s) =>
          s.tipo === 'TRAMO' ? (
            <g key={s.letra} className="instantanea__senal">
              <rect x={geo.xDe(s.desde) - geo.porDia / 2} y={4} width={geo.xDe(s.hasta) - geo.xDe(s.desde) + geo.porDia} height={abajo - 4} rx={8} className="instantanea__tramo" />
              <circle cx={geo.xDe(s.desde) - geo.porDia / 2 + 14} cy={16} r={11} className="instantanea__letra-fondo" />
              <text x={geo.xDe(s.desde) - geo.porDia / 2 + 14} y={16} className="instantanea__letra" textAnchor="middle" dominantBaseline="central">
                {s.letra}
              </text>
            </g>
          ) : (
            <g key={s.letra} className="instantanea__senal">
              <line x1={geo.xDe(s.desde)} x2={geo.xDe(s.desde)} y1={4} y2={abajo} className="instantanea__punto-de-senal" />
              <circle cx={geo.xDe(s.desde)} cy={16} r={11} className="instantanea__letra-fondo" />
              <text x={geo.xDe(s.desde)} y={16} className="instantanea__letra" textAnchor="middle" dominantBaseline="central">
                {s.letra}
              </text>
            </g>
          ),
        )}
        {geo.carriles.map((c, k) => {
          const color = colores[(k + primerColor) % colores.length]!;
          return (
            <g key={k} className="instantanea__carril">
              <text x={medidas.margenIzquierdo} y={c.arriba - 8} className="instantanea__rotulo">
                {c.etiqueta}
                {c.unidad ? ` · ${c.unidad}` : ''}
              </text>
              <line x1={medidas.margenIzquierdo} x2={medidas.ancho - medidas.margenDerecho} y1={c.yDe(c.minimo)} y2={c.yDe(c.minimo)} className="instantanea__base" />
              <text x={medidas.margenIzquierdo - 8} y={c.yDe(c.maximo / 1.08)} className="instantanea__valor-del-eje" textAnchor="end" dominantBaseline="central">
                {valorDelEje(c.maximo / 1.08)}
              </text>
              <text x={medidas.margenIzquierdo - 8} y={c.yDe(c.minimo)} className="instantanea__valor-del-eje" textAnchor="end" dominantBaseline="central">
                {valorDelEje(c.minimo)}
              </text>
              {c.tramos.map((t, j) => (t.length > 1 ? <polyline key={j} points={t.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={color} className="instantanea__linea" /> : null))}
              {c.puntos.map((p) => (
                <circle key={p.fecha} cx={p.x} cy={p.y} r={variante === 'recap' ? 6 : 4} fill={color} />
              ))}
              {c.huecos.map((x) => (
                <circle key={x} cx={x} cy={c.yDe(c.minimo)} r={variante === 'recap' ? 6 : 4} className="instantanea__hueco" />
              ))}
            </g>
          );
        })}
        {geo.marcasDelEje.map((m, k) => (
          <text key={m.fecha} x={m.x} y={geo.alto - 8} className="instantanea__fecha" textAnchor={k === 0 ? 'start' : k === geo.marcasDelEje.length - 1 ? 'end' : 'middle'}>
            {fechaDelEje(m.fecha)}
          </text>
        ))}
      </svg>
    </figure>
  );
}
