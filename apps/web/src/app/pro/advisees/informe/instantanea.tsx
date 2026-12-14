'use client';

/**
 * DL-240 · la instantánea de los gráficos del informe: armarla al registrar (con las mismas lecturas que dibujaron los
 * gráficos del armado) y dibujarla en las salidas, al instante y sin volver a pedir nada. Los colores son los tokens del
 * tema de cada salida (la presentación y el recap en Azul noche, el PDF en Claro); el recap usa el cian y el violeta.
 *
 * DL-244 · además de lo registrado, lo indicado: la línea del objetivo de Nutrición (los escalones del objetivo que lee el
 * gráfico, uno por versión) y la franja del rango que planteó el profesional en Entrenamiento (las de GR-03, por versión
 * del plan: la carga en su unidad, las repeticiones y el RIR). El ejercicio «más registrado» se resuelve como en el armado,
 * y la serie que se mira es la misma: la fija del gráfico o, sin una, la última de cada sesión.
 */
import {
  claveDelGraficoDelInforme,
  LIMITES_DE_LA_INSTANTANEA,
  numero,
  valoresDeLosPuntos,
  type GraficoDelEnfoque,
  type GraficoDeLaInstantanea,
  type InformeDeRevision,
  type InstantaneaDeLosGraficos,
  type LoIndicadoDeLaSerie,
  type Medida,
  type ReferenciaDeMetrica,
  type SerieAnalitica,
} from '@be/domain';
import type { Resultado } from '../../../../lib/api';
import type { FranjaDelCarril } from '../graficos/carriles';
import type { PeriodoDelGrafico } from '../graficos/eje-de-fechas';
import { seriesDeLaUltima } from '../graficos/entrenamiento/carga-repeticiones-y-rir';
import { observacionesDelPeriodo } from '../graficos/entrenamiento/comparador';
import { COPY_CARGA_REPETICIONES_Y_RIR as CRR } from '../graficos/entrenamiento/copy';
import { franjasDeLaUltima, franjasDeLoIndicado } from '../graficos/entrenamiento/franja-de-lo-indicado';
import { leerElComparador } from '../graficos/entrenamiento/lecturas-del-ejercicio';
import { leerDisponibles, leerSerieDelCatalogo, type DisponiblesLeidos } from '../graficos/lecturas';
import { escalonesDelObjetivo } from '../graficos/nutricion/temporadas';
import { conCarga, ejercicioResuelto } from '../graficos/patrones/patrones';
import type { EjercicioDelGraficoElegido } from '../graficos/registro-de-graficos';
import { REGISTRO_DE_GRAFICOS } from '../graficos/registros';
import type { SenalDibujable } from '../graficos/senales-en-el-grafico';
import {
  anchoDelTexto,
  conDiasSinRegistro,
  fechaDelEje,
  geometriaDeLaInstantanea,
  graficoDelRecap,
  MEDIDAS_DE_LA_INSTANTANEA,
  partirLaLinea,
  type VarianteDeLaInstantanea,
} from './instantanea-reglas';

export type { VarianteDeLaInstantanea } from './instantanea-reglas';

interface Lectura {
  readonly token: string;
  readonly asesoradoId: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
}

type SerieGuardada = GraficoDeLaInstantanea['series'][number];
type Periodo = { readonly start: string; readonly end: string };

const GR_03 = 'entrenamiento.carga-repeticiones-y-rir';
const recortar = (texto: string, largo: number): string => (texto.length > largo ? texto.slice(0, largo) : texto);

/**
 * Las series de cada gráfico de los hallazgos, ya calculadas, con la fecha de los datos. Lo que no se pudo leer (sin acceso,
 * sin datos o una serie que pide algo que el gráfico guardado no trae) no entra: esa salida lo dibuja en vivo.
 */
export async function armarLaInstantanea(lectura: Lectura, informe: InformeDeRevision, hoy: string): Promise<InstantaneaDeLosGraficos | null> {
  const charts: GraficoDeLaInstantanea[] = [];
  const vistas = new Set<string>();
  // Lo disponible de cada período (los ejercicios y las versiones), una sola vez aunque lo pidan varios gráficos.
  const disponiblesPorPeriodo = new Map<string, Promise<DisponiblesLeidos | null>>();
  const disponibles = (periodo: PeriodoDelGrafico): Promise<DisponiblesLeidos | null> => {
    const clave = `${periodo.desde}|${periodo.hasta}`;
    if (!disponiblesPorPeriodo.has(clave))
      disponiblesPorPeriodo.set(
        clave,
        leerDisponibles({ ...lectura, periodo })
          .then((r) => r?.disponibles ?? null)
          .catch(() => null),
      );
    return disponiblesPorPeriodo.get(clave)!;
  };
  for (const h of informe.findings) {
    if (h.evidence?.kind !== 'CHARTS') continue;
    for (const g of h.evidence.charts) {
      const key = claveDelGraficoDelInforme(g);
      if (vistas.has(key) || charts.length >= LIMITES_DE_LA_INSTANTANEA.graficos) continue;
      vistas.add(key);
      const p = { start: h.evidence.period.start, end: h.evidence.period.end };
      const periodo: PeriodoDelGrafico = { desde: p.start, hasta: p.end, hoy, desdeElVinculo: null };
      try {
        const armado = await graficoParaGuardar(lectura, g, periodo, p, disponibles);
        if (armado && armado.series.length > 0) charts.push({ key, title: recortar(armado.title, 120), period: p, series: armado.series.slice(0, LIMITES_DE_LA_INSTANTANEA.seriesPorGrafico) });
      } catch {
        // Un gráfico que no se pudo leer no entra; la salida lo dibuja en vivo.
      }
    }
  }
  return charts.length > 0 ? { dataAsOf: hoy, charts } : null;
}

async function graficoParaGuardar(
  lectura: Lectura,
  g: GraficoDelEnfoque,
  periodo: PeriodoDelGrafico,
  p: Periodo,
  disponibles: (periodo: PeriodoDelGrafico) => Promise<DisponiblesLeidos | null>,
): Promise<{ readonly title: string; readonly series: SerieGuardada[] } | null> {
  if (g.kind === 'CUSTOM') return { title: g.title, series: await seriesDelCatalogo(lectura, periodo, p, g.series) };
  const registrado = REGISTRO_DE_GRAFICOS.grafico(g.chartId);
  if (!registrado) return null;
  let ejercicio: EjercicioDelGraficoElegido | null = null;
  if (g.exercise) {
    // El ejercicio, resuelto como en el armado: uno fijo, o «el más registrado» del período del gráfico.
    const d = await disponibles(periodo);
    const r = ejercicioResuelto(g.exercise, d?.ejercicios ?? null, registrado.requiere.listaV1, conCarga(registrado.id));
    if (r === null || r === 'NO_APLICA') return null;
    ejercicio = r;
  }
  const title = ejercicio ? `${ejercicio.nombre} · ${registrado.titulo}` : registrado.titulo;
  if (g.chartId === GR_03 && ejercicio) {
    const vigencias = (await disponibles(periodo))?.vigencias.entrenamiento ?? [];
    return { title, series: await seriesDeLaSerie(lectura, periodo, p, ejercicio, registrado.series, vigencias) };
  }
  const refs = registrado.series.map((metricId): ReferenciaDeMetrica => ({ metricId, exerciseKey: ejercicio?.exerciseKey ?? null, setIndex: ejercicio?.serie ?? null, unit: ejercicio?.unidad ?? null }));
  return { title, series: await seriesDelCatalogo(lectura, periodo, p, refs) };
}

/** Las series del catálogo de un gráfico; con un objetivo de Nutrición en cantidad, sus escalones como lo indicado. */
async function seriesDelCatalogo(lectura: Lectura, periodo: PeriodoDelGrafico, p: Periodo, refs: readonly ReferenciaDeMetrica[]): Promise<SerieGuardada[]> {
  const series: SerieGuardada[] = [];
  for (const ref of refs.slice(0, LIMITES_DE_LA_INSTANTANEA.seriesPorGrafico)) {
    try {
      const estado = await leerSerieDelCatalogo({ ...lectura, periodo }, ref, 'DAY');
      if (estado.tipo !== 'lista') continue;
      const unidad = recortar(estado.serie.unit ?? '', 40);
      const objetivo = estado.escalones.length > 0 ? escalonesDelObjetivo(estado.escalones, p.start, p.end, 0) : [];
      const indicado: LoIndicadoDeLaSerie | null =
        objetivo.length > 0
          ? {
              kind: 'TARGET',
              steps: objetivo.slice(0, LIMITES_DE_LA_INSTANTANEA.tramosDeLoIndicado).map((t) => ({ start: t.desde, end: t.hasta, low: t.valor, high: t.valor, label: recortar(`Objetivo · ${numero(t.valor)} ${unidad}`.trim(), 120) })),
            }
          : null;
      series.push(serieGuardada(ref.metricId, estado.serie.label || ref.metricId, unidad, estado.serie, p, indicado));
    } catch {
      // Una serie que no se pudo leer no entra; el gráfico se dibuja con las otras o en vivo.
    }
  }
  return series;
}

/**
 * GR-03 · la carga, las repeticiones y el RIR de la serie que se mira (la fija del gráfico o, sin una, la última de cada
 * sesión, como el armado), cada una con la franja de lo indicado de la versión que rigió (DL-244): la carga solo en la
 * unidad de lo sugerido (un % RM no se convierte), las repeticiones y el RIR.
 */
async function seriesDeLaSerie(
  lectura: Lectura,
  periodo: PeriodoDelGrafico,
  p: Periodo,
  ejercicio: EjercicioDelGraficoElegido,
  metricas: readonly string[],
  vigencias: Parameters<typeof franjasDeLoIndicado>[1]['vigencias'],
): Promise<SerieGuardada[]> {
  const comparador = await leerElComparador({ ...lectura, periodo });
  const observaciones = comparador.tipo === 'lista' ? observacionesDelPeriodo(comparador.ejecuciones, ejercicio.exerciseKey, comparador.objetivosPorVersion, p.start, p.end) : [];
  const que = ejercicio.serie ?? 'ULTIMA';
  let carga: SerieAnalitica | null = null;
  let repeticiones: SerieAnalitica | null = null;
  let rir: SerieAnalitica | null = null;
  let franjas: (m: Medida) => FranjaDelCarril[] = () => [];
  if (que === 'ULTIMA') {
    if (comparador.tipo !== 'lista') return [];
    const u = seriesDeLaUltima(observaciones, ejercicio.unidad);
    ({ carga, repeticiones, rir } = u.series);
    franjas = (medida) => franjasDeLaUltima(observaciones, u.numeros, { medida, vigencias, desde: p.start, hasta: p.end });
  } else {
    const leer = async (metricId: string | undefined): Promise<SerieAnalitica | null> => {
      if (!metricId) return null;
      const estado = await leerSerieDelCatalogo({ ...lectura, periodo }, { metricId, exerciseKey: ejercicio.exerciseKey, setIndex: que, unit: ejercicio.unidad }, 'DAY');
      return estado.tipo === 'lista' ? estado.serie : null;
    };
    [carga, repeticiones, rir] = await Promise.all([leer(metricas.find((m) => m.endsWith('.carga'))), leer(metricas.find((m) => m.endsWith('.repeticiones'))), leer(metricas.find((m) => m.endsWith('.rir')))]);
    if (comparador.tipo === 'lista') franjas = (medida) => franjasDeLoIndicado(observaciones, { serie: que, medida, vigencias, desde: p.start, hasta: p.end });
  }
  const conFranja = (m: Medida | null): LoIndicadoDeLaSerie | null => {
    const f = m ? franjas(m) : [];
    return f.length > 0 ? { kind: 'RANGE', steps: f.slice(0, LIMITES_DE_LA_INSTANTANEA.tramosDeLoIndicado).map((x) => ({ start: x.desde, end: x.hasta, low: x.minimo, high: x.maximo, label: recortar(x.rotulo, 120) })) } : null;
  };
  const series: SerieGuardada[] = [];
  if (carga && ejercicio.unidad) series.push(serieGuardada('entrenamiento.carga', CRR.carga(que), ejercicio.unidad, carga, p, conFranja({ variable: 'carga', unidad: ejercicio.unidad })));
  if (repeticiones) series.push(serieGuardada('entrenamiento.repeticiones', CRR.repeticiones(que), 'rep', repeticiones, p, conFranja({ variable: 'repeticiones' })));
  if (rir) series.push(serieGuardada('entrenamiento.rir', CRR.rir(que), '', rir, p, conFranja({ variable: 'rir' })));
  // Sin ningún valor en el período, no hay nada que guardar: la salida lo dibuja en vivo, con su «sin datos».
  return series.some((s) => /\d/.test(s.values)) ? series : [];
}

function serieGuardada(metricId: string, label: string, unit: string, s: SerieAnalitica, p: Periodo, indicado: LoIndicadoDeLaSerie | null): SerieGuardada {
  return {
    metricId,
    label: recortar(label, 120),
    unit: recortar(unit, 40),
    values: valoresDeLosPuntos(
      s.points.map((x) => [x.date, x.value ?? null] as const),
      p,
    ),
    ...(indicado ? { indicated: indicado } : {}),
  };
}

const COLORES: Readonly<Record<VarianteDeLaInstantanea, readonly string[]>> = {
  presentacion: ['var(--metrica-1)', 'var(--metrica-2)', 'var(--metrica-3)', 'var(--metrica-4)'],
  pdf: ['var(--metrica-1)', 'var(--metrica-2)', 'var(--metrica-3)', 'var(--metrica-4)'],
  // El recap, como el tablero 11: cian y violeta sobre Azul noche.
  recap: ['var(--cian)', 'var(--metrica-2)', 'var(--metrica-3)', 'var(--metrica-4)'],
};

/** Una ficha de la leyenda, con la marca dibujada como en el gráfico (la misma franja, el mismo trazo). */
function FichaDeLaLeyenda({ marca, texto }: { marca: 'objetivo' | 'franja' | 'hueco' | 'revision'; texto: string }) {
  return (
    <li className="instantanea__ficha" data-ficha={marca}>
      <svg viewBox="0 0 28 16" width="28" height="16" aria-hidden="true">
        {marca === 'objetivo' ? <line x1="2" x2="26" y1="8" y2="8" className="instantanea__objetivo" /> : null}
        {marca === 'franja' ? <rect x="1" y="2" width="26" height="12" rx="2" className="instantanea__franja" /> : null}
        {marca === 'hueco' ? <circle cx="14" cy="8" r="5" className="instantanea__hueco" /> : null}
        {marca === 'revision' ? <rect x="1" y="1" width="26" height="14" rx="3" className="instantanea__revision" /> : null}
      </svg>
      {texto}
    </li>
  );
}

/**
 * Un gráfico guardado, dibujado: un panel por serie, lo indicado detrás, el eje de fechas y las señales sobre todos. Con
 * `revision`, si el gráfico muestra semanas de antes («Mostrar desde»), el período de la revisión va resaltado y lo de
 * antes, más tenue.
 */
export function GraficoDeLaInstantanea({
  grafico: completo,
  senales,
  variante,
  primerColor = 0,
  cuantos = 1,
  datosAl,
  revision = null,
}: {
  grafico: GraficoDeLaInstantanea;
  senales: readonly SenalDibujable[];
  variante: VarianteDeLaInstantanea;
  /** El color de la primera serie: cada gráfico alineado empieza en el suyo, así no se confunden. */
  primerColor?: number;
  /** Los gráficos alineados del hallazgo: se reparten el alto. */
  cuantos?: number;
  /** El día de los datos de la instantánea: después, un día sin dato todavía no es un día sin registro. */
  datosAl?: string | undefined;
  /** El período de la revisión (el del informe). */
  revision?: { readonly start: string; readonly end: string } | null;
}) {
  const m = MEDIDAS_DE_LA_INSTANTANEA[variante];
  const grafico = variante === 'recap' ? graficoDelRecap(completo) : completo;
  const geo = geometriaDeLaInstantanea(grafico, m, { senales, cuantos, revision, ...(datosAl ? { datosAl } : {}) });
  const colores = COLORES[variante];
  const descripcion = `${grafico.title}, ${grafico.series.map((s) => s.label).join(', ')}, del ${fechaDelEje(grafico.period.start)} al ${fechaDelEje(grafico.period.end)}`;
  const conObjetivo = grafico.series.some((s) => s.indicated?.kind === 'TARGET');
  const conHuecos = conDiasSinRegistro(geo);
  const r = geo.revision;
  // Lo de antes de la revisión, más tenue: los puntos, los días sin registro y los valores escritos, por su fecha; la línea
  // y lo indicado, partidos donde empieza la revisión.
  const antes = (fecha: string) => (r && fecha < r.desde ? 'instantanea__antes' : undefined);
  const alto = geo.abajo - geo.arriba;
  // En la diapositiva, el título de un gráfico de varios paneles va en una línea: si no entra, sin lo que sigue a « · »
  // (la pregunta del gráfico), nunca cortado a mitad de frase. Lo completo queda en la descripción.
  const titulo = variante === 'presentacion' && geo.carriles.length > 1 && anchoDelTexto(grafico.title, 22) > m.ancho ? grafico.title.split(' · ')[0]! : grafico.title;
  return (
    <figure className={`instantanea instantanea--${variante}`} data-instantanea={grafico.key} data-carriles={geo.carriles.length}>
      <figcaption className="instantanea__cabecera">
        <span className="instantanea__titulo" title={titulo === grafico.title ? undefined : grafico.title}>
          {titulo}
        </span>
        {conObjetivo || geo.rotulosDeLoIndicado.length > 0 || conHuecos || (r && !r.rotulo) ? (
          <ul className="instantanea__leyenda" aria-label="Cómo se lee">
            {r && !r.rotulo ? <FichaDeLaLeyenda marca="revision" texto="Esta revisión" /> : null}
            {conObjetivo ? <FichaDeLaLeyenda marca="objetivo" texto="Objetivo del plan" /> : null}
            {geo.rotulosDeLoIndicado.map((t) => (
              <FichaDeLaLeyenda key={t} marca="franja" texto={t} />
            ))}
            {conHuecos ? <FichaDeLaLeyenda marca="hueco" texto="Sin registro: no es cero" /> : null}
          </ul>
        ) : null}
      </figcaption>
      <svg className="instantanea__svg" viewBox={`0 0 ${m.ancho} ${geo.alto}`} width="100%" role="img" aria-label={descripcion}>
        {/* «Esta revisión», detrás de todo: del primer día de la revisión al final. */}
        {r ? (
          <g className="instantanea__de-la-revision" data-revision={r.desde}>
            <rect x={r.x} y={geo.arriba} width={geo.derecha - r.x} height={alto} className="instantanea__revision" />
            <line x1={r.x} x2={r.x} y1={geo.arriba} y2={geo.abajo} className="instantanea__revision-borde" />
            {r.rotulo ? (
              <text x={r.rotulo.x} y={r.rotulo.y} textAnchor={r.rotulo.ancla} className="instantanea__rotulo-revision" fontSize={m.letraChica}>
                {r.rotulo.texto}
              </text>
            ) : null}
          </g>
        ) : null}
        {/* La grilla suave y la escala de cada panel, con valores redondos. */}
        {geo.carriles.map((c, k) => (
          <g key={`escala-${k}`} className="instantanea__escala">
            {c.escala.map((e) => (
              <g key={e.texto}>
                <line x1={geo.izquierda} x2={geo.derecha} y1={e.y} y2={e.y} className="instantanea__grilla" />
                <text x={geo.izquierda - 10} y={e.y} className="instantanea__valor-del-eje" textAnchor="end" dominantBaseline="central" fontSize={m.letraChica}>
                  {e.texto}
                </text>
              </g>
            ))}
          </g>
        ))}
        {/* Las señales, detrás de los datos: un tramo es un solo recuadro sobre todos los paneles; la letra, donde la dejó la
            geometría (ningún número la tapa). */}
        {senales.map((s, i) => {
          const l = geo.letras[i]!;
          const letra = (
            <>
              <circle cx={l.x} cy={l.y} r={m.letra * 0.62} className="instantanea__letra-fondo" />
              <text x={l.x} y={l.y} className="instantanea__letra" textAnchor="middle" dominantBaseline="central" fontSize={m.letraChica}>
                {s.letra}
              </text>
            </>
          );
          return s.tipo === 'TRAMO' ? (
            <g key={s.letra} className="instantanea__senal">
              <rect x={geo.xDe(s.desde) - geo.porDia / 2} y={geo.arriba} width={geo.xDe(s.hasta) - geo.xDe(s.desde) + geo.porDia} height={alto} rx={m.radio + 2} className="instantanea__tramo" />
              {letra}
            </g>
          ) : (
            <g key={s.letra} className="instantanea__senal">
              <line x1={geo.xDe(s.desde)} x2={geo.xDe(s.desde)} y1={geo.arriba} y2={geo.abajo} className="instantanea__punto-de-senal" />
              {letra}
            </g>
          );
        })}
        {geo.carriles.map((c, k) => {
          const color = colores[(k + primerColor) % colores.length]!;
          const lineas = c.tramos.flatMap((t) => (r ? [partirLaLinea(t, r.x)] : [{ antes: [], despues: [...t] }]));
          return (
            <g key={k} className="instantanea__carril" data-carril={grafico.series[k]?.metricId}>
              <text x={geo.izquierda} y={c.arriba - m.letra * 0.55} className="instantanea__rotulo" fontSize={m.letra}>
                {c.etiqueta}
                {c.unidad ? <tspan className="instantanea__unidad"> · {c.unidad}</tspan> : null}
              </text>
              {/* Lo indicado, detrás de lo registrado: la franja (también angosta, para un valor solo) o la línea del objetivo. */}
              {c.indicado
                ? c.indicado.tramos.map((t, j) => {
                    // Partido donde empieza la revisión: lo de antes, más tenue.
                    const partes = r && t.x0 < r.x && t.x1 > r.x ? [{ x0: t.x0, x1: r.x, tenue: true }, { x0: r.x, x1: t.x1, tenue: false }] : [{ x0: t.x0, x1: t.x1, tenue: r !== null && t.x1 <= r.x }];
                    return (
                      <g key={j} className="instantanea__indicado" data-indicado={c.indicado!.tipo}>
                        {partes.map((p) =>
                          c.indicado!.tipo === 'TARGET' ? (
                            <line key={p.x0} x1={p.x0} x2={p.x1} y1={t.yAlto} y2={t.yAlto} className={`instantanea__objetivo${p.tenue ? ' instantanea__antes' : ''}`} strokeWidth={Math.max(1.5, m.grosor * 0.7)} />
                          ) : (
                            <rect key={p.x0} x={p.x0} y={t.yAlto} width={p.x1 - p.x0} height={t.yBajo - t.yAlto} rx={2} className={`instantanea__franja${p.tenue ? ' instantanea__antes' : ''}`} />
                          ),
                        )}
                        {t.rotulo ? (
                          <text x={t.rotulo.x} y={t.rotulo.y} textAnchor={t.rotulo.ancla} className="instantanea__rotulo-indicado" fontSize={m.letraChica}>
                            {t.rotulo.texto}
                          </text>
                        ) : null}
                      </g>
                    );
                  })
                : null}
              <line x1={geo.izquierda} x2={geo.derecha} y1={c.abajo} y2={c.abajo} className="instantanea__base" />
              {lineas.map((l, j) => (
                <g key={j}>
                  {l.antes.length > 1 ? <polyline points={l.antes.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={color} strokeWidth={m.grosor} className="instantanea__linea instantanea__antes" /> : null}
                  {l.despues.length > 1 ? <polyline points={l.despues.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={color} strokeWidth={m.grosor} className="instantanea__linea" /> : null}
                </g>
              ))}
              {c.puntos.map((p) => (
                <circle key={p.fecha} cx={p.x} cy={p.y} r={m.radio} fill={color} className={`instantanea__punto${antes(p.fecha) ? ' instantanea__antes' : ''}`} />
              ))}
              {/* Los días sin registro, en su tira debajo de la base: no se leen como un cero. */}
              {c.yDeLaTira !== null
                ? c.huecos.map((h) => <circle key={h.fecha} cx={h.x} cy={c.yDeLaTira!} r={m.radio} className={`instantanea__hueco${antes(h.fecha) ? ' instantanea__antes' : ''}`} data-sin-registro={h.fecha} />)
                : null}
              {c.valores.map((v) => (
                <text key={`${v.x}-${v.y}`} x={v.x} y={v.y} textAnchor={v.ancla} className={`instantanea__valor${r && v.x < r.x ? ' instantanea__antes' : ''}`} fontSize={m.letra}>
                  {v.texto}
                </text>
              ))}
            </g>
          );
        })}
        {geo.marcasDelEje.map((d) => (
          <text key={d.fecha} x={d.x} y={geo.abajo + m.letraChica + 10} className="instantanea__fecha" textAnchor="middle" fontSize={m.letraChica}>
            {d.texto}
            {d.semana ? (
              <tspan x={d.x} dy={m.letraChica * 1.25} className="instantanea__dia-de-la-semana">
                {d.semana}
              </tspan>
            ) : null}
          </text>
        ))}
      </svg>
    </figure>
  );
}
