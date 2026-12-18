'use client';

/**
 * El Resumen de Entrenamiento (maqueta aprobada por Elián el 2026-12-03): sus piezas, con las lecturas de la Vista general
 * y las de esta pantalla. Cada pieza pide lo suyo cuando entra en pantalla (`usePedido`).
 *
 * Lecturas que suma (además de las cinco del Resumen de siempre, con el contexto de revisión ahora del período):
 * - `trn`: API-PRJ-01 `TRAINING_PRESCRIBED_VS_RECORDED` del período (DL-217, la misma de la Vista general);
 * - `series`: la misma clave en las semanas cerradas con la versión vigente (las series por semana);
 * - `plan`: API-SER-01 de la versión vigente (la agenda, las fases y la duración estimada de cada sesión);
 * - `fuerza`: API-PRJ-01 `TRAINING_STRENGTH_ESTIMATE_BY_EXERCISE`, una por ejercicio con estimación (hasta cuatro);
 * - `esfuerzo`: API-ESF-02; `notas`: API-TRN-25-LISTA; `tomas`: API-ANT-06, solo con acceso a Antropometría.
 *
 * Reglas: nada de «cumplimiento» ni «volumen»; lo indicado al lado de lo registrado, sin restar; un cero se dice «0», con
 * su aclaración; tinta neutra para las series; la carga de la semana no lleva colores ni umbrales.
 */
import {
  agendaPorDiaDeLaSemana,
  cambiosEnLasSesiones,
  cargaPorSemana,
  detalleDeLosGrupos,
  diasEntreFechasCiviles,
  diaDeLaSemanaCivil,
  duracionEstimadaDeLaSesion,
  ejerciciosConMasSesiones,
  entraEnLaEstimacion,
  fechasDeLasFases,
  fechasPrevistas,
  medianaDe,
  mejorSerieDeCadaSemana,
  numero,
  proximasFechas,
  semanasCerradasDesde,
  semanasDeEntrenamiento,
  seriesPorSemana,
  sumarDiasCiviles,
  textoDeLaMejorSerie,
  ultimaDeCadaSemana,
  ventanasDeLasSesiones,
  type ContextoDeRevisionDeEntrenamientoResponse,
  type EjeDeLasSemanas,
  type EsfuerzosDeLaSesionResponse,
  type NotasDeLasSesionesResponse,
  type PlanConObjetivos,
  type ResultadoDeEntrenamientoIndicadoYRegistrado,
  type SesionConObjetivos,
} from '@be/domain';
import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react';
import { api, type Resultado } from '../../../../lib/api';
import { diaYMesCivil } from '../../../../lib/formato';
import { compartirLecturaEnCurso, leerProyeccionCompartida } from '../graficos/lecturas';
import { useLeido } from '../graficos/entrenamiento/lecturas-del-ejercicio';
import { limitarLectura, motivoDeFalla, useSeguimiento } from '../seguimiento/contexto';
import { useLecturaDeLaComposicion, type LecturaDeLaComposicion } from '../seguimiento/composicion-en-pantalla';
import { useEntrenamientoDeLaVistaGeneral, type LecturaDeEntrenamiento, type Leido } from '../seguimiento/lecturas-de-la-vista-general';
import { dias as enDias, diaConSemana, LeyendaDeLaPieza, Pieza, PiezaCargando, PiezaConFalla, PiezaSinAcceso, PiezaVacia, useAncho, useGloboDelGrafico, usePedido, useResumenDelArea, type CifraDelResumen } from './base';

type Contexto = ContextoDeRevisionDeEntrenamientoResponse['data'];

// ─── Las lecturas de la raíz ────────────────────────────────────────────────────────────────────

export interface FuerzaDelResumen {
  readonly exerciseId: string;
  readonly nombre: string;
  readonly sesiones: number;
  readonly estimable: boolean;
  readonly puntos: Leido<readonly { readonly date: string; readonly value: number }[]>;
}

export interface LecturasDeEntrenamiento {
  readonly trn: { readonly lectura: LecturaDeEntrenamiento; readonly recargar: () => void };
  readonly series: { readonly leido: { readonly tramo: ReturnType<typeof semanasCerradasDesde>; readonly r: Leido<ResultadoDeEntrenamientoIndicadoYRegistrado> } | null; readonly recargar: () => void };
  readonly plan: { readonly leido: Leido<PlanConObjetivos> | null; readonly recargar: () => void };
  readonly fuerza: { readonly leido: readonly FuerzaDelResumen[] | null; readonly recargar: () => void };
  readonly esfuerzo: { readonly leido: Leido<EsfuerzosDeLaSesionResponse['data']> | null; readonly recargar: () => void };
  readonly notas: { readonly leido: Leido<NotasDeLasSesionesResponse['data']> | null; readonly recargar: () => void };
  readonly tomas: { readonly lectura: LecturaDeLaComposicion | null; readonly recargar: () => void };
  readonly contexto: Contexto | null;
  /** La versión vigente (la de la lista de planes), si hay. */
  readonly vigente: { readonly planId: string; readonly numero: number; readonly desde: string } | null;
}

const ContextoDeLecturas = createContext<LecturasDeEntrenamiento | null>(null);
export const useLecturasDeEntrenamiento = (): LecturasDeEntrenamiento => {
  const c = useContext(ContextoDeLecturas);
  if (!c) throw new Error('fuera del Resumen de Entrenamiento');
  return c;
};

function leidoDe<T>(r: Resultado<{ data: T }>, sesionPerdida: (x: Resultado<unknown>) => boolean): Leido<T> | null {
  if (sesionPerdida(r)) return null;
  if (!r.ok) return r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND' ? { tipo: 'sin-acceso' } : { tipo: 'error', motivo: motivoDeFalla(r) };
  return { tipo: 'lista', datos: r.datos.data };
}

function leidoDeLaProyeccion<K extends 'TRAINING_PRESCRIBED_VS_RECORDED' | 'TRAINING_STRENGTH_ESTIMATE_BY_EXERCISE'>(r: Awaited<ReturnType<typeof api.proyeccion>>, sesionPerdida: (x: Resultado<unknown>) => boolean, kind: K) {
  if (sesionPerdida(r)) return null;
  if (!r.ok) return r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND' ? ({ tipo: 'sin-acceso' } as const) : ({ tipo: 'error', motivo: motivoDeFalla(r) } as const);
  const d = r.datos.data;
  if (d.dataState === 'NOT_AVAILABLE_TO_VIEW') return { tipo: 'sin-acceso' } as const;
  return d.result && d.result.kind === kind ? ({ tipo: 'lista', datos: d.result as Extract<NonNullable<typeof d.result>, { kind: K }> } as const) : null;
}

export function ProveedorDeLecturasDeEntrenamiento({
  pedidas,
  contexto,
  vigente,
  conAntropometria,
  children,
}: {
  pedidas: ReadonlySet<string>;
  contexto: Contexto | null;
  vigente: LecturasDeEntrenamiento['vigente'];
  conAntropometria: boolean;
  children: ReactNode;
}) {
  const { token, asesoradoId, periodo, sesionPerdida } = useSeguimiento();
  const hoy = periodo.hasta;
  const trn = useEntrenamientoDeLaVistaGeneral(pedidas.has('trn'));
  const tramo = vigente ? semanasCerradasDesde(vigente.desde > periodo.desde ? vigente.desde : periodo.desde, hoy) : null;
  const series = useLeido(pedidas.has('series') && vigente ? `ra-series|${asesoradoId}|${tramo?.desde ?? 'nada'}|${tramo?.hasta ?? ''}` : null, async () => {
    if (!tramo) return { tramo: null, r: { tipo: 'cargando' } as Leido<ResultadoDeEntrenamientoIndicadoYRegistrado> };
    const r = leidoDeLaProyeccion(await leerProyeccionCompartida(token, asesoradoId, 'TRAINING_PRESCRIBED_VS_RECORDED', { periodStart: tramo.desde, periodEnd: tramo.hasta }), sesionPerdida, 'TRAINING_PRESCRIBED_VS_RECORDED');
    return r === null ? null : { tramo, r: r as Leido<ResultadoDeEntrenamientoIndicadoYRegistrado> };
  });
  const plan = useLeido(pedidas.has('plan') && vigente ? `ra-plan|${vigente.planId}` : null, async () =>
    leidoDe(await compartirLecturaEnCurso(`objetivos|${vigente!.planId}`, () => limitarLectura(() => api.planConObjetivos(token, vigente!.planId))), sesionPerdida),
  );
  const elegidos = useMemo(() => ejerciciosConMasSesiones(contexto?.registeredExecutions ?? [], periodo.desde, hoy, 5), [contexto, periodo.desde, hoy]);
  const fuerza = useLeido(pedidas.has('fuerza') && contexto ? `ra-fuerza|${asesoradoId}|${periodo.desde}|${hoy}|${elegidos.map((e) => e.exerciseId).join(',')}` : null, async () => {
    const lista = elegidos.map((e) => ({ ...e, estimable: entraEnLaEstimacion(e.exerciseId) }));
    const rs = await Promise.all(
      lista.map((e) =>
        e.estimable ? leerProyeccionCompartida(token, asesoradoId, 'TRAINING_STRENGTH_ESTIMATE_BY_EXERCISE', { periodStart: periodo.desde, periodEnd: hoy, exerciseId: e.exerciseId, unit: 'kg', includeOrientative: 'false' }) : Promise.resolve(null),
      ),
    );
    if (rs.some((r) => r !== null && sesionPerdida(r))) return null;
    return lista.map((e, i): FuerzaDelResumen => {
      const r = rs[i];
      if (!r) return { ...e, puntos: { tipo: 'lista', datos: [] } };
      const l = leidoDeLaProyeccion(r, sesionPerdida, 'TRAINING_STRENGTH_ESTIMATE_BY_EXERCISE');
      if (l === null) return { ...e, puntos: { tipo: 'lista', datos: [] } };
      if (l.tipo !== 'lista') return { ...e, puntos: l };
      return { ...e, puntos: { tipo: 'lista', datos: (l.datos.estimate?.points ?? []).map((p) => ({ date: p.date, value: p.estimate.value })) } };
    });
  });
  const esfuerzo = useLeido(pedidas.has('esfuerzo') ? `ra-esfuerzo|${asesoradoId}|${periodo.desde}|${hoy}` : null, async () => leidoDe(await limitarLectura(() => api.esfuerzosDeLaSesion(token, asesoradoId, { periodStart: periodo.desde, periodEnd: hoy })), sesionPerdida));
  const notas = useLeido(pedidas.has('notas') ? `ra-notas|${asesoradoId}|${periodo.desde}|${hoy}` : null, async () => leidoDe(await limitarLectura(() => api.notasDeLasSesiones(token, asesoradoId, { periodStart: periodo.desde, periodEnd: hoy })), sesionPerdida));
  const tomas = useLecturaDeLaComposicion(token, asesoradoId, pedidas.has('tomas') && conAntropometria ? periodo.desde : null, hoy, sesionPerdida);
  const valor: LecturasDeEntrenamiento = {
    trn,
    series,
    plan,
    fuerza,
    esfuerzo,
    notas,
    tomas: { lectura: conAntropometria ? (pedidas.has('tomas') ? tomas.lectura : null) : { tipo: 'no-disponible' }, recargar: tomas.recargar },
    contexto,
    vigente,
  };
  return <ContextoDeLecturas.Provider value={valor}>{children}</ContextoDeLecturas.Provider>;
}

// ─── Lo que sale del plan vigente ───────────────────────────────────────────────────────────────

/** Las sesiones del plan, en el orden del plan (las de las fases y las de sus microciclos). */
export function sesionesDelPlan(p: PlanConObjetivos): SesionConObjetivos[] {
  return p.blocks.flatMap((b) => [...b.sessions, ...b.microcycles.flatMap((m) => m.sessions)]);
}

/** Las fases con fechas, el fin del plan y la agenda con sus ventanas. */
export function calendarioDelPlan(p: PlanConObjetivos) {
  const fases = fechasDeLasFases(p.planning ?? null, p.blocks);
  const conFechas = p.blocks.flatMap((b, i) => {
    const f = fases[i];
    return f ? [{ desde: f.desde, hasta: f.hasta, texto: `${b.label}${b.purpose ? ` · ${b.purpose}` : ''}` }] : [];
  });
  const fin = p.planning?.startDate && p.planning.weeks ? sumarDiasCiviles(p.planning.startDate, p.planning.weeks * 7 - 1) : (conFechas.at(-1)?.hasta ?? null);
  return { fases: conFechas, fin, ventanas: ventanasDeLasSesiones(p.planning ?? null, p.blocks) };
}

/** El número de cada sesión, por su nombre: el orden del plan (1, 2, 3…). Sin plan, el orden en que aparecen. */
function numerosDeLasSesiones(plan: PlanConObjetivos | null, r: ResultadoDeEntrenamientoIndicadoYRegistrado | null): Map<string, number> {
  const nombres = plan ? sesionesDelPlan(plan).map((s) => s.label) : [...new Set((r?.plannedDates ?? []).map((p) => p.sessionLabel))];
  const m = new Map<string, number>();
  for (const n of nombres) if (!m.has(n)) m.set(n, m.size + 1);
  return m;
}

// ─── Las cinco cifras ───────────────────────────────────────────────────────────────────────────

export function useCifrasDeEntrenamiento(corte: string | null, sinContexto = false): readonly CifraDelResumen[] | null {
  const { trn, esfuerzo, plan } = useLecturasDeEntrenamiento();
  const { hoy } = useResumenDelArea();
  return useMemo(() => {
    if (trn.lectura.tipo !== 'lista') return null;
    const r = trn.lectura.datos;
    const indicado = r.setsByZone.prescribed;
    const hechas = r.sessions.filter((s) => s.sessionCondition !== 'NOT_COMPLETED');
    const noRealizadas = r.sessions.length - hechas.length;
    const efforts = esfuerzo.leido?.tipo === 'lista' ? esfuerzo.leido.datos.efforts : [];
    const minutos = efforts.flatMap((e) => (e.durationMinutes !== null ? [e.durationMinutes] : []));
    const estimadas = plan.leido?.tipo === 'lista' ? sesionesDelPlan(plan.leido.datos).flatMap((s) => (duracionEstimadaDeLaSesion(s as never)?.totalMinutos ?? null) ?? []) : [];
    const desde = corte ? hechas.filter((s) => s.date >= corte).length : null;
    const DIAS: Record<string, string> = { MONDAY: 'lunes', TUESDAY: 'martes', WEDNESDAY: 'miércoles', THURSDAY: 'jueves', FRIDAY: 'viernes', SATURDAY: 'sábado', SUNDAY: 'domingo' };
    const diasDelPlan = (indicado?.weekdays ?? []).map((d) => DIAS[d] ?? d);
    return [
      { rotulo: 'Indicado en el plan', marca: 'hueco', valor: indicado && indicado.sessionsPerWeek > 0 ? numero(indicado.sessionsPerWeek) : '—', unidad: 'por semana', base: indicado ? (diasDelPlan.length > 1 ? `${diasDelPlan.slice(0, -1).join(', ')} y ${diasDelPlan.at(-1)}` : (diasDelPlan[0] ?? 'sin días en la agenda')) : 'sin plan vigente' },
      { rotulo: 'Registradas', marca: 'lleno', valor: numero(hechas.length), unidad: hechas.length === 1 ? 'sesión' : 'sesiones', base: `en el período${noRealizadas > 0 ? ` · ${numero(noRealizadas)} más como no realizada${noRealizadas === 1 ? '' : 's'}` : ''}` },
      {
        rotulo: 'Duración',
        valor: minutos.length ? numero(Math.round(medianaDe(minutos) ?? 0)) : '—',
        unidad: 'min',
        base: minutos.length ? `mediana${estimadas.length ? ` · el plan estima de ${numero(Math.min(...estimadas))} a ${numero(Math.max(...estimadas))}` : ''}` : esfuerzo.leido === null ? 'leyendo…' : 'sin minutos registrados',
      },
      { rotulo: 'Esfuerzo de la sesión', valor: efforts.length ? numero(Math.round(medianaDe(efforts.map((e) => e.rating)) ?? 0)) : '—', unidad: 'de 10', base: efforts.length ? `mediana de ${numero(efforts.length)} ${efforts.length === 1 ? 'sesión' : 'sesiones'} con dato` : esfuerzo.leido === null ? 'leyendo…' : 'sin dato en el período' },
      sinContexto ? { rotulo: 'Desde la revisión', valor: '—', base: 'no se pudo leer' } : desde !== null ? { rotulo: 'Desde la revisión', valor: numero(desde), unidad: desde === 1 ? 'sesión' : 'sesiones', base: `registradas desde el ${diaYMesCivil(corte!)}` } : { rotulo: 'Desde la revisión', valor: '—', base: 'todavía sin revisiones' },
    ];
  }, [trn.lectura, esfuerzo.leido, plan.leido, corte, hoy, sinContexto]);
}

// ─── La agenda, semana por semana ───────────────────────────────────────────────────────────────

const DIAS_CORTOS = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'] as const;
const NOMBRE_DEL_ESTADO: Readonly<Record<string, string>> = {
  REGISTRADA: 'registrada',
  OTRO_DIA: 'registrada fuera de su día',
  PLAN_SIN_REGISTRO: 'del plan, sin registro',
  HOY_PLAN: 'del plan, hoy',
  NO_REALIZADA: 'registrada como no realizada',
  HECHA_OTRO_DIA: 'del plan, hecha otro día',
  DESPUES: 'prevista',
  NADA: '',
};

export function LaAgenda({ corte }: { corte: string | null }) {
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['trn', 'plan'], cuerpo);
  const { trn, plan } = useLecturasDeEntrenamiento();
  const { eje, hoy, destino } = useResumenDelArea();
  const W = useAncho(cuerpo, 640);
  const { nodo, props } = useGloboDelGrafico();
  const r = trn.lectura.tipo === 'lista' ? trn.lectura.datos : null;
  const p = plan.leido?.tipo === 'lista' ? plan.leido.datos : null;
  const semanas = useMemo(() => (r ? semanasDeEntrenamiento(eje, r) : null), [r, eje]);
  const numeros = useMemo(() => numerosDeLasSesiones(p, r), [p, r]);
  // Lo que falta de esta semana, de la agenda del plan vigente: «prevista».
  const futuras = useMemo(() => {
    if (!p?.agenda) return [] as { date: string; label: string }[];
    const { ventanas } = calendarioDelPlan(p);
    const domingo = sumarDiasCiviles(hoy, 6 - diaDeLaSemanaCivil(hoy));
    const nombre = new Map(sesionesDelPlan(p).map((s) => [s.sessionId, s.label]));
    return fechasPrevistas(p.agenda, sumarDiasCiviles(hoy, 1), domingo, ventanas).map((f) => ({ date: f.date, label: nombre.get(f.sessionId) ?? '' }));
  }, [p, hoy]);
  let contenido: ReactNode;
  if (trn.lectura.tipo === 'cargando') contenido = <PiezaCargando que="la agenda del período" />;
  else if (trn.lectura.tipo === 'error') contenido = <PiezaConFalla que="la agenda del período" motivo={trn.lectura.motivo} onReintentar={trn.recargar} />;
  else if (trn.lectura.tipo === 'sin-acceso' || !r || !semanas) contenido = <PiezaSinAcceso que="Entrenamiento" />;
  else if (r.plannedDates.length === 0 && r.sessions.length === 0) contenido = <PiezaVacia>Sin fechas previstas ni sesiones en el período: aparecen con un plan con agenda.</PiezaVacia>;
  else {
    const porDia = agendaPorDiaDeLaSemana(r, eje.desde, hoy);
    // Antes de la primera fecha prevista o la primera sesión, una semana no dice «0»: no se esperaba nada.
    const primeraFecha = [...r.plannedDates.map((x) => x.date), ...r.sessions.map((x) => x.date)].sort()[0] ?? hoy;
    const primeraSemana = sumarDiasCiviles(primeraFecha, -diaDeLaSemanaCivil(primeraFecha));
    const x0 = 34;
    const derecha = 78;
    const n = semanas.length;
    const paso = Math.min(46, (W - x0 - derecha) / n);
    const fila = 22;
    const y0 = 24;
    const alto = y0 + 7 * fila + 52;
    const cx = (i: number) => x0 + paso * i + paso / 2;
    const cy = (d: number) => y0 + d * fila;
    const marca = (estado: string, x: number, y: number, numero: number | null, globo: string, k: string) => {
      const texto = numero !== null ? (
        <text x={x} y={y + 3.6} textAnchor="middle" className={estado === 'REGISTRADA' || estado === 'OTRO_DIA' ? 'ra-numero-en-marca' : 'ra-numero-hueco'}>
          {numero}
        </text>
      ) : null;
      const rombo = (clase: string) => <path d={`M${x} ${y - 7.5}l7.5 7.5-7.5 7.5-7.5-7.5z`} className={clase} />;
      return (
        <g key={k} data-globo={globo}>
          {/* Una sesión registrada es un punto lleno, también la que no cae en una fecha prevista (el globo lo dice). */}
          {estado === 'REGISTRADA' || estado === 'OTRO_DIA' ? <circle cx={x} cy={y} r={7.5} className="ra-dato" /> : null}
          {estado === 'PLAN_SIN_REGISTRO' ? rombo('ra-rombo') : null}
          {estado === 'HOY_PLAN' || estado === 'DESPUES' ? rombo('ra-rombo ra-rombo--punteado') : null}
          {estado === 'HECHA_OTRO_DIA' ? rombo('ra-rombo ra-rombo--punteado') : null}
          {estado === 'NO_REALIZADA' ? (
            <>
              <circle cx={x} cy={y} r={7} className="ra-aro" />
              <line x1={x - 5} y1={y + 5} x2={x + 5} y2={y - 5} className="ra-tachado" />
            </>
          ) : null}
          {estado !== 'NO_REALIZADA' ? texto : null}
        </g>
      );
    };
    contenido = (
      <>
        <svg className="ra-grafico" width={W} height={alto} viewBox={`0 0 ${W} ${alto}`} role="img" aria-label={`La agenda del período, semana por semana: ${semanas.map((s) => `semana del ${diaYMesCivil(s.lunes)}, ${s.registradas ?? 0} registradas de ${s.indicadas ?? 0} previstas`).join('; ')}. La tabla de los números está debajo.`} {...props}>
          {semanas.map((s, i) => (s.enCurso ? <rect key="hoy" x={cx(i) - paso / 2 + 2} y={y0 - 14} width={paso - 4} height={7 * fila + 6} rx={6} className="ra-hoy-columna" /> : null))}
          {semanas.map((s, i) =>
            s.enCurso ? (
              <text key="hoy-t" x={cx(i)} y={y0 - 16} textAnchor="middle" className="ra-hoy__texto">
                hoy
              </text>
            ) : null,
          )}
          {DIAS_CORTOS.map((d, k) => (
            <text key={d} x={x0 - 8} y={cy(k) + 4} textAnchor="end" className="ra-tenue ra-chico">
              {d}
            </text>
          ))}
          {semanas.map((s, i) =>
            s.dias.map((d, k) => {
              const futura = d.estado === 'DESPUES' ? futuras.find((f) => f.date === d.fecha) : undefined;
              const estado = futura ? 'DESPUES' : d.estado;
              if (estado === 'NADA' || (estado === 'DESPUES' && !futura)) return null;
              const nombre = futura ? futura.label : (d.sesiones[0] ?? '');
              const numero = nombre ? (numeros.get(nombre) ?? null) : null;
              return marca(estado, cx(i), cy(k), numero, `${diaConSemana(d.fecha, hoy)}: ${nombre ? `${nombre} · ` : ''}${NOMBRE_DEL_ESTADO[estado]}${d.hecha ? ` (hecha el ${diaYMesCivil(d.hecha)})` : ''}`, `${s.lunes}-${k}`);
            }),
          )}
          <text x={W - 4} y={y0 - 16} textAnchor="end" className="ra-tenue">
            registradas
          </text>
          {porDia.map((d) => (
            <text key={d.dia} x={W - 4} y={cy(d.dia) + 4} textAnchor="end" data-globo={`Los ${['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'][d.dia]}: ${d.registradas} de ${d.previstas} fechas previstas tienen una sesión registrada`}>
              <tspan className="ra-fuerte">{numero(d.registradas)}</tspan>
              <tspan className="ra-tenue"> de {numero(d.previstas)}</tspan>
            </text>
          ))}
          <text x={x0 - 8} y={y0 + 7 * fila + 10} textAnchor="end" className="ra-tenue ra-chico">
            reg.
          </text>
          <text x={x0 - 8} y={y0 + 7 * fila + 26} textAnchor="end" className="ra-tenue ra-chico">
            prev.
          </text>
          {semanas.map((s, i) => (
            <g key={`c${s.lunes}`}>
              {/* Antes de la primera fecha prevista o la primera sesión, la semana no dice «0»: no se esperaba nada. */}
              <text x={cx(i)} y={y0 + 7 * fila + 10} textAnchor="middle" className="ra-fuerte" data-globo={s.registradas === 0 ? 'Sin sesiones registradas: no quiere decir que no entrenó.' : undefined}>
                {s.registradas === null || s.lunes < primeraSemana ? '' : numero(s.registradas)}
              </text>
              <text x={cx(i)} y={y0 + 7 * fila + 26} textAnchor="middle" className="ra-tenue">
                {s.indicadas === null || s.lunes < primeraSemana ? '' : numero(s.indicadas)}
              </text>
              {i % 2 === 0 ? (
                <text x={cx(i)} y={alto - 4} textAnchor="middle" className="ra-tenue">
                  {diaYMesCivil(s.lunes)}
                </text>
              ) : null}
            </g>
          ))}
        </svg>
        {nodo}
      </>
    );
  }
  const sesionesEnPalabras = [...numeros].map(([n, i]) => `${i}`).join(', ');
  return (
    <Pieza
      titulo="La agenda, semana por semana"
      ancla="la-agenda"
      destino={{ href: destino('ejecuciones'), texto: 'Registros' }}
      clip="TRAINING_AGENDA"
      clase="ra-pieza--ancha"
      bajada={r?.setsByZone.prescribed ? `Cada sesión del plan en su día, con su número${sesionesEnPalabras ? ` (${sesionesEnPalabras})` : ''}.` : 'Cada sesión del plan en su día, con su número.'}
      cuerpo={cuerpo}
      numeros={
        semanas
          ? {
              titulo: 'La agenda, semana por semana',
              cabecera: ['Semana del', 'Registradas', 'Previstas', 'Sin registro', 'No realizadas'],
              filas: semanas.map((s) => [diaYMesCivil(s.lunes), s.registradas === null ? '—' : numero(s.registradas), s.indicadas === null ? '—' : numero(s.indicadas), numero(s.sinRegistro), numero(s.noRealizadas)]),
            }
          : null
      }
      pie={
        semanas ? (
          <LeyendaDeLaPieza
            items={[
              [<svg key="a" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={4} className="ra-dato" /></svg>, 'registrada'],
              [<svg key="b" viewBox="0 0 14 10" aria-hidden="true"><path d="M7 1 11 5 7 9 3 5z" className="ra-rombo" /></svg>, 'del plan, sin registro'],
              [<svg key="c" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={3.6} className="ra-aro" /><line x1={4.5} y1={7.5} x2={9.5} y2={2.5} className="ra-tachado" /></svg>, 'registrada como no realizada'],
              [<svg key="d" viewBox="0 0 14 10" aria-hidden="true"><path d="M7 1 11 5 7 9 3 5z" className="ra-rombo ra-rombo--punteado" /></svg>, 'prevista o hecha otro día'],
            ]}
          />
        ) : null
      }
    >
      {corte ? <span hidden data-corte={corte} /> : null}
      {contenido}
    </Pieza>
  );
}

// ─── Lo que viene ───────────────────────────────────────────────────────────────────────────────

export function LoQueViene() {
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['plan', 'trn'], cuerpo);
  const { plan, vigente, trn } = useLecturasDeEntrenamiento();
  const { hoy, destino, eje } = useResumenDelArea();
  const p = plan.leido?.tipo === 'lista' ? plan.leido.datos : null;
  const datos = useMemo(() => {
    if (!p?.agenda) return null;
    const { ventanas, fin } = calendarioDelPlan(p);
    const sesiones = new Map(sesionesDelPlan(p).map((s) => [s.sessionId, s]));
    const previstas = fechasPrevistas(p.agenda, sumarDiasCiviles(hoy, 1), sumarDiasCiviles(hoy, 35), ventanas);
    return { proximas: proximasFechas(previstas, hoy, 3, fin).map((f) => ({ f, s: sesiones.get(f.sessionId) ?? null })), fin };
  }, [p, hoy]);
  const estaSemana = useMemo(() => {
    if (trn.lectura.tipo !== 'lista') return null;
    const semana = semanasDeEntrenamiento(eje, trn.lectura.datos).find((s) => s.enCurso);
    return semana ? semana.dias.filter((d) => d.estado !== 'NADA' && d.estado !== 'DESPUES') : null;
  }, [trn.lectura, eje]);
  let contenido: ReactNode;
  if (!vigente) contenido = <PiezaVacia>Sin plan vigente: lo que viene aparece al activar uno.</PiezaVacia>;
  else if (plan.leido === null) contenido = <PiezaCargando que="lo que viene en la agenda" forma="tarjeta" />;
  else if (plan.leido.tipo === 'error') contenido = <PiezaConFalla que="el plan vigente" motivo={plan.leido.motivo} onReintentar={plan.recargar} />;
  else if (plan.leido.tipo !== 'lista') contenido = <PiezaSinAcceso que="El plan" />;
  // Un plan sin agenda es válido: la persona elige cuándo entrena. Se dice qué falta y dónde se elige, no que falla algo.
  else if (!datos)
    contenido = <PiezaVacia>Las sesiones del plan no tienen días: la persona elige cuándo entrena. Para ver lo que viene, elegí los días en el plan.</PiezaVacia>;
  else
    contenido = (
      <>
        <ul className="ra-lista-con-fecha">
          {datos.proximas.map(({ f, s }) => {
            const estimada = s ? duracionEstimadaDeLaSesion(s as never) : null;
            return (
              <li key={`${f.date}-${f.sessionId}`}>
                <span className="ra-tenue">{diaConSemana(f.date, hoy)}</span>
                <span>
                  <b>{s?.label ?? 'Sesión del plan'}</b>
                  <small>{s ? `${numero(s.prescriptions.length)} ${s.prescriptions.length === 1 ? 'ejercicio' : 'ejercicios'}` : ''}</small>
                </span>
                <span className="ra-tenue">{estimada ? `~${numero(estimada.totalMinutos)} min` : ''}</span>
              </li>
            );
          })}
          {datos.fin && datos.fin > hoy && diasEntreFechasCiviles(hoy, datos.fin) <= 35 ? (
            <li>
              <span className="ra-tenue">{diaConSemana(datos.fin, hoy)}</span>
              <span>
                <b>Termina la versión {vigente.numero}</b>
                <small>el plan no tiene todavía una versión siguiente</small>
              </span>
              <span />
            </li>
          ) : null}
        </ul>
        {datos.proximas.length === 0 ? <PiezaVacia>Sin fechas previstas en las próximas cinco semanas.</PiezaVacia> : null}
        {estaSemana && estaSemana.length > 0 ? (
          <p className="ra-nota">
            <b>Esta semana:</b> {estaSemana.map((d) => `${diaConSemana(d.fecha, hoy)} · ${d.sesiones[0] ?? 'sesión'} (${NOMBRE_DEL_ESTADO[d.estado]})`).join(' · ')}
          </p>
        ) : null}
      </>
    );
  return (
    <Pieza titulo="Lo que viene" ancla="lo-que-viene" destino={{ href: destino('plan'), texto: 'Plan' }} cuerpo={cuerpo}>
      {contenido}
    </Pieza>
  );
}

// ─── Lo que escribió la persona ─────────────────────────────────────────────────────────────────

export function LoQueEscribio({ nombre }: { nombre: string | null }) {
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['notas'], cuerpo);
  const { notas, contexto } = useLecturasDeEntrenamiento();
  const { hoy, destino } = useResumenDelArea();
  const sesion = new Map((contexto?.registeredExecutions ?? []).map((x) => [x.executionId, x.plannedSession.label]));
  let contenido: ReactNode;
  if (notas.leido === null) contenido = <PiezaCargando que="las notas de las sesiones" forma="tarjeta" />;
  else if (notas.leido.tipo === 'error') contenido = <PiezaConFalla que="las notas de las sesiones" motivo={notas.leido.motivo} onReintentar={notas.recargar} />;
  else if (notas.leido.tipo !== 'lista') contenido = <PiezaSinAcceso que="Las notas de las sesiones" />;
  else if (notas.leido.datos.notes.length === 0) contenido = <PiezaVacia>Sin notas en las sesiones del período.</PiezaVacia>;
  else
    contenido = (
      <ul className="ra-citas">
        {notas.leido.datos.notes.slice(0, 3).map((n) => (
          <li key={n.noteId}>
            <blockquote>«{n.text}»</blockquote>
            <p className="ra-tenue">
              {diaConSemana(n.executionDate, hoy)}
              {sesion.get(n.executionId) ? ` · ${sesion.get(n.executionId)}` : ''}
            </p>
          </li>
        ))}
      </ul>
    );
  return (
    <Pieza titulo={`Lo que escribió ${nombre ?? 'la persona'}`} ancla="lo-que-escribio" destino={{ href: destino('ejecuciones'), texto: 'Registros' }} clase="ra-pieza--entera" cuerpo={cuerpo} bajada="BE no las interpreta: son sus palabras, con la sesión y la fecha.">
      {contenido}
    </Pieza>
  );
}

// ─── Series por semana, por músculo ─────────────────────────────────────────────────────────────

export function SeriesPorMusculo() {
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['series'], cuerpo);
  const { series, vigente } = useLecturasDeEntrenamiento();
  const { destino } = useResumenDelArea();
  const leido = series.leido;
  const datos = leido?.r.tipo === 'lista' && leido.r.datos && leido.tramo ? { d: detalleDeLosGrupos(leido.r.datos.setsByZone), tramo: leido.tramo, r: leido.r.datos } : null;
  const max = datos ? Math.max(1, ...datos.d.grupos.flatMap((g) => g.musculos.flatMap((m) => [m.plan ?? 0, seriesPorSemana(m.registradas, datos.tramo.semanas) ?? 0]))) : 1;
  let contenido: ReactNode;
  if (!vigente) contenido = <PiezaVacia>Sin plan vigente: las series por músculo aparecen al activar uno.</PiezaVacia>;
  else if (leido === null) contenido = <PiezaCargando que="las series por músculo" />;
  else if (!leido.tramo) contenido = <PiezaVacia>La versión vigente todavía no tiene una semana cerrada: las series por semana aparecen el lunes.</PiezaVacia>;
  else if (leido.r.tipo === 'error') contenido = <PiezaConFalla que="las series por músculo" motivo={leido.r.motivo} onReintentar={series.recargar} />;
  else if (leido.r.tipo !== 'lista' || !datos) contenido = <PiezaSinAcceso que="Entrenamiento" />;
  else {
    const grupos = datos.d.grupos.filter((g) => g.musculos.length > 0);
    contenido =
      grupos.length === 0 ? (
        <PiezaVacia>Sin series por músculo en el tramo: los ejercicios no tienen zonas cargadas.</PiezaVacia>
      ) : (
        <div className="ra-musculos">
          {grupos.map((g) => (
            <div key={g.clave} className="ra-musculos__grupo">
              <p className="ra-musculos__titulo">
                <span>{g.nombre}</span>
                <span className="ra-tenue">ind.</span>
                <span className="ra-tenue">reg.</span>
              </p>
              <ul>
                {g.musculos.map((m) => {
                  const reg = seriesPorSemana(m.registradas, datos.tramo.semanas);
                  return (
                    <li key={m.zoneId}>
                      <span className="ra-musculos__nombre">{m.nombre}</span>
                      <span className="ra-musculos__barras" aria-hidden="true">
                        {m.plan !== null ? <i className="ra-pareadas__hueca" style={{ width: `${(m.plan / max) * 100}%` }} /> : null}
                        {reg !== null ? <i className="ra-pareadas__llena" style={{ width: `${(reg / max) * 100}%` }} /> : null}
                      </span>
                      <span className="ra-musculos__numero">{m.plan === null ? '—' : numero(m.plan, m.plan % 1 ? 1 : 0)}</span>
                      <b className="ra-musculos__numero">{reg === null ? '—' : numero(reg, reg % 1 ? 1 : 0)}</b>
                      <span className="visualmente-oculto">
                        {m.nombre}: indicado {m.plan === null ? 'sin plan' : numero(m.plan, 1)}, registrado {reg === null ? 'sin dato' : numero(reg, 1)} series por semana.
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      );
  }
  return (
    <Pieza
      titulo="Series por semana, por músculo"
      ancla="series-por-musculo"
      destino={{ href: destino('plan'), texto: 'Plan' }}
      clip="TRAINING_SETS_BY_MUSCLE"
      clase="ra-pieza--ancha"
      bajada={
        datos
          ? `Lo indicado en el plan vigente y lo registrado, media por semana del ${diaYMesCivil(datos.tramo.desde)} al ${diaYMesCivil(datos.tramo.hasta)} (${numero(datos.r.setsByZone.recorded.sessions)} ${datos.r.setsByZone.recorded.sessions === 1 ? 'sesión' : 'sesiones'} con series). Una serie cuenta 1 si el músculo es principal en el ejercicio y ½ si es secundario.`
          : 'Lo indicado en el plan vigente y lo registrado, media por semana. Una serie cuenta 1 si el músculo es principal y ½ si es secundario.'
      }
      cuerpo={cuerpo}
      numeros={
        datos
          ? {
              titulo: 'Series por semana, por músculo',
              cabecera: ['Músculo', 'Indicado por semana', 'Registrado por semana'],
              filas: datos.d.grupos.flatMap((g) => g.musculos.map((m) => [m.nombre, m.plan === null ? '—' : numero(m.plan, 1), numero(seriesPorSemana(m.registradas, datos.tramo.semanas) ?? 0, 1)])),
            }
          : null
      }
      pie={
        datos ? (
          <LeyendaDeLaPieza
            items={[
              [<svg key="a" viewBox="0 0 14 10" aria-hidden="true"><rect x={1} y={2} width={12} height={6} rx={1.5} className="ra-hueca" /></svg>, 'indicado en el plan'],
              [<svg key="b" viewBox="0 0 14 10" aria-hidden="true"><rect x={1} y={2} width={12} height={6} rx={1.5} className="ra-dato" /></svg>, `registrado, media por semana de ${numero(datos.tramo.semanas)} ${datos.tramo.semanas === 1 ? 'semana' : 'semanas'}`],
            ]}
          />
        ) : null
      }
    >
      {contenido}
    </Pieza>
  );
}

// ─── 1RM estimado ───────────────────────────────────────────────────────────────────────────────

export function UnoRMEstimado() {
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['fuerza'], cuerpo);
  const { fuerza, contexto } = useLecturasDeEntrenamiento();
  const { eje, hoy, destino } = useResumenDelArea();
  const filas = useMemo(() => {
    if (!fuerza.leido || !contexto) return null;
    return fuerza.leido.map((f) => {
      const mejores = mejorSerieDeCadaSemana(eje, contexto.registeredExecutions, f.exerciseId);
      const mejor = mejores.filter((m): m is NonNullable<typeof m> => m !== null).reduce<(typeof mejores)[number]>((a, b) => (!a || b.carga > a.carga ? b : a), null);
      const unoRM = f.puntos.tipo === 'lista' && f.puntos.datos.length > 0 ? ultimaDeCadaSemana(eje, f.puntos.datos) : null;
      const porSemana = unoRM ?? mejores.map((m) => (m ? m.carga : null));
      const valores = porSemana.filter((v): v is number => v !== null);
      return { f, mejor, porSemana, tipo: unoRM ? ('1RM' as const) : ('MEJOR_SERIE' as const), primera: valores[0] ?? null, ultima: valores.at(-1) ?? null };
    })
      // Los cuatro con algo que dibujar: uno sin estimación ni series con carga (una caminata) deja su lugar al siguiente.
      .filter((x) => x.porSemana.some((v) => v !== null) || x.f.puntos.tipo === 'error')
      .slice(0, 4);
  }, [fuerza.leido, contexto, eje]);
  let contenido: ReactNode;
  if (!contexto || fuerza.leido === null) contenido = <PiezaCargando que="el 1RM estimado" />;
  else if (!filas || filas.length === 0) contenido = <PiezaVacia>Sin ejercicios registrados en el período.</PiezaVacia>;
  else
    contenido = (
      <ul className="ra-fuerza">
        <li className="ra-fuerza__cabecera" aria-hidden="true">
          <span />
          <span />
          <span>primera</span>
          <span>última</span>
        </li>
        {filas.map(({ f, mejor, porSemana, tipo, primera, ultima }) => {
          const vals = porSemana.filter((v): v is number => v !== null);
          const lo = Math.min(...vals);
          const hi = Math.max(...vals);
          const n = porSemana.length;
          const px = (i: number) => 4 + (112 * (i + 0.5)) / Math.max(1, n);
          const py = (v: number) => 26 - ((v - lo) / (hi - lo || 1)) * 20;
          const tramos: string[] = [];
          let actual: string[] = [];
          porSemana.forEach((v, i) => {
            if (v === null) {
              if (actual.length > 1) tramos.push(actual.join(' '));
              actual = [];
            } else actual.push(`${px(i).toFixed(1)},${py(v).toFixed(1)}`);
          });
          if (actual.length > 1) tramos.push(actual.join(' '));
          return (
            <li key={f.exerciseId}>
              <span className="ra-fuerza__nombre">
                <b>{f.nombre}</b>
                <small>{mejor ? `mejor serie: ${textoDeLaMejorSerie(mejor)} · ${diaYMesCivil(mejor.fecha)}` : f.puntos.tipo === 'error' ? 'no se pudo leer la estimación' : 'sin series con carga'}</small>
              </span>
              <svg className="ra-fuerza__linea" viewBox="0 0 120 30" aria-hidden="true">
                {tramos.map((t, i) => (
                  <polyline key={i} points={t} className="ra-linea ra-linea--fina" />
                ))}
                {porSemana.map((v, i) => (v === null ? null : <circle key={i} cx={px(i)} cy={py(v)} r={2.2} className="ra-dato" />))}
              </svg>
              <span className="ra-fuerza__valor ra-tenue">{primera !== null ? `${numero(primera, primera % 1 ? 1 : 0)} kg` : '—'}</span>
              <b className="ra-fuerza__valor">{ultima !== null ? `${numero(ultima, ultima % 1 ? 1 : 0)} kg` : '—'}</b>
              <span className="visualmente-oculto">
                {f.nombre}: {tipo === '1RM' ? '1RM estimado' : 'mejor serie de cada semana'}, la primera semana {primera ?? 'sin dato'} kg y la última {ultima ?? 'sin dato'} kg.
              </span>
            </li>
          );
        })}
      </ul>
    );
  return (
    <Pieza
      titulo="1RM estimado"
      ancla="uno-rm-estimado"
      destino={{ href: destino('ejecuciones'), texto: 'Registros' }}
      clip="TRAINING_STRENGTH_BY_EXERCISE"
      bajada="Los cuatro ejercicios con más sesiones. Sin estimación, la mejor serie de cada semana. Una semana sin ese ejercicio corta la línea."
      cuerpo={cuerpo}
      numeros={
        filas
          ? {
              titulo: '1RM estimado o mejor serie, por semana',
              cabecera: ['Ejercicio', 'Qué se mide', 'Primera', 'Última', 'Mejor serie del período'],
              filas: filas.map((x) => [x.f.nombre, x.tipo === '1RM' ? '1RM estimado' : 'mejor serie de cada semana', x.primera !== null ? `${numero(x.primera, 1)} kg` : '—', x.ultima !== null ? `${numero(x.ultima, 1)} kg` : '—', x.mejor ? `${textoDeLaMejorSerie(x.mejor)} (${diaConSemana(x.mejor.fecha, hoy)})` : '—']),
            }
          : null
      }
    >
      {contenido}
    </Pieza>
  );
}

// ─── Duración y esfuerzo de cada sesión ─────────────────────────────────────────────────────────

export function DuracionYEsfuerzo() {
  const cuerpo = useRef<HTMLDivElement>(null);
  usePedido(['esfuerzo', 'plan'], cuerpo);
  const { esfuerzo, plan } = useLecturasDeEntrenamiento();
  const { eje, hoy, destino } = useResumenDelArea();
  const W = useAncho(cuerpo, 640);
  const { nodo, props } = useGloboDelGrafico();
  const p = plan.leido?.tipo === 'lista' ? plan.leido.datos : null;
  const estimadaDe = useMemo(() => new Map(p ? sesionesDelPlan(p).map((s) => [s.label, duracionEstimadaDeLaSesion(s as never)?.totalMinutos ?? null]) : []), [p]);
  let contenido: ReactNode;
  const leido = esfuerzo.leido;
  if (leido === null) contenido = <PiezaCargando que="la duración y el esfuerzo" />;
  else if (leido.tipo === 'error') contenido = <PiezaConFalla que="el esfuerzo de las sesiones" motivo={leido.motivo} onReintentar={esfuerzo.recargar} />;
  else if (leido.tipo !== 'lista') contenido = <PiezaSinAcceso que="El esfuerzo de las sesiones" />;
  else if (leido.datos.efforts.length === 0) contenido = <PiezaVacia>Sin esfuerzo ni minutos registrados en el período: aparecen cuando el plan pide el esfuerzo de la sesión.</PiezaVacia>;
  else {
    const efforts = leido.datos.efforts;
    const inicio = eje.semanas[0]!.lunes;
    const total = eje.semanas.length * 7;
    const x0 = 64;
    const x1 = W - 6;
    const xd = (f: string) => x0 + ((x1 - x0) * (diasEntreFechasCiviles(inicio, f) + 0.5)) / total;
    const maxMin = Math.max(60, ...efforts.map((e) => e.durationMinutes ?? 0), ...[...estimadaDe.values()].map((v) => v ?? 0));
    const yMin = (v: number) => 74 - (v / maxMin) * 60;
    const yEsf = (v: number) => 150 - (v / 10) * 40;
    const primero = efforts[0]!.date;
    const carga = cargaPorSemana(eje, efforts);
    const alto = 210;
    contenido = (
      <>
        <svg className="ra-grafico" width={W} height={alto} viewBox={`0 0 ${W} ${alto}`} role="img" aria-label={`Duración y esfuerzo de ${efforts.length} ${efforts.length === 1 ? 'sesión' : 'sesiones'} del período. La tabla de los números está debajo.`} {...props}>
          <text x={0} y={22} className="ra-fila">
            Duración
          </text>
          <text x={0} y={36} className="ra-tenue">
            minutos
          </text>
          {[0, Math.round(maxMin / 2), maxMin].map((v) => (
            <g key={v}>
              <line x1={x0} x2={x1} y1={yMin(v)} y2={yMin(v)} className="ra-grilla" />
              <text x={x0 - 6} y={yMin(v) + 4} textAnchor="end" className="ra-tenue">
                {numero(v)}
              </text>
            </g>
          ))}
          {efforts.map((e) => {
            const est = estimadaDe.get(e.sessionLabel) ?? null;
            return (
              <g key={e.executionId} data-globo={`${diaConSemana(e.date, hoy)} · ${e.sessionLabel}: ${e.durationMinutes !== null ? `${e.durationMinutes} min` : 'sin minutos'}${est !== null ? ` · el plan estima ${est}` : ''} · esfuerzo ${e.rating}`}>
                {e.durationMinutes !== null ? <rect x={xd(e.date) - 2} y={yMin(e.durationMinutes)} width={4} height={74 - yMin(e.durationMinutes)} rx={1.5} className="ra-dato" /> : null}
                {est !== null ? <line x1={xd(e.date) - 5} x2={xd(e.date) + 5} y1={yMin(est)} y2={yMin(est)} className="ra-estimada" /> : null}
              </g>
            );
          })}
          <text x={0} y={118} className="ra-fila">
            Esfuerzo
          </text>
          <text x={0} y={132} className="ra-tenue">
            de 0 a 10
          </text>
          {[5, 10].map((v) => (
            <text key={v} x={x0 - 6} y={yEsf(v) + 4} textAnchor="end" className="ra-tenue">
              {v}
            </text>
          ))}
          {primero > inicio ? (
            <g>
              <rect x={x0} y={yEsf(10) - 4} width={Math.max(0, xd(primero) - x0 - 8)} height={48} rx={3} className="ra-sin-dato" />
              {xd(primero) - x0 > 220 ? (
                <text x={(x0 + xd(primero)) / 2} y={yEsf(5) + 4} textAnchor="middle" className="ra-tenue">
                  sin dato: antes no se registraba el esfuerzo
                </text>
              ) : null}
            </g>
          ) : null}
          {efforts.map((e) => (
            <circle key={`e${e.executionId}`} cx={xd(e.date)} cy={yEsf(e.rating)} r={3} className="ra-dato" data-globo={`${diaConSemana(e.date, hoy)}: esfuerzo ${e.rating} de 10`} />
          ))}
          <text x={0} y={180} className="ra-fila">
            Carga de la semana
          </text>
          <text x={0} y={194} className="ra-tenue ra-chico">
            esfuerzo × minutos
          </text>
          {carga.map((c, i) =>
            c.carga === null ? null : (
              <text key={i} x={x0 + ((x1 - x0) * (i * 7 + 3.5)) / total} y={186} textAnchor="middle" className="ra-fuerte" data-globo={`Semana del ${diaYMesCivil(eje.semanas[i]!.lunes)}: carga ${c.carga} con ${c.sesiones} ${c.sesiones === 1 ? 'sesión' : 'sesiones'} con minutos`}>
                {numero(c.carga)}
              </text>
            ),
          )}
          {eje.semanas
            .filter((s) => s.indice % 4 === 0)
            .map((s) => (
              <text key={s.lunes} x={xd(s.lunes)} y={alto - 2} className="ra-tenue">
                {diaYMesCivil(s.lunes)}
              </text>
            ))}
        </svg>
        {nodo}
      </>
    );
  }
  return (
    <Pieza
      titulo="Duración y esfuerzo de cada sesión"
      ancla="duracion-y-esfuerzo"
      destino={{ href: destino('ejecuciones'), texto: 'Registros' }}
      clip="TRAINING_DURATION_AND_EFFORT"
      bajada="La carga de la semana es la de Foster: un número para comparar a la misma persona en el tiempo."
      cuerpo={cuerpo}
      numeros={
        leido?.tipo === 'lista' && leido.datos.efforts.length > 0
          ? {
              titulo: 'Duración y esfuerzo de cada sesión',
              cabecera: ['Día', 'Sesión', 'Minutos', 'Estimada por el plan', 'Esfuerzo', 'Carga de la sesión'],
              filas: leido.datos.efforts.map((e) => [diaConSemana(e.date, hoy), e.sessionLabel, e.durationMinutes !== null ? numero(e.durationMinutes) : 'sin minutos', (estimadaDe.get(e.sessionLabel) ?? null) !== null ? numero(estimadaDe.get(e.sessionLabel)!) : '—', numero(e.rating), e.sessionLoad !== null ? numero(e.sessionLoad) : '—']),
            }
          : null
      }
      pie={
        leido?.tipo === 'lista' && leido.datos.efforts.length > 0 ? (
          <LeyendaDeLaPieza
            items={[
              [<svg key="a" viewBox="0 0 14 10" aria-hidden="true"><rect x={5} y={0} width={4} height={10} rx={1.5} className="ra-dato" /></svg>, 'duración registrada'],
              [<svg key="b" viewBox="0 0 14 10" aria-hidden="true"><line x1={2} x2={12} y1={5} y2={5} className="ra-estimada" /></svg>, 'estimada por el plan'],
              [<svg key="c" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={3} className="ra-dato" /></svg>, 'esfuerzo de la sesión'],
            ]}
          />
        ) : null
      }
    >
      {contenido}
    </Pieza>
  );
}

// ─── Lo que cambió en la sesión ─────────────────────────────────────────────────────────────────

export function LoQueCambio() {
  const { contexto } = useLecturasDeEntrenamiento();
  const { eje, hoy, destino } = useResumenDelArea();
  const c = useMemo(() => (contexto ? cambiosEnLasSesiones(contexto.registeredExecutions, eje.desde, hoy) : null), [contexto, eje.desde, hoy]);
  let contenido: ReactNode;
  if (!c) contenido = <PiezaCargando que="lo que cambió en las sesiones" forma="tarjeta" />;
  else if (c.sustituciones.length === 0 && c.resumidas === 0) contenido = <PiezaVacia>Sin sustituciones ni sesiones resumidas en el período.</PiezaVacia>;
  else
    contenido = (
      <>
        <ul className="ra-lista-con-fecha">
          {c.sustituciones.slice(0, 4).map((s) => (
            <li key={`${s.prescripto}→${s.realizado}`}>
              <span className="ra-tenue">{s.veces === 1 ? '1 vez' : `${numero(s.veces)} veces`}</span>
              <span>
                <b>
                  {s.prescripto} → {s.realizado}
                </b>
                <small>{s.veces === 1 ? diaConSemana(s.ultima, hoy) : `la última, el ${diaConSemana(s.ultima, hoy)}`}</small>
              </span>
              <span />
            </li>
          ))}
          {c.resumidas > 0 ? (
            <li>
              <span className="ra-tenue">{c.resumidas === 1 ? '1 sesión' : `${numero(c.resumidas)} sesiones`}</span>
              <span>
                <b>Registradas resumidas, sin series</b>
                <small>no suman a las series por músculo</small>
              </span>
              <span />
            </li>
          ) : null}
        </ul>
        <p className="ra-nota">Una sustitución es legítima: el registro guarda lo prescripto y lo realizado.</p>
      </>
    );
  return (
    <Pieza titulo="Lo que cambió en la sesión" ancla="lo-que-cambio" destino={{ href: destino('ejecuciones'), texto: 'Registros' }}>
      {contenido}
    </Pieza>
  );
}

/** La última revisión del contexto de Entrenamiento. */
export function ultimaRevisionDeEntrenamiento(c: Contexto | null): Contexto['previousReviews'][number] | null {
  return [...(c?.previousReviews ?? [])].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0] ?? null;
}
