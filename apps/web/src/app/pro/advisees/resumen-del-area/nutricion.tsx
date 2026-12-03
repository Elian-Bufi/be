'use client';

/**
 * El Resumen de Nutrición (maqueta aprobada por Elián el 2026-12-03): sus piezas, con las lecturas de la Vista general y
 * las de esta pantalla. Cada pieza pide lo suyo cuando entra en pantalla (`usePedido`); las lecturas viven una vez en
 * `LecturasDeNutricion` y se reparten.
 *
 * Lecturas que suma (además de las cuatro del Resumen de siempre, con el contexto de revisión ahora del período):
 * - `nut`: API-PRJ-01 por día de las calorías y los tres macros (cuatro, compartidas en vuelo con la ficha);
 * - `por-comida`: API-PRJ-01 de las proteínas con `grain=MEAL` (DL-221);
 * - `tomas`: API-ANT-06 del período, solo con acceso a Antropometría (el ciclo y el peso);
 * - `balanza`: API-DIA-03, si la persona le comparte sus hábitos;
 * - `sesiones`: API-PRJ-01 `TRAINING_PRESCRIBED_VS_RECORDED`, solo con acceso a Entrenamiento (decisión 5);
 * - `nombres`: API-NUT-09 de cada versión con registros en el período (los nombres de las opciones).
 *
 * Reglas: lo indicado al lado de lo registrado, sin restar; un faltante no es un cero; coincidir no es causar; el «%»,
 * con su base; tinta neutra para los datos sueltos.
 */
import {
  diaDeLaSemanaCivil,
  diasEntreFechasCiviles,
  horaEnTexto,
  horasPorComida,
  matrizDeLasComidas,
  mediaDeLosDias,
  mediaPorDiaDeLaSemana,
  minutosEnLaZona,
  numero,
  semanaDelEje,
  sumarDiasCiviles,
  type ContextoDeRevisionResponse,
  type EjeDeLasSemanas,
  type EstadoDeLaComidaDelDia,
  type PuntoAnalitico,
  type ResultadoDeEntrenamientoIndicadoYRegistrado,
  type ResultadoDeProyeccionNutricional,
  type VersionDePlan,
} from '@be/domain';
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, type Resultado } from '../../../../lib/api';
import { diaYMesCivil } from '../../../../lib/formato';
import { semanasDeNutricion } from '../graficos/cruces/semanas-de-nutricion';
import { compartirLecturaEnCurso, leerElRegistroDiario, leerProyeccionCompartida, type LecturaDelRegistroDiario } from '../graficos/lecturas';
import { useLeido } from '../graficos/entrenamiento/lecturas-del-ejercicio';
import { DetalleDeRegistroDeComida } from '../nutrition/detalle-de-registro';
import { limitarLectura, motivoDeFalla, useSeguimiento, type MotivoDeFalla } from '../seguimiento/contexto';
import { useLecturaDeLaComposicion, type LecturaDeLaComposicion } from '../seguimiento/composicion-en-pantalla';
import { pesosDeLasTomas } from '../seguimiento/composicion';
import { diasDeLaSerie, useEntrenamientoDeLaVistaGeneral, useNutricionDeLaVistaGeneral, type LecturaDeNutricion, type LecturaDeEntrenamiento, type Leido } from '../seguimiento/lecturas-de-la-vista-general';
import {
  dias as enDias,
  diaConSemana,
  LeyendaDeLaPieza,
  Pieza,
  PiezaCargando,
  PiezaConFalla,
  PiezaSinAcceso,
  PiezaVacia,
  Segmentos,
  useAncho,
  useGloboDelGrafico,
  usePedido,
  useResumenDelArea,
  type CifraDelResumen,
} from './base';

const ZONA = 'America/Argentina/Buenos_Aires';
type Contexto = ContextoDeRevisionResponse['data'];

// ─── Las lecturas de la raíz ────────────────────────────────────────────────────────────────────

export interface LecturasDeNutricion {
  readonly nut: { readonly lectura: LecturaDeNutricion | null; readonly recargar: () => void };
  readonly porComida: { readonly leido: Leido<ResultadoDeProyeccionNutricional> | null; readonly recargar: () => void };
  readonly tomas: { readonly lectura: LecturaDeLaComposicion | null; readonly recargar: () => void };
  readonly balanza: { readonly leido: LecturaDelRegistroDiario | null; readonly recargar: () => void };
  /** `null`: sin acceso a Entrenamiento con esta persona (decisión 5: entonces no se cruza nada). */
  readonly sesiones: { readonly lectura: LecturaDeEntrenamiento; readonly recargar: () => void } | null;
  readonly nombres: { readonly leido: ReadonlyMap<string, string> | null; readonly recargar: () => void };
  readonly contexto: Contexto | null;
}

const ContextoDeLecturas = createContext<LecturasDeNutricion | null>(null);
const useLecturas = (): LecturasDeNutricion => {
  const c = useContext(ContextoDeLecturas);
  if (!c) throw new Error('fuera del Resumen de Nutrición');
  return c;
};

/** Lo que el resultado de una proyección dice, como «leído». */
function leidoDeLaProyeccion(r: Resultado<{ data: { dataState: string; result: unknown } }>, sesionPerdida: (x: Resultado<unknown>) => boolean): Leido<ResultadoDeProyeccionNutricional> | null {
  if (sesionPerdida(r)) return null;
  if (!r.ok) return r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND' ? { tipo: 'sin-acceso' } : { tipo: 'error', motivo: motivoDeFalla(r) };
  if (r.datos.data.dataState === 'NOT_AVAILABLE_TO_VIEW') return { tipo: 'sin-acceso' };
  const res = r.datos.data.result as ResultadoDeProyeccionNutricional | null;
  return res && res.kind === 'NUTRITION_PRESCRIBED_VS_RECORDED' ? { tipo: 'lista', datos: res } : { tipo: 'error', motivo: 'OTRO' };
}

/**
 * Las lecturas del Resumen de Nutrición, cada una recién cuando una pieza la pide. `conEntrenamiento` y
 * `conAntropometria` vienen del acceso que leyó el marco del área: sin acceso, esas lecturas no se hacen.
 */
export function ProveedorDeLecturasDeNutricion({
  pedidas,
  contexto,
  conEntrenamiento,
  conAntropometria,
  children,
}: {
  pedidas: ReadonlySet<string>;
  contexto: Contexto | null;
  conEntrenamiento: boolean;
  conAntropometria: boolean;
  children: ReactNode;
}) {
  const { token, asesoradoId, periodo, sesionPerdida } = useSeguimiento();
  const nut = useNutricionDeLaVistaGeneral(pedidas.has('nut'));
  const porComida = useLeido(pedidas.has('por-comida') ? `ra-por-comida|${asesoradoId}|${periodo.desde}|${periodo.hasta}` : null, async () =>
    leidoDeLaProyeccion(await leerProyeccionCompartida(token, asesoradoId, 'NUTRITION_PRESCRIBED_VS_RECORDED', { periodStart: periodo.desde, periodEnd: periodo.hasta, metric: 'PROTEIN', grain: 'MEAL' }), sesionPerdida),
  );
  const tomas = useLecturaDeLaComposicion(token, asesoradoId, pedidas.has('tomas') && conAntropometria ? periodo.desde : null, periodo.hasta, sesionPerdida);
  const balanza = useLeido(pedidas.has('balanza') ? `ra-balanza|${asesoradoId}|${periodo.desde}|${periodo.hasta}` : null, () => leerElRegistroDiario({ token, asesoradoId, periodo: { desde: periodo.desde, hasta: periodo.hasta, hoy: periodo.hasta, desdeElVinculo: null }, sesionPerdida }));
  const sesiones = useEntrenamientoDeLaVistaGeneral(pedidas.has('sesiones') && conEntrenamiento);
  const planIds = useMemo(() => [...new Set((contexto?.registeredIntakes ?? []).filter((i) => i.origin === 'PRESCRIBED').map((i) => i.planId))].sort(), [contexto]);
  const nombres = useLeido(pedidas.has('nombres') && contexto ? `ra-nombres|${planIds.join(',')}` : null, async () => {
    const rs = await Promise.all(planIds.map((id) => compartirLecturaEnCurso(`plan-nut|${id}`, () => limitarLectura(() => api.consultarPlan(token, id)))));
    if (rs.some((r) => sesionPerdida(r))) return null;
    const mapa = new Map<string, string>();
    for (const r of rs) if (r.ok) for (const t of (r.datos.data as VersionDePlan).dayTypes) for (const m of t.meals) for (const o of m.options) mapa.set(o.optionId, o.label);
    return mapa;
  });
  const valor: LecturasDeNutricion = {
    nut,
    porComida: { leido: porComida.leido, recargar: porComida.recargar },
    tomas: { lectura: conAntropometria ? (pedidas.has('tomas') ? tomas.lectura : null) : { tipo: 'no-disponible' }, recargar: tomas.recargar },
    balanza: { leido: balanza.leido, recargar: balanza.recargar },
    sesiones: conEntrenamiento ? sesiones : null,
    nombres: { leido: nombres.leido, recargar: nombres.recargar },
    contexto,
  };
  return <ContextoDeLecturas.Provider value={valor}>{children}</ContextoDeLecturas.Provider>;
}

// ─── Las cuentas comunes ────────────────────────────────────────────────────────────────────────

type MetricaDiaria = 'ENERGY' | 'PROTEIN' | 'CARBOHYDRATE' | 'FAT';
const NOMBRE: Readonly<Record<MetricaDiaria, string>> = { ENERGY: 'Calorías', PROTEIN: 'Proteínas', CARBOHYDRATE: 'Carbohidratos', FAT: 'Grasas' };
const UNIDAD: Readonly<Record<MetricaDiaria, string>> = { ENERGY: 'kcal', PROTEIN: 'g', CARBOHYDRATE: 'g', FAT: 'g' };
const valorEn = (m: MetricaDiaria, v: number): string => (m === 'ENERGY' ? numero(Math.round(v)) : numero(v, v < 100 ? 1 : 0));

interface SerieDiaria {
  readonly dias: ReturnType<typeof diasDeLaSerie>;
  readonly semanas: readonly { readonly lunes: string; readonly media: number | null; readonly conDato: number }[];
  readonly escalones: readonly { readonly desde: string; readonly hasta: string | null; readonly valor: number }[];
  /** El objetivo vigente hoy, en la unidad de la métrica; `null` si es una parte de las kcal (no se inventan gramos). */
  readonly objetivo: number | null;
  readonly media: { readonly media: number | null; readonly dias: number };
  /** Si el día tenía un plan vigente: antes del primer plan, un día sin registros no es un hueco (nada que decir). */
  readonly conPlan: (fecha: string) => boolean;
}

function serieDiaria(r: ResultadoDeProyeccionNutricional, m: MetricaDiaria, eje: EjeDeLasSemanas, hoy: string): SerieDiaria {
  const dias = diasDeLaSerie(r.recorded, eje.desde, eje.hasta, hoy);
  const semanas = semanasDeNutricion(r.recorded.points as PuntoAnalitico[], m, eje.desde, eje.hasta, hoy).map((s) => ({ lunes: s.lunes, media: s.conHoy ? null : s.valor, conDato: s.conDato }));
  const escalones = r.prescribed.objectiveSteps.flatMap((x) => (x.amount ? [{ desde: x.from, hasta: x.to, valor: x.amount.value }] : []));
  const vigente = r.prescribed.objectiveSteps.find((x) => x.to === null) ?? r.prescribed.objectiveSteps[r.prescribed.objectiveSteps.length - 1] ?? null;
  const conPlan = (f: string) => r.planVersions.some((v) => v.from <= f && (v.to === null || v.to >= f));
  return { dias, semanas, escalones, objetivo: vigente?.amount?.value ?? null, media: mediaDeLosDias(dias, hoy), conPlan };
}

/** El día civil de la última revisión registrada, de las del contexto. */
export function ultimaRevisionDelContexto(c: Contexto | null): Contexto['previousReviews'][number] | null {
  return [...(c?.previousReviews ?? [])].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0] ?? null;
}

// ─── Las cinco cifras (debajo del ciclo) ────────────────────────────────────────────────────────

/** Las cifras del ciclo: objetivo y registrado del mismo tamaño, los días con registros, las comidas diferentes y lo nuevo. */
export function useCifrasDeNutricion(objetivoKcal: number | null, objetivoDesde: string | null, sinContexto = false): { readonly cifras: readonly CifraDelResumen[] | null; readonly falla: { motivo: MotivoDeFalla; recargar: () => void } | null } {
  const { nut, contexto } = useLecturas();
  const { eje, hoy } = useResumenDelArea();
  const energia = nut.lectura?.ENERGY;
  return useMemo(() => {
    if (energia?.tipo === 'error') return { cifras: null, falla: { motivo: energia.motivo, recargar: nut.recargar } };
    if (!energia || energia.tipo !== 'lista') return { cifras: null, falla: null };
    const s = serieDiaria(energia.datos, 'ENERGY', eje, hoy);
    // Los días del período con un plan vigente (o con registros): antes del primer plan no se esperaba nada.
    const cerrados = s.dias.filter((d) => d.fecha < hoy && (s.conPlan(d.fecha) || d.estado === 'con' || d.estado === 'hueco'));
    const conRegistros = cerrados.filter((d) => d.estado === 'con' || d.estado === 'hueco').length;
    const conCantidades = cerrados.filter((d) => d.estado === 'con').length;
    const diferentes = (contexto?.registeredIntakes ?? []).filter((i) => i.origin === 'OUTSIDE_PRESCRIPTION' && i.localDate >= eje.desde).length;
    const ultima = ultimaRevisionDelContexto(contexto);
    const corte = ultima ? new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ultima.recordedAt)) : null;
    const desde = corte ? s.dias.filter((d) => d.fecha >= corte && d.fecha < hoy) : [];
    const registrosDesde = corte ? (contexto?.registeredIntakes ?? []).filter((i) => i.localDate >= corte && i.localDate < hoy).length : 0;
    const cifras: CifraDelResumen[] = [
      { rotulo: 'Objetivo', marca: 'hueco', valor: objetivoKcal !== null ? numero(Math.round(objetivoKcal)) : '—', unidad: 'kcal/día', base: objetivoDesde ? `desde el ${objetivoDesde}` : 'sin indicar' },
      { rotulo: 'Registrado', marca: 'lleno', valor: s.media.media !== null ? numero(Math.round(s.media.media)) : '—', unidad: 'kcal/día', base: s.media.dias > 0 ? `media de ${enDias(s.media.dias)} con cantidades` : 'sin días con cantidades' },
      { rotulo: 'Días con registros', valor: numero(conRegistros), unidad: `de ${numero(cerrados.length)}`, base: `${numero(conCantidades)} con cantidades · hoy no cuenta` },
      // Sin el contexto de revisión no se sabe cuántas hubo: «—» y por qué, nunca un 0.
      sinContexto
        ? { rotulo: 'Comidas diferentes', valor: '—', base: 'no se pudo leer' }
        : { rotulo: 'Comidas diferentes', valor: numero(diferentes), unidad: 'en el período', base: 'registradas fuera del plan' },
      sinContexto
        ? { rotulo: 'Desde la revisión', valor: '—', base: 'no se pudo leer' }
        : corte && desde.length === 0
        ? { rotulo: 'Desde la revisión', valor: '—', base: 'la última revisión es de hoy' }
        : corte
        ? { rotulo: 'Desde la revisión', valor: numero(desde.filter((d) => d.estado === 'con' || d.estado === 'hueco').length), unidad: `de ${enDias(desde.length)}`, base: `con registros · ${numero(registrosDesde)} comidas registradas` }
        : { rotulo: 'Desde la revisión', valor: '—', base: 'todavía sin revisiones' },
    ];
    return { cifras, falla: null };
  }, [energia, nut.recargar, contexto, eje, hoy, objetivoKcal, objetivoDesde, sinContexto]);
}

// ─── Calorías y macros por día ──────────────────────────────────────────────────────────────────

/** Un gráfico de una métrica día por día: cada día con cantidades es un punto, la media de su semana una raya y el objetivo la línea oscura. */
function GraficoPorDia({ serie, metrica, eje, hoy, corte, alto, conDias }: { serie: SerieDiaria; metrica: MetricaDiaria; eje: EjeDeLasSemanas; hoy: string; corte: string | null; alto: number; conDias: boolean }) {
  const caja = useRef<HTMLDivElement>(null);
  const W = useAncho(caja, 700);
  const { nodo, props } = useGloboDelGrafico();
  const inicio = eje.semanas[0]!.lunes;
  const total = eje.semanas.length * 7;
  const x0 = 64;
  const x1 = W - 72;
  const paso = (x1 - x0) / total;
  const xd = (f: string) => x0 + paso * (diasEntreFechasCiviles(inicio, f) + 0.5);
  const valores = [...serie.dias.flatMap((d) => (d.estado === 'con' && d.valor !== null ? [d.valor] : [])), ...serie.escalones.map((e) => e.valor)];
  const lo = valores.length ? Math.min(...valores) : 0;
  const hi = valores.length ? Math.max(...valores) : 1;
  const margen = Math.max((hi - lo) * 0.15, metrica === 'ENERGY' ? 150 : 10);
  const bajo = Math.max(0, lo - margen);
  const alto2 = hi + margen;
  const arriba = 40;
  const abajo = alto - (conDias ? 30 : 14);
  const y = (v: number) => abajo - ((v - bajo) / (alto2 - bajo || 1)) * (abajo - arriba);
  // El paso de la grilla: el más chico que deja al menos 24 px entre dos marcas (sin rótulos encimados).
  const pxPorUnidad = (abajo - arriba) / (alto2 - bajo || 1);
  const paso2 = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].find((x) => x * pxPorUnidad >= 24) ?? 5000;
  const marcas = Array.from({ length: 8 }, (_, i) => Math.ceil(bajo / paso2) * paso2 + i * paso2).filter((v) => v > bajo && v < alto2).slice(0, 4);
  const unidad = UNIDAD[metrica];
  return (
    <div className="ra-por-dia" ref={caja}>
      <svg className="ra-grafico" width={W} height={alto} viewBox={`0 0 ${W} ${alto}`} role="img" aria-label={`${NOMBRE[metrica]} por día en el período: ${serie.media.media !== null ? `media de ${valorEn(metrica, serie.media.media)} ${unidad} en ${enDias(serie.media.dias)} con cantidades` : 'sin días con cantidades'}${serie.objetivo !== null ? `; objetivo ${valorEn(metrica, serie.objetivo)} ${unidad}` : ''}. La tabla de los números está debajo.`} {...props}>
        <text x={0} y={14} className="ra-fila">
          {NOMBRE[metrica]}
        </text>
        <text x={0} y={28} className="ra-tenue">
          {unidad} por día
        </text>
        {marcas.map((v) => (
          <g key={v}>
            <line x1={x0} x2={x1} y1={y(v)} y2={y(v)} className="ra-grilla" />
            <text x={x0 - 6} y={y(v) + 4} textAnchor="end" className="ra-tenue">
              {numero(v)}
            </text>
          </g>
        ))}
        {corte && corte <= hoy ? <rect x={Math.max(x0, xd(corte) - paso / 2)} y={arriba - 6} width={Math.max(0, xd(hoy) + paso / 2 - Math.max(x0, xd(corte) - paso / 2))} height={abajo - arriba + 10} className="ra-franja" /> : null}
        {/* Los días sin registros se ven (un hueco es información): una columna con contorno. */}
        {serie.dias
          .filter((d) => d.estado === 'sin' && d.fecha < hoy && serie.conPlan(d.fecha))
          .map((d) => (
            <rect key={`s${d.fecha}`} x={xd(d.fecha) - Math.max(1.5, paso * 0.3)} y={arriba} width={Math.max(3, paso * 0.6)} height={abajo - arriba} rx={2} className="ra-dia-sin" data-globo={`${diaYMesCivil(d.fecha)}: sin registros`} />
          ))}
        {serie.escalones.map((e, i) => {
          const a = Math.max(x0, xd(e.desde < inicio ? inicio : e.desde) - paso / 2);
          const b = e.hasta ? xd(e.hasta) + paso / 2 : x1;
          return <line key={i} x1={a} x2={Math.min(x1, b)} y1={y(e.valor)} y2={y(e.valor)} className="ra-objetivo" />;
        })}
        {serie.objetivo !== null ? (
          <text x={x1 + 6} y={y(serie.objetivo) + 4} className="ra-fuerte">
            {valorEn(metrica, serie.objetivo)}
            <tspan x={x1 + 6} dy={13} className="ra-tenue">
              objetivo
            </tspan>
          </text>
        ) : null}
        {serie.semanas.map((s) =>
          s.media === null ? null : (
            <line key={`m${s.lunes}`} x1={xd(s.lunes) - paso * 0.3} x2={xd(sumarDiasCiviles(s.lunes, 6)) + paso * 0.3} y1={y(s.media)} y2={y(s.media)} className="ra-media" data-globo={`Semana del ${diaYMesCivil(s.lunes)}: media de ${valorEn(metrica, s.media)} ${unidad} con ${enDias(s.conDato)}`} />
          ),
        )}
        {serie.dias.map((d) =>
          d.estado === 'con' && d.valor !== null ? (
            <circle key={d.fecha} cx={xd(d.fecha)} cy={y(d.valor)} r={2.6} className="ra-dato" data-globo={`${diaConSemana(d.fecha, hoy)}: ${valorEn(metrica, d.valor)} ${unidad}${d.fecha === hoy ? ' · hoy, en curso' : ''}`} />
          ) : d.estado === 'hueco' ? (
            <circle key={d.fecha} cx={xd(d.fecha)} cy={abajo - 3} r={2.6} className="ra-aro" data-globo={`${diaConSemana(d.fecha, hoy)}: registros sin cantidades (no es un cero)`} />
          ) : null,
        )}
        <line x1={xd(hoy) + paso / 2} x2={xd(hoy) + paso / 2} y1={arriba - 6} y2={abajo + 4} className="ra-hoy" />
        {conDias ? (
          <>
            <text x={x0 - 6} y={alto - 6} textAnchor="end" className="ra-tenue">
              días
            </text>
            {serie.semanas.map((s) => {
              const i = semanaDelEje(eje, s.lunes);
              if (i === null) return null;
              const centro = x0 + paso * (i * 7 + 3.5);
              const enCurso = eje.semanas[i]?.enCurso ?? false;
              // Una semana sin plan vigente ni registros no dice «0»: no se esperaba nada.
              const conAlgo = Array.from({ length: 7 }, (_, k) => sumarDiasCiviles(s.lunes, k)).some((f) => serie.conPlan(f)) || s.conDato > 0;
              if (!conAlgo) return null;
              return (
                <text key={`d${s.lunes}`} x={centro} y={alto - 6} textAnchor="middle" className={s.media === null ? 'ra-tenue' : 'ra-fuerte'}>
                  {enCurso ? '…' : numero(s.conDato)}
                </text>
              );
            })}
          </>
        ) : (
          eje.semanas
            .filter((s) => s.indice % 4 === 0)
            .map((s) => (
              <text key={s.lunes} x={x0 + paso * s.indice * 7} y={alto - 1} className="ra-tenue">
                {diaYMesCivil(s.lunes)}
              </text>
            ))
        )}
      </svg>
      {nodo}
    </div>
  );
}

const MACROS: readonly { readonly clave: Exclude<MetricaDiaria, 'ENERGY'>; readonly texto: string }[] = [
  { clave: 'PROTEIN', texto: 'Proteínas' },
  { clave: 'CARBOHYDRATE', texto: 'Carbohidratos' },
  { clave: 'FAT', texto: 'Grasas' },
];
const NOMBRE_CORTO_DEL_DIA = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'] as const;

export function CaloriasYMacrosPorDia({ corte }: { corte: string | null }) {
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['nut'], cuerpo);
  const { nut } = useLecturas();
  const { eje, hoy, destino } = useResumenDelArea();
  const [macro, setMacro] = useState<Exclude<MetricaDiaria, 'ENERGY'>>('PROTEIN');
  const l = nut.lectura;
  const series = useMemo(() => {
    if (!l) return null;
    const out: Partial<Record<MetricaDiaria, SerieDiaria>> = {};
    for (const m of ['ENERGY', 'PROTEIN', 'CARBOHYDRATE', 'FAT'] as const) {
      const x = l[m];
      if (x.tipo === 'lista') out[m] = serieDiaria(x.datos, m, eje, hoy);
    }
    return out;
  }, [l, eje, hoy]);
  const energia = l?.ENERGY;
  const kcal = series?.ENERGY ?? null;
  const porDia = kcal ? mediaPorDiaDeLaSemana(kcal.dias, hoy) : null;
  let contenido: ReactNode;
  if (!energia || energia.tipo === 'cargando') contenido = <PiezaCargando que="las calorías y los macros por día" />;
  else if (energia.tipo === 'error') contenido = <PiezaConFalla que="las calorías del período" motivo={energia.motivo} onReintentar={nut.recargar} />;
  else if (energia.tipo === 'sin-acceso' || !kcal) contenido = <PiezaSinAcceso que="Nutrición" />;
  else if (kcal.dias.every((d) => d.estado !== 'con' && d.estado !== 'hueco')) contenido = <PiezaVacia>Todavía no hay registros en el período: con el primero aparecen acá las calorías y los macros de cada día.</PiezaVacia>;
  else {
    const delMacro = series?.[macro] ?? null;
    contenido = (
      <>
        <GraficoPorDia serie={kcal} metrica="ENERGY" eje={eje} hoy={hoy} corte={corte} alto={176} conDias />
        <Segmentos etiqueta="Qué macro se ve" opciones={MACROS} valor={macro} onElegir={setMacro} />
        {delMacro ? <GraficoPorDia serie={delMacro} metrica={macro} eje={eje} hoy={hoy} corte={corte} alto={140} conDias={false} /> : <PiezaCargando que={`las ${NOMBRE[macro].toLowerCase()} por día`} />}
        <dl className="ra-lado-a-lado">
          {(['ENERGY', 'PROTEIN', 'CARBOHYDRATE', 'FAT'] as const).map((m) => {
            const s = series?.[m];
            return (
              <div key={m}>
                <dt>{NOMBRE[m]}</dt>
                <dd>
                  <span>
                    <i className="ra-marca ra-marca--hueca" aria-hidden="true" /> {s?.objetivo != null ? `${valorEn(m, s.objetivo)} ${UNIDAD[m]}` : m === 'ENERGY' ? 'sin indicar' : 'como parte de las kcal'}
                    <span className="visualmente-oculto"> indicado en el objetivo</span>
                  </span>
                  <span>
                    <i className="ra-marca ra-marca--llena" aria-hidden="true" /> <b>{s?.media.media != null ? valorEn(m, s.media.media) : '—'}</b> {UNIDAD[m]} · media
                    <span className="visualmente-oculto"> registrada, de {enDias(s?.media.dias ?? 0)} con cantidades</span>
                  </span>
                </dd>
              </div>
            );
          })}
        </dl>
        {porDia ? (
          <div className="ra-por-dia-de-la-semana">
            <p className="ra-por-dia-de-la-semana__titulo">Calorías por día de la semana</p>
            <ol>
              {porDia.map((d) => (
                <li key={d.dia}>
                  <span className="ra-tenue">
                    {NOMBRE_CORTO_DEL_DIA[d.dia]} · {numero(d.dias)} d
                  </span>
                  <b>{d.media !== null ? numero(Math.round(d.media)) : '—'}</b>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </>
    );
  }
  return (
    <Pieza
      titulo="Calorías y macros por día"
      ancla="calorias-y-macros-por-dia"
      destino={{ href: destino('registros'), texto: 'Registros' }}
      clip="NUTRITION_DAY_BY_DAY"
      clase="ra-pieza--ancha"
      bajada="Cada punto es un día con cantidades; la raya, la media de su semana (con 4 días o más). La línea oscura es el objetivo."
      cuerpo={cuerpo}
      numeros={
        kcal
          ? {
              titulo: 'Calorías por semana',
              cabecera: ['Semana del', 'Días con cantidades', 'Media registrada', 'Objetivo'],
              filas: kcal.semanas.map((s) => [diaYMesCivil(s.lunes), numero(s.conDato), s.media !== null ? `${numero(Math.round(s.media))} kcal` : 'sin media', kcal.objetivo !== null ? `${numero(Math.round(kcal.objetivo))} kcal` : '—']),
            }
          : null
      }
      pie={
        kcal ? (
          <LeyendaDeLaPieza
            items={[
              [<svg key="a" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={2.8} className="ra-dato" /></svg>, 'día con cantidades'],
              [<svg key="b" viewBox="0 0 14 10" aria-hidden="true"><line x1={2} x2={12} y1={5} y2={5} className="ra-media" /></svg>, 'media de la semana'],
              [<svg key="c" viewBox="0 0 14 10" aria-hidden="true"><line x1={1} x2={13} y1={5} y2={5} className="ra-objetivo" /></svg>, 'objetivo'],
              [<svg key="d" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={2.8} className="ra-aro" /></svg>, 'registros sin cantidades'],
              [<svg key="e" viewBox="0 0 14 10" aria-hidden="true"><rect x={4} y={0} width={6} height={10} rx={2} className="ra-dia-sin" /></svg>, 'día sin registros'],
              [<svg key="f" viewBox="0 0 14 10" aria-hidden="true"><rect x={0} y={1} width={14} height={8} rx={2} className="ra-franja" /></svg>, 'desde la revisión'],
            ]}
          />
        ) : null
      }
    >
      {contenido}
    </Pieza>
  );
}

// ─── Las comidas del plan, día por día ──────────────────────────────────────────────────────────

const MARCA_DE_LA_COMIDA: Readonly<Record<EstadoDeLaComidaDelDia, string>> = {
  OPCION: 'opción del plan',
  DIFERENTE: 'comida diferente',
  SIN_REGISTRO: 'sin registro',
  DIA_SIN_REGISTROS: 'día sin registros',
  NO_VA: 'no va ese día',
  DESPUES: 'todavía no llegó',
  HOY: 'hoy, en curso',
};

export function ComidasDelPlanDiaPorDia() {
  const { contexto } = useLecturas();
  const { hoy, destino } = useResumenDelArea();
  const caja = useRef<HTMLDivElement>(null);
  const W = useAncho(caja, 480);
  const { nodo, props } = useGloboDelGrafico();
  const lunes = sumarDiasCiviles(hoy, -diaDeLaSemanaCivil(hoy));
  const desde = sumarDiasCiviles(lunes, -21);
  const hasta = sumarDiasCiviles(lunes, 6);
  const m = useMemo(() => (contexto ? matrizDeLasComidas(contexto.descriptiveContrast.days, desde, hasta, hoy) : null), [contexto, desde, hasta, hoy]);
  let contenido: ReactNode;
  if (!contexto) contenido = <PiezaCargando que="las comidas del plan" />;
  else if (!m || m.comidas.length === 0) contenido = <PiezaVacia>Sin comidas del plan en estas cuatro semanas: aparecen con un plan activo y sus registros.</PiezaVacia>;
  else {
    const x0 = 92;
    const paso = Math.min(20, (W - x0 - 8) / 28);
    const fila = 26;
    const y0 = 40;
    const alto = y0 + m.comidas.length * fila + 4;
    const xd = (i: number) => x0 + paso * i + paso / 2 + Math.floor(i / 7) * 4;
    contenido = (
      <div ref={caja} className="ra-matriz">
        <svg className="ra-grafico" width={W} height={alto} viewBox={`0 0 ${W} ${alto}`} role="img" aria-label={`Las comidas del plan, día por día, del ${diaYMesCivil(desde)} al ${diaYMesCivil(hasta)}: ${m.cuentas.OPCION} con la opción del plan, ${m.cuentas.DIFERENTE} con comida diferente, ${m.cuentas.SIN_REGISTRO} sin registro y ${m.cuentas.DIA_SIN_REGISTROS} en días sin registros. La tabla de los números está debajo.`} {...props}>
          {[0, 1, 2, 3].map((s) => (
            <text key={s} x={xd(s * 7)} y={12} className="ra-tenue">
              {diaYMesCivil(sumarDiasCiviles(desde, s * 7))}
            </text>
          ))}
          {m.dias.map((d, i) => (
            <text key={`l${d.fecha}`} x={xd(i)} y={28} textAnchor="middle" className={d.fecha === hoy ? 'ra-fuerte ra-chico' : 'ra-tenue ra-chico'}>
              {['l', 'm', 'm', 'j', 'v', 's', 'd'][i % 7]}
            </text>
          ))}
          {m.dias.map((d, i) =>
            d.estados.every((e) => e === 'DIA_SIN_REGISTROS') ? <rect key={`c${d.fecha}`} x={xd(i) - paso / 2 + 1} y={y0 - 10} width={paso - 2} height={m.comidas.length * fila - 6} rx={3} className="ra-dia-sin" data-globo={`${diaConSemana(d.fecha, hoy)}: sin registros`} /> : null,
          )}
          {m.dias.map((d, i) => (d.fecha === hoy ? <rect key="hoy" x={xd(i) - paso / 2} y={y0 - 12} width={paso} height={m.comidas.length * fila - 2} rx={4} className="ra-hoy-columna" /> : null))}
          {m.comidas.map((c, j) => (
            <g key={c}>
              <text x={0} y={y0 + j * fila + 4} className="ra-fila">
                {c}
              </text>
              {m.dias.map((d, i) => {
                const e = d.estados[j]!;
                const cx = xd(i);
                const cy = y0 + j * fila;
                const globo = `${c}, ${diaConSemana(d.fecha, hoy)}: ${MARCA_DE_LA_COMIDA[e]}`;
                if (e === 'OPCION') return <circle key={i} cx={cx} cy={cy} r={4.6} className="ra-dato" data-globo={globo} />;
                if (e === 'DIFERENTE') return <rect key={i} x={cx - 4.2} y={cy - 4.2} width={8.4} height={8.4} rx={1} className="ra-dato" data-globo={globo} />;
                if (e === 'SIN_REGISTRO') return <circle key={i} cx={cx} cy={cy} r={1.8} className="ra-hueco" data-globo={globo} />;
                if (e === 'HOY') return <circle key={i} cx={cx} cy={cy} r={4.2} className="ra-aro ra-aro--punteado" data-globo={globo} />;
                return null;
              })}
            </g>
          ))}
        </svg>
        {nodo}
      </div>
    );
  }
  return (
    <Pieza
      titulo="Las comidas del plan, día por día"
      ancla="comidas-del-plan-dia-por-dia"
      destino={{ href: destino('registros'), texto: 'Registros' }}
      clip="NUTRITION_MEALS_BY_DAY"
      bajada="Las últimas cuatro semanas. Un hueco es un dato que falta, no un cero."
      numeros={
        m
          ? { titulo: 'Las comidas del plan, día por día', cabecera: ['Día', ...m.comidas], filas: m.dias.filter((d) => d.fecha <= hoy).map((d) => [diaConSemana(d.fecha, hoy), ...d.estados.map((e) => MARCA_DE_LA_COMIDA[e])]) }
          : null
      }
      pie={
        m ? (
          <LeyendaDeLaPieza
            items={[
              [<svg key="a" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={3.6} className="ra-dato" /></svg>, `opción del plan ${numero(m.cuentas.OPCION)}`],
              [<svg key="b" viewBox="0 0 14 10" aria-hidden="true"><rect x={3.5} y={1.5} width={7} height={7} rx={1} className="ra-dato" /></svg>, `comida diferente ${numero(m.cuentas.DIFERENTE)}`],
              [<svg key="c" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={1.8} className="ra-hueco" /></svg>, `sin registro ${numero(m.cuentas.SIN_REGISTRO)}`],
              [<svg key="d" viewBox="0 0 14 10" aria-hidden="true"><rect x={4} y={0} width={6} height={10} rx={2} className="ra-dia-sin" /></svg>, 'día sin registros'],
            ]}
          />
        ) : null
      }
    >
      {contenido}
    </Pieza>
  );
}

// ─── A qué hora come ────────────────────────────────────────────────────────────────────────────

/** De qué comida del plan es cada registro: la opción ocupa su comida; una comida diferente, la comida en la que se registró. */
function comidaDeCadaRegistro(c: Contexto): Map<string, string> {
  const mapa = new Map<string, string>();
  for (const d of c.descriptiveContrast.days)
    for (const m of d.meals) {
      if (m.executionId) mapa.set(m.executionId, m.label);
      for (const id of m.differentMealExecutionIds) mapa.set(id, m.label);
    }
  return mapa;
}

/** Los días con una sesión registrada (de Entrenamiento), sin las «no realizadas». */
const diasConSesion = (r: ResultadoDeEntrenamientoIndicadoYRegistrado): Set<string> => new Set(r.sessions.filter((s) => s.sessionCondition !== 'NOT_COMPLETED').map((s) => s.date));

export function AQueHoraCome() {
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['sesiones'], cuerpo);
  const { contexto, sesiones } = useLecturas();
  const { eje, destino } = useResumenDelArea();
  const W = useAncho(cuerpo, 480);
  const { nodo, props } = useGloboDelGrafico();
  const conSesion = sesiones && sesiones.lectura.tipo === 'lista' ? diasConSesion(sesiones.lectura.datos) : null;
  const horas = useMemo(() => {
    if (!contexto) return null;
    const deCadaUno = comidaDeCadaRegistro(contexto);
    return horasPorComida(
      contexto.registeredIntakes.filter((i) => i.localDate >= eje.desde && deCadaUno.has(i.executionId)).map((i) => ({ comida: deCadaUno.get(i.executionId)!, fecha: i.localDate, minutos: minutosEnLaZona(i.occurredAt, i.timeZone || ZONA) })),
      conSesion,
    );
  }, [contexto, eje.desde, conSesion]);
  let contenido: ReactNode;
  if (!contexto) contenido = <PiezaCargando que="la hora de las comidas" />;
  else if (!horas || horas.length === 0) contenido = <PiezaVacia>Sin registros en comidas del plan en el período: con ellos aparece acá a qué hora come.</PiezaVacia>;
  else {
    const todos = horas.flatMap((h) => h.puntos.map((p) => p.minutos));
    const desde = Math.max(0, Math.floor((Math.min(...todos) - 30) / 180) * 180);
    const hasta = Math.min(24 * 60, Math.ceil((Math.max(...todos) + 30) / 180) * 180);
    const x0 = 92;
    const x1 = W - 64;
    const x = (m: number) => x0 + ((m - desde) / (hasta - desde || 1)) * (x1 - x0);
    const fila = 44;
    const y0 = 30;
    const alto = y0 + horas.length * fila + 16;
    const marcas = Array.from({ length: Math.floor((hasta - desde) / 180) + 1 }, (_, i) => desde + i * 180);
    contenido = (
      <>
        <svg className="ra-grafico" width={W} height={alto} viewBox={`0 0 ${W} ${alto}`} role="img" aria-label={`A qué hora come, la mediana de cada comida: ${horas.map((h) => `${h.comida.toLowerCase()} ${horaEnTexto(h.mediana)}`).join(', ')}. La tabla de los números está debajo.`} {...props}>
          <text x={x1 + 60} y={12} textAnchor="end" className="ra-tenue">
            mediana
          </text>
          {marcas.map((m) => (
            <g key={m}>
              <line x1={x(m)} x2={x(m)} y1={y0 - 12} y2={alto - 18} className="ra-grilla" />
              <text x={x(m)} y={alto - 4} textAnchor="middle" className="ra-tenue">
                {horaEnTexto(m)}
              </text>
            </g>
          ))}
          {horas.map((h, j) => {
            const cy = y0 + j * fila + 8;
            // Cada columna de 10 minutos, como una grilla de tres de ancho centrada en su fila: con muchos registros a la misma
            // hora, las filas de la grilla se aprietan para no invadir la comida de al lado.
            const enLaColumna = new Map<number, number>();
            for (const p of h.puntos) enLaColumna.set(p.columna, (enLaColumna.get(p.columna) ?? 0) + 1);
            const lugar = (p: (typeof h.puntos)[number]) => {
              const n = enLaColumna.get(p.columna) ?? 1;
              const filas = Math.ceil(n / 3);
              const paso = Math.min(4.8, 30 / Math.max(1, filas));
              const enLaFila = Math.min(3, n - Math.floor(p.pila / 3) * 3);
              return { cx: x(p.columna + 5) + ((p.pila % 3) - (enLaFila - 1) / 2) * 4.4, cy: cy + (Math.floor(p.pila / 3) - (filas - 1) / 2) * paso };
            };
            return (
              <g key={h.comida}>
                <text x={0} y={cy + 4} className="ra-fila">
                  {h.comida}
                </text>
                {h.puntos.map((p, i) => (
                  <circle
                    key={i}
                    cx={lugar(p).cx}
                    cy={lugar(p).cy}
                    r={2.1}
                    className={conSesion === null || p.conSesion ? 'ra-dato' : 'ra-aro'}
                    data-globo={`${h.comida}, ${diaYMesCivil(p.fecha)} a las ${horaEnTexto(p.minutos)}${conSesion && p.conSesion ? ' · día con sesión registrada' : ''}`}
                  />
                ))}
                <line x1={x(h.mediana)} x2={x(h.mediana)} y1={cy - 13} y2={cy + 13} className="ra-mediana" />
                <text x={x1 + 60} y={cy + 4} textAnchor="end" className="ra-fuerte">
                  {horaEnTexto(h.mediana)}
                </text>
              </g>
            );
          })}
        </svg>
        {nodo}
      </>
    );
  }
  return (
    <Pieza
      titulo="A qué hora come"
      ancla="a-que-hora-come"
      destino={{ href: destino('registros'), texto: 'Registros' }}
      clip="NUTRITION_MEAL_TIMES"
      bajada="Cada registro en su hora, en columnas de 10 minutos; la raya es la mediana."
      cuerpo={cuerpo}
      numeros={
        horas && horas.length > 0
          ? {
              titulo: 'A qué hora come',
              cabecera: ['Comida', 'Registros', 'Mediana', ...(conSesion ? ['Días con sesión', 'Mediana esos días'] : [])],
              filas: horas.map((h) => [h.comida, numero(h.registros), horaEnTexto(h.mediana), ...(h.conSesion ? [numero(h.conSesion.registros), h.conSesion.mediana !== null ? horaEnTexto(h.conSesion.mediana) : '—'] : [])]),
            }
          : null
      }
      pie={
        horas && horas.length > 0 ? (
          <LeyendaDeLaPieza
            items={[
              ...(conSesion
                ? ([
                    [<svg key="a" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={2.8} className="ra-dato" /></svg>, 'día con sesión registrada, de su área de Entrenamiento'],
                    [<svg key="b" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={2.8} className="ra-aro" /></svg>, 'otro día'],
                  ] as const)
                : ([[<svg key="a" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={2.8} className="ra-dato" /></svg>, 'un registro']] as const)),
              [<svg key="c" viewBox="0 0 14 10" aria-hidden="true"><line x1={7} x2={7} y1={0} y2={10} className="ra-mediana" /></svg>, 'mediana'],
            ]}
          />
        ) : null
      }
    >
      {contenido}
    </Pieza>
  );
}

// ─── Lo que más registra y las comidas diferentes ───────────────────────────────────────────────

export function LoQueMasRegistra() {
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['nombres'], cuerpo);
  const { contexto, nombres } = useLecturas();
  const { eje, hoy, destino } = useResumenDelArea();
  const { token, sesionPerdida } = useSeguimiento();
  const [abierto, setAbierto] = useState<string | null>(null);
  const delPeriodo = (contexto?.registeredIntakes ?? []).filter((i) => i.localDate >= eje.desde);
  const conteo = new Map<string, number>();
  for (const i of delPeriodo) if (i.origin === 'PRESCRIBED' && i.optionId) conteo.set(i.optionId, (conteo.get(i.optionId) ?? 0) + 1);
  const mas = [...conteo].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maximo = Math.max(1, ...mas.map(([, n]) => n));
  const diferentes = delPeriodo.filter((i) => i.origin === 'OUTSIDE_PRESCRIPTION').sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  let contenido: ReactNode;
  if (!contexto) contenido = <PiezaCargando que="lo que más registra" forma="tarjeta" />;
  else if (delPeriodo.length === 0) contenido = <PiezaVacia>Sin registros en el período.</PiezaVacia>;
  else
    contenido = (
      <>
        {mas.length > 0 ? (
          nombres.leido === null ? (
            <PiezaCargando que="los nombres de las opciones" forma="tarjeta" />
          ) : (
            <ol className="ra-barras">
              {mas.map(([id, n]) => (
                <li key={id}>
                  <span className="ra-barras__nombre">{nombres.leido?.get(id) ?? 'Opción del plan'}</span>
                  <span className="ra-barras__barra" style={{ width: `${(n / maximo) * 82}%` }} aria-hidden="true" />
                  <b>{numero(n)}</b>
                  <span className="visualmente-oculto"> {n === 1 ? 'registro' : 'registros'}</span>
                </li>
              ))}
            </ol>
          )
        ) : null}
        <p className="ra-subtitulo">Comidas diferentes · {numero(diferentes.length)} en el período</p>
        {diferentes.length === 0 ? (
          <PiezaVacia>Ninguna en el período.</PiezaVacia>
        ) : (
          <ul className="ra-diferentes">
            {diferentes.slice(0, 3).map((i) => (
              <li key={i.executionId}>
                <span className="ra-tenue">{diaConSemana(i.localDate, hoy)}</span>
                <b>{i.description ?? 'Comida diferente'}</b>
                {/* Las fotos son privadas: se abren a pedido, con su acceso firmado y auditado (nunca en miniatura al cargar). */}
                <button type="button" className="ra-control" aria-expanded={abierto === i.executionId} onClick={() => setAbierto((a) => (a === i.executionId ? null : i.executionId))}>
                  {abierto === i.executionId ? 'Cerrar' : 'Ver el registro'}
                  <span className="visualmente-oculto"> del {diaYMesCivil(i.localDate)}, con sus fotos si las tiene</span>
                </button>
                {abierto === i.executionId ? (
                  <div className="ra-diferentes__detalle">
                    <DetalleDeRegistroDeComida registroId={i.executionId} token={token} sesionPerdida={sesionPerdida} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </>
    );
  return (
    <Pieza
      titulo="Lo que más registra"
      ancla="lo-que-mas-registra"
      destino={{ href: destino('registros'), texto: 'Registros' }}
      cuerpo={cuerpo}
      numeros={mas.length > 0 && nombres.leido ? { titulo: 'Las opciones más registradas', cabecera: ['Opción', 'Registros'], filas: mas.map(([id, n]) => [nombres.leido?.get(id) ?? 'Opción del plan', numero(n)]) } : null}
    >
      {contenido}
    </Pieza>
  );
}

// ─── Proteínas por comida (DL-221) ──────────────────────────────────────────────────────────────

export function ProteinasPorComida({ objetivoGramos }: { objetivoGramos: number | null }) {
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['por-comida', 'nut'], cuerpo);
  const { porComida, nut } = useLecturas();
  const { eje, hoy, destino } = useResumenDelArea();
  const leido = porComida.leido;
  const comidas = leido?.tipo === 'lista' ? (leido.datos.recordedByMeal?.meals ?? []) : [];
  const proteinas = nut.lectura?.PROTEIN;
  const media = proteinas?.tipo === 'lista' ? mediaDeLosDias(diasDeLaSerie(proteinas.datos.recorded, eje.desde, eje.hasta, hoy), hoy) : null;
  const maximo = Math.max(1, ...comidas.flatMap((c) => [c.planned.value ?? 0, c.recorded.value ?? 0]));
  let contenido: ReactNode;
  if (leido === null) contenido = <PiezaCargando que="las proteínas por comida" />;
  else if (leido.tipo === 'error') contenido = <PiezaConFalla que="las proteínas por comida" motivo={leido.motivo} onReintentar={porComida.recargar} />;
  else if (leido.tipo === 'sin-acceso') contenido = <PiezaSinAcceso que="Nutrición" />;
  else if (leido.tipo !== 'lista' || comidas.length === 0) contenido = <PiezaVacia>Sin registros en comidas del plan en el período.</PiezaVacia>;
  else
    contenido = (
      <>
        <ul className="ra-pareadas">
          {comidas.map((c) => (
            <li key={c.meal}>
              <span className="ra-pareadas__nombre">{c.meal}</span>
              <span className="ra-pareadas__barras" aria-hidden="true">
                <span className="ra-pareadas__fila">
                  {c.planned.value !== null ? <i className="ra-pareadas__hueca" style={{ width: `calc((100% - 6rem) * ${c.planned.value / maximo})` }} /> : null}
                  <small>{c.planned.value !== null ? `${numero(c.planned.value, 1)} g` : 'sin indicado'}</small>
                </span>
                <span className="ra-pareadas__fila">
                  {c.recorded.value !== null ? <i className="ra-pareadas__llena" style={{ width: `calc((100% - 6rem) * ${c.recorded.value / maximo})` }} /> : null}
                  <b>{c.recorded.value !== null ? `${numero(c.recorded.value, 1)} g` : 'sin días con cantidades'}</b>
                </span>
              </span>
              <span className="visualmente-oculto">
                {c.meal}: indicado en la opción {c.planned.value !== null ? `${numero(c.planned.value, 1)} g (${enDias(c.planned.days)})` : 'sin dato'}; registrado {c.recorded.value !== null ? `${numero(c.recorded.value, 1)} g de media (${enDias(c.recorded.days)})` : 'sin días con cantidades'}.
              </span>
            </li>
          ))}
        </ul>
        <p className="ra-nota">
          En el día: {objetivoGramos !== null ? <b>{numero(objetivoGramos)} g</b> : 'sin gramos'} indicados en el objetivo · {media?.media != null ? <b>{numero(media.media, 1)} g</b> : 'sin media'} registrados de media
          {media && media.dias > 0 ? ` (${enDias(media.dias)} con cantidades)` : ''}.
        </p>
      </>
    );
  return (
    <Pieza
      titulo="Proteínas por comida"
      ancla="proteinas-por-comida"
      destino={{ href: destino('registros'), texto: 'Registros' }}
      clip="NUTRITION_PROTEIN_BY_MEAL"
      bajada="Gramos por comida: lo indicado en la opción del plan registrada y la media de lo registrado, por día."
      cuerpo={cuerpo}
      numeros={
        comidas.length > 0
          ? {
              titulo: 'Proteínas por comida',
              cabecera: ['Comida', 'Indicado en la opción', 'Días', 'Registrado, media', 'Días', 'Días sin el dato'],
              filas: comidas.map((c) => [c.meal, c.planned.value !== null ? `${numero(c.planned.value, 1)} g` : '—', numero(c.planned.days), c.recorded.value !== null ? `${numero(c.recorded.value, 1)} g` : '—', numero(c.recorded.days), numero(c.recorded.daysWithoutValue)]),
            }
          : null
      }
      pie={
        comidas.length > 0 ? (
          <LeyendaDeLaPieza
            items={[
              [<svg key="a" viewBox="0 0 14 10" aria-hidden="true"><rect x={1} y={2} width={12} height={6} rx={1.5} className="ra-hueca" /></svg>, 'indicado en la opción del plan'],
              [<svg key="b" viewBox="0 0 14 10" aria-hidden="true"><rect x={1} y={2} width={12} height={6} rx={1.5} className="ra-dato" /></svg>, 'registrado, media'],
            ]}
          />
        ) : null
      }
    >
      {contenido}
    </Pieza>
  );
}

// ─── El peso: balanza y tomas ───────────────────────────────────────────────────────────────────

export function ElPeso() {
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['tomas', 'balanza'], cuerpo);
  const { tomas, balanza } = useLecturas();
  const { eje, hoy, destino } = useResumenDelArea();
  const W = useAncho(cuerpo, 480);
  const { nodo, props } = useGloboDelGrafico();
  const deTomas = tomas.lectura?.tipo === 'lista' ? pesosDeLasTomas(tomas.lectura.tomas).filter((p) => p.fecha >= eje.desde) : [];
  const deBalanza = balanza.leido?.tipo === 'lista' ? balanza.leido.dias.flatMap((d) => (d.weightKg !== null && d.date >= eje.desde ? [{ fecha: d.date, valor: d.weightKg }] : [])) : [];
  const cargando = (tomas.lectura === null || tomas.lectura.tipo === 'cargando') && balanza.leido === null;
  const conTomas = tomas.lectura !== null && tomas.lectura.tipo !== 'no-disponible';
  let contenido: ReactNode;
  if (cargando) contenido = <PiezaCargando que="el peso del período" />;
  else if (tomas.lectura?.tipo === 'error') contenido = <PiezaConFalla que="las tomas del período" motivo={tomas.lectura.motivo} onReintentar={tomas.recargar} />;
  else if (balanza.leido?.tipo === 'error') contenido = <PiezaConFalla que="la balanza de la persona" motivo={balanza.leido.motivo} onReintentar={balanza.recargar} />;
  else if (deTomas.length === 0 && deBalanza.length === 0)
    contenido = <PiezaVacia>{balanza.leido?.tipo === 'sin-acceso' && !conTomas ? 'Ni la balanza ni las tomas se ven con tu acceso actual.' : 'Sin peso en el período: aparece con una toma o con la balanza de la persona.'}</PiezaVacia>;
  else {
    const inicio = eje.semanas[0]!.lunes;
    const total = eje.semanas.length * 7;
    const x0 = 36;
    const x1 = W - 8;
    const x = (f: string) => x0 + ((x1 - x0) * (diasEntreFechasCiviles(inicio, f) + 0.5)) / total;
    const vs = [...deTomas.map((p) => p.valor), ...deBalanza.map((p) => p.valor)];
    const lo = Math.floor(Math.min(...vs) - 1);
    const hi = Math.ceil(Math.max(...vs) + 1);
    const alto = 150;
    const y = (v: number) => alto - 24 - ((v - lo) / (hi - lo || 1)) * (alto - 44);
    const marcas = [lo, Math.round((lo + hi) / 2), hi];
    contenido = (
      <>
        <svg className="ra-grafico" width={W} height={alto} viewBox={`0 0 ${W} ${alto}`} role="img" aria-label={`El peso en el período: ${deTomas.length} ${deTomas.length === 1 ? 'toma' : 'tomas'} y ${deBalanza.length} ${deBalanza.length === 1 ? 'día' : 'días'} de balanza. La tabla de los números está debajo.`} {...props}>
          {marcas.map((v) => (
            <g key={v}>
              <line x1={x0} x2={x1} y1={y(v)} y2={y(v)} className="ra-grilla" />
              <text x={x0 - 6} y={y(v) + 4} textAnchor="end" className="ra-tenue">
                {numero(v)}
              </text>
            </g>
          ))}
          {deTomas.length > 1 ? <polyline points={deTomas.map((p) => `${x(p.fecha)},${y(p.valor)}`).join(' ')} className="ra-linea" /> : null}
          {deBalanza.map((p) => (
            <circle key={`b${p.fecha}`} cx={x(p.fecha)} cy={y(p.valor)} r={3} className="ra-aro" data-globo={`Balanza, ${diaYMesCivil(p.fecha)}: ${numero(p.valor, 1)} kg (declarado)`} />
          ))}
          {deTomas.map((p, i) => (
            <circle key={`t${i}`} cx={x(p.fecha)} cy={y(p.valor)} r={4} className="ra-dato" data-globo={`Toma, ${diaYMesCivil(p.fecha)}: ${numero(p.valor, 1)} kg (medido)`} />
          ))}
          {eje.semanas
            .filter((s) => s.indice % 4 === 0)
            .map((s) => (
              <text key={s.lunes} x={x(s.lunes)} y={alto - 4} className="ra-tenue">
                {diaYMesCivil(s.lunes)}
              </text>
            ))}
        </svg>
        {nodo}
        <p className="ra-nota">
          {deTomas.length > 0 ? `Última toma: ${numero(deTomas[deTomas.length - 1]!.valor, 1)} kg, ${diaConSemana(deTomas[deTomas.length - 1]!.fecha, hoy)}` : 'Sin tomas en el período'}
          {' · '}
          {deBalanza.length > 0 ? `balanza: ${numero(deBalanza[deBalanza.length - 1]!.valor, 1)} kg, ${diaConSemana(deBalanza[deBalanza.length - 1]!.fecha, hoy)}` : balanza.leido?.tipo === 'sin-acceso' ? 'la balanza no se ve: la persona no te comparte sus hábitos' : 'sin balanza en el período'}
          .
        </p>
      </>
    );
  }
  return (
    <Pieza
      titulo="El peso: balanza y tomas"
      ancla="el-peso"
      destino={conTomas ? { href: destino('evolucion-antropometria'), texto: 'Antropometría' } : { href: destino('registros'), texto: 'Registros' }}
      clip="NUTRITION_WEIGHT"
      bajada="La balanza la declara la persona; la toma la mide el profesional. Son dos fuentes: nunca van en una sola línea."
      cuerpo={cuerpo}
      numeros={
        deTomas.length + deBalanza.length > 0
          ? {
              titulo: 'El peso en el período',
              cabecera: ['Día', 'Fuente', 'Peso'],
              filas: [...deTomas.map((p) => ({ ...p, f: 'toma (medido)' })), ...deBalanza.map((p) => ({ ...p, f: 'balanza (declarado)' }))].sort((a, b) => a.fecha.localeCompare(b.fecha)).map((p) => [diaConSemana(p.fecha, hoy), p.f, `${numero(p.valor, 1)} kg`]),
            }
          : null
      }
      pie={
        deTomas.length + deBalanza.length > 0 ? (
          <LeyendaDeLaPieza
            items={[
              [<svg key="a" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={3.4} className="ra-dato" /></svg>, 'toma (medido)'],
              [<svg key="b" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={3} className="ra-aro" /></svg>, 'balanza (declarado)'],
            ]}
          />
        ) : null
      }
    >
      {contenido}
    </Pieza>
  );
}

/** El último peso del período (la toma o la balanza más reciente), para los g/kg del objetivo (decisión del 13/11). */
export function useUltimoPeso(): { readonly valor: number; readonly fecha: string; readonly fuente: 'toma' | 'balanza' } | null {
  const { tomas, balanza } = useLecturas();
  const t = tomas.lectura?.tipo === 'lista' ? pesosDeLasTomas(tomas.lectura.tomas).at(-1) : undefined;
  const b = balanza.leido?.tipo === 'lista' ? [...balanza.leido.dias].filter((d) => d.weightKg !== null).sort((x, y) => x.date.localeCompare(y.date)).at(-1) : undefined;
  if (t && (!b || t.fecha >= b.date)) return { valor: t.valor, fecha: t.fecha, fuente: 'toma' };
  if (b && b.weightKg !== null) return { valor: b.weightKg, fecha: b.date, fuente: 'balanza' };
  return null;
}

/** Los días con sesión del plan de Entrenamiento, para la evaluación: «lunes, miércoles y viernes · del área de Entrenamiento». */
export function useDiasDeEntrenamiento(): readonly string[] | null {
  const { sesiones } = useLecturas();
  if (!sesiones || sesiones.lectura.tipo !== 'lista') return null;
  return sesiones.lectura.datos.setsByZone.prescribed?.weekdays ?? null;
}

/** Pide lecturas desde una pieza que no es de este archivo (el ciclo, el objetivo). */
export function usePedidoDeNutricion(claves: readonly string[], ref: React.RefObject<HTMLElement | null>) {
  usePedido(claves, ref);
}

export { useLecturas as useLecturasDeNutricion };
