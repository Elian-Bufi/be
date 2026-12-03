'use client';

/**
 * DL-221: un gráfico del Resumen de un área adjunto a una revisión (DL-220), dibujado otra vez con el período con que se
 * adjuntó y el acceso de hoy (el PDP decide en cada lectura). Es la misma pieza del Resumen, sin enlace, sin clip y sin
 * bandeja. Lee solo lo que esa pieza necesita, y el contexto de revisión del período (hasta 92 días, lo que admite la API).
 */
import { ejeDeLasSemanas, sumarDiasCiviles, diasEntreFechasCiviles, type ContextoDeRevisionDeEntrenamientoResponse, type ContextoDeRevisionResponse, type GraficoDeLaRevision } from '@be/domain';
import { useMemo, type ReactNode } from 'react';
import { api } from '../../../../lib/api';
import { useLeido } from '../graficos/entrenamiento/lecturas-del-ejercicio';
import { useResumenDelMarco } from '../marco-del-area';
import { limitarLectura, useSeguimiento } from '../seguimiento/contexto';
import { hoyEn } from '../seguimiento/estado';
import { ProveedorDelResumenDelArea, PiezaCargando } from './base';
import { AQueHoraCome, CaloriasYMacrosPorDia, ComidasDelPlanDiaPorDia, ElPeso, ProteinasPorComida, ProveedorDeLecturasDeNutricion } from './nutricion';
import { DuracionYEsfuerzo, LaAgenda, ProveedorDeLecturasDeEntrenamiento, SeriesPorMusculo, UnoRMEstimado } from './entrenamiento';

/** Lo que lee cada gráfico del Resumen, además del contexto de revisión. */
const LECTURAS: Readonly<Partial<Record<GraficoDeLaRevision, readonly string[]>>> = {
  NUTRITION_DAY_BY_DAY: ['nut'],
  NUTRITION_MEALS_BY_DAY: [],
  NUTRITION_MEAL_TIMES: ['sesiones'],
  NUTRITION_PROTEIN_BY_MEAL: ['por-comida', 'nut'],
  NUTRITION_WEIGHT: ['tomas', 'balanza'],
  TRAINING_AGENDA: ['trn', 'plan'],
  TRAINING_SETS_BY_MUSCLE: ['series'],
  TRAINING_STRENGTH_BY_EXERCISE: ['fuerza'],
  TRAINING_DURATION_AND_EFFORT: ['esfuerzo', 'plan'],
};

const DIAS_DEL_CONTEXTO = 92;

export function GraficoDelResumenDelArea({ chart }: { chart: GraficoDeLaRevision }) {
  const { token, asesoradoId, sesionPerdida, periodo } = useSeguimiento();
  const hoy = hoyEn();
  const eje = useMemo(() => ejeDeLasSemanas(periodo.desde, periodo.hasta, hoy), [periodo.desde, periodo.hasta, hoy]);
  const nutricion = chart.startsWith('NUTRITION');
  const pedidas = useMemo(() => new Set(LECTURAS[chart] ?? []), [chart]);
  // API-NUT-17 y API-TRN-21 admiten hasta 92 días: de un período más largo, los últimos 92.
  const desde = diasEntreFechasCiviles(periodo.desde, periodo.hasta) + 1 > DIAS_DEL_CONTEXTO ? sumarDiasCiviles(periodo.hasta, -(DIAS_DEL_CONTEXTO - 1)) : periodo.desde;
  const contexto = useLeido(`ra-adjunto|${chart}|${asesoradoId}|${desde}|${periodo.hasta}`, async () => {
    const r = nutricion
      ? await limitarLectura(() => api.contextoDeRevision(token, asesoradoId, { periodStart: desde, periodEnd: periodo.hasta }))
      : await limitarLectura(() => api.contextoDeRevisionDeEntrenamiento(token, asesoradoId, { periodStart: desde, periodEnd: periodo.hasta }));
    if (sesionPerdida(r)) return null;
    return r.ok ? r.datos.data : 'falla';
  });
  const marco = useResumenDelMarco();
  const dominios = marco === null || marco === 'nada' ? null : marco;
  const valor = useMemo(() => ({ area: nutricion ? ('NUTRICION' as const) : ('ENTRENAMIENTO' as const), asesoradoId, eje, hoy, destino: () => '#', pedir: () => undefined, adjunto: true }), [nutricion, asesoradoId, eje, hoy]);
  const datos = contexto.leido === null || contexto.leido === 'falla' ? null : contexto.leido;
  let pieza: ReactNode = null;
  if (contexto.leido === null) return <PiezaCargando que="el gráfico adjunto" />;
  if (contexto.leido === 'falla') return <p className="tenue">No pudimos leer el período de este gráfico. Volvé a abrir la revisión para intentar otra vez.</p>;
  if (nutricion) {
    pieza =
      chart === 'NUTRITION_DAY_BY_DAY' ? (
        <CaloriasYMacrosPorDia corte={null} />
      ) : chart === 'NUTRITION_MEALS_BY_DAY' ? (
        <ComidasDelPlanDiaPorDia />
      ) : chart === 'NUTRITION_MEAL_TIMES' ? (
        <AQueHoraCome />
      ) : chart === 'NUTRITION_PROTEIN_BY_MEAL' ? (
        <ProteinasPorComida objetivoGramos={null} />
      ) : (
        <ElPeso />
      );
    return (
      <ProveedorDelResumenDelArea value={valor}>
        <ProveedorDeLecturasDeNutricion pedidas={pedidas} contexto={datos as ContextoDeRevisionResponse['data']} conEntrenamiento={dominios?.training.available ?? false} conAntropometria={dominios?.anthropometry.available ?? false}>
          <div className="ra-adjunto">{pieza}</div>
        </ProveedorDeLecturasDeNutricion>
      </ProveedorDelResumenDelArea>
    );
  }
  const trn = datos as ContextoDeRevisionDeEntrenamientoResponse['data'];
  const efectiva = trn.activePlanVersions.find((p) => p.isEffective) ?? null;
  const vigente = efectiva?.activatedAt ? { planId: efectiva.planId, numero: 0, desde: efectiva.activatedAt.slice(0, 10) } : null;
  pieza = chart === 'TRAINING_AGENDA' ? <LaAgenda corte={null} /> : chart === 'TRAINING_SETS_BY_MUSCLE' ? <SeriesPorMusculo /> : chart === 'TRAINING_STRENGTH_BY_EXERCISE' ? <UnoRMEstimado /> : <DuracionYEsfuerzo />;
  return (
    <ProveedorDelResumenDelArea value={valor}>
      <ProveedorDeLecturasDeEntrenamiento pedidas={pedidas} contexto={trn} vigente={vigente} conAntropometria={dominios?.anthropometry.available ?? false}>
        <div className="ra-adjunto">{pieza}</div>
      </ProveedorDeLecturasDeEntrenamiento>
    </ProveedorDelResumenDelArea>
  );
}
