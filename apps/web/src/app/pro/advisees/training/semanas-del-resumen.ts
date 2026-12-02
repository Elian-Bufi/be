/**
 * El Resumen de Entrenamiento, «Las últimas 4 semanas» (simulacro del 4/12; par de «Los últimos 7 días» de Nutrición):
 * las sesiones registradas en cada semana, contadas por su fecha civil. Es aritmética pura: lo dibuja
 * `las-ultimas-semanas.tsx`.
 *
 * - Las semanas son tramos de siete días que terminan hoy (la última, de hoy menos 6 a hoy), no semanas de calendario:
 *   así la última semana siempre está entera y se compara con las anteriores.
 * - Una semana sin sesiones registradas es `null`, no un cero: sin dato, nunca «no realizado» (09v10:1285-1295).
 * - Se cuentan ejecuciones, no correcciones: una sesión corregida es una sola.
 */
// Solo el dominio: la prueba (apps/web/test/graficos-del-simulacro.test.mjs) importa este archivo tal cual.
import { diasEntreFechas, sumarDias } from '@be/domain';

const restarDias = (fecha: string, dias: number): string => sumarDias(fecha, -dias);

/** Cuántas semanas muestra el Resumen. */
export const SEMANAS_DEL_RESUMEN = 4;
/** Los días que lee el Resumen para dibujarlas: de hoy menos 27 a hoy. */
export const DIAS_DEL_RESUMEN = SEMANAS_DEL_RESUMEN * 7;

export interface SemanaDelResumen {
  readonly desde: string;
  readonly hasta: string;
  /** Las sesiones registradas con fecha en la semana; `null` si no hay ninguna. */
  readonly sesiones: number | null;
  /**
   * Los días del tramo: 7, salvo la primera semana del período de una revisión, que empieza en el período y puede tener
   * menos. Una semana incompleta se dibuja y se dice como tal: con 1 día, 1 sesión no es «una semana floja».
   */
  readonly dias: number;
}

/**
 * Las semanas, de la más vieja a la que termina en `hoy`, con las sesiones de cada una. Con `inicio` (el período de una
 * revisión), las semanas que hagan falta para cubrirlo, y la primera empieza en `inicio` aunque tenga menos de 7 días:
 * las semanas se alinean con el final del período, así la incompleta es siempre la primera, y lo dice `dias`.
 */
export function sesionesPorSemana(ejecuciones: readonly { readonly date: string }[], hoy: string, semanas: number = SEMANAS_DEL_RESUMEN, inicio: string | null = null): SemanaDelResumen[] {
  const cuantas = inicio === null ? semanas : Math.max(1, Math.ceil((diasEntreFechas(inicio, hoy) + 1) / 7));
  return Array.from({ length: cuantas }, (_, k) => {
    const hasta = restarDias(hoy, (cuantas - 1 - k) * 7);
    const desde = inicio !== null && k === 0 && restarDias(hasta, 6) < inicio ? inicio : restarDias(hasta, 6);
    const n = ejecuciones.filter((e) => e.date >= desde && e.date <= hasta).length;
    return { desde, hasta, sesiones: n === 0 ? null : n, dias: diasEntreFechas(desde, hasta) + 1 };
  });
}

/** Si la semana tiene menos de 7 días (la primera del período de una revisión). */
export const esIncompleta = (s: Pick<SemanaDelResumen, 'dias'>): boolean => s.dias < 7;

/** «1 día», «3 días». */
export const textoDeDias = (n: number): string => (n === 1 ? '1 día' : `${n} días`);

/** «1 sesión», «3 sesiones» o «sin registros». */
export const textoDeSesiones = (n: number | null): string => (n === null ? 'sin registros' : n === 1 ? '1 sesión' : `${n} sesiones`);
