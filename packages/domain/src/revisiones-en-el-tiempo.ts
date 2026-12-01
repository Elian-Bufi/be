/**
 * WP-RESUMEN-Y-REVISIONES · las Revisiones de cada área contadas en el tiempo («¿cómo llegamos hasta acá?»), como lógica
 * pura: sin React ni red, la misma en Nutrición y en Entrenamiento.
 * - **RR-10 · Lo que dejó una revisión aplicada** y adónde lleva, sin adivinar: la versión del plan que preparó se busca
 *   entre las versiones del plan (API-NUT-08 o API-TRN-08); si sigue en borrador, su lugar es la pestaña Plan (hay un
 *   solo borrador por plan, REG-06-12); si se activó, se abre esa versión por su id; si ya no figura, se dice y no se
 *   ofrece un enlace.
 * - **RR-12 · Los hitos del período**, desde la Línea de tiempo del servidor (API-DSH-04), no desde una unión nueva en
 *   el navegador: las activaciones del plan, las versiones del objetivo y las revisiones. Las revisiones «Mantener»
 *   seguidas (sin otro hito entre ellas) se juntan en un renglón que se abre (RR-D4): el grupo dice qué son, no las
 *   califica. Si alguna está sin aplicar, el grupo lo dice.
 * - **RR-14 · Antes y después:** dos etapas solo si las dos son versiones activadas e identificables: la que preparó la
 *   revisión y la que la precedía. Nada se resta acá: la comparación es de Analizar, con su criterio (DL-153).
 * - **RR-41 · Las sesiones del período**, con las palabras de Entrenamiento: sesiones y series, nunca «volumen» ni un
 *   porcentaje. Las resumidas y las no realizadas no se comparan serie por serie, y se dicen aparte.
 */
import { ETIQUETA_DE_RESULTADO } from './copy-nutricion';
import type { EntradaDeLineaDeTiempo, TipoDeEvento } from './contratos-analisis';
import { numero } from './formato-numeros';
import { ordenarEntradas } from './linea-de-tiempo';
import type { FilaDeSesion } from './registros-de-entrenamiento';
import { numerosDeVersionDePlan } from './versiones-de-plan';

export type AreaDeLasRevisiones = 'NUTRICION' | 'ENTRENAMIENTO';

// ─── RR-10 · Lo que dejó una revisión aplicada ──────────────────────────────────────────────────

/** Una versión del plan, como la devuelve la lista de versiones de cada área (sin su estructura). */
export interface VersionDelPlanLeida {
  readonly planId: string;
  readonly state: 'DRAFT' | 'ACTIVATED';
  readonly activatedAt: string | null;
  readonly isEffective: boolean;
  readonly predecessorPlanId: string | null;
}

/** Adónde lleva la versión del plan que preparó una revisión al aplicarse. */
export type DestinoDelPlanCreado =
  | { readonly tipo: 'BORRADOR' }
  | { readonly tipo: 'VIGENTE'; readonly numero: number; readonly activadaEl: string }
  | { readonly tipo: 'REEMPLAZADA'; readonly numero: number; readonly activadaEl: string }
  | { readonly tipo: 'NO_FIGURA' };

export function destinoDelPlanCreado(planId: string, versiones: readonly VersionDelPlanLeida[]): DestinoDelPlanCreado {
  const v = versiones.find((x) => x.planId === planId);
  if (!v) return { tipo: 'NO_FIGURA' };
  if (v.state === 'DRAFT' || v.activatedAt === null) return { tipo: 'BORRADOR' };
  const n = numerosDeVersionDePlan(versiones).get(planId) as number;
  return v.isEffective ? { tipo: 'VIGENTE', numero: n, activadaEl: v.activatedAt } : { tipo: 'REEMPLAZADA', numero: n, activadaEl: v.activatedAt };
}

/** Lo que dice cada caso, en pasado: lo que pasó al aplicarla. `cuando`, el día ya escrito («12 nov»). */
export const COPY_LO_QUE_DEJO = {
  titulo: 'Lo que dejó',
  planEnBorrador: 'Al aplicarla se preparó una versión nueva del plan, que sigue en borrador.',
  abrirElBorrador: 'Abrir el borrador',
  planVigente: (n: number, cuando: string): string => `Al aplicarla se preparó la versión ${n} del plan: se activó el ${cuando} y es la que rige.`,
  planReemplazado: (n: number, cuando: string): string => `Al aplicarla se preparó la versión ${n} del plan: se activó el ${cuando} y después la reemplazó otra.`,
  verLaVersion: (n: number): string => `Ver la versión ${n}`,
  planQueNoFigura: 'Al aplicarla se preparó una versión nueva del plan, que ya no figura entre las versiones del plan.',
  planSinLeer: 'Al aplicarla se preparó una versión nueva del plan.',
  noSeLeyoElPlan: 'No se pudo leer en qué quedó esa versión del plan.',
  objetivo: 'Al aplicarla se emitió una versión nueva del objetivo.',
  verElObjetivo: 'Ver esa versión del objetivo',
  cierre: 'Al aplicarla se cerró el seguimiento. La historia se conserva.',
  queCambio: '¿Qué cambió entre dos etapas?',
  lasDosEtapas: (antes: number, despues: number): string => `versiones ${antes} y ${despues} del plan`,
} as const;

// ─── RR-14 · Las dos etapas de una revisión ─────────────────────────────────────────────────────

/** Las dos etapas de una revisión que preparó una versión del plan: la que la precedía y esa, las dos activadas. */
export interface EtapasDeLaRevision {
  readonly antes: { readonly planId: string; readonly numero: number };
  readonly despues: { readonly planId: string; readonly numero: number };
}

/** `null` si no hay dos etapas identificables: un borrador, una primera versión o una predecesora que no figura. */
export function etapasDeLaRevision(planId: string, versiones: readonly VersionDelPlanLeida[]): EtapasDeLaRevision | null {
  const despues = versiones.find((v) => v.planId === planId);
  if (!despues || despues.activatedAt === null || despues.predecessorPlanId === null) return null;
  const antes = versiones.find((v) => v.planId === despues.predecessorPlanId);
  if (!antes || antes.activatedAt === null) return null;
  const numeros = numerosDeVersionDePlan(versiones);
  return { antes: { planId: antes.planId, numero: numeros.get(antes.planId) as number }, despues: { planId: despues.planId, numero: numeros.get(despues.planId) as number } };
}

// ─── RR-12 · Los hitos del período ──────────────────────────────────────────────────────────────

/** Los tipos de la Línea de tiempo que son hitos de las Revisiones de cada área. */
export const TIPOS_DE_HITO_DE_LAS_REVISIONES: Readonly<Record<AreaDeLasRevisiones, readonly TipoDeEvento[]>> = {
  NUTRICION: ['NUTRITION_PLAN_ACTIVATED', 'NUTRITION_OBJECTIVE_SET', 'NUTRITION_REVIEW_RECORDED'],
  ENTRENAMIENTO: ['TRAINING_PLAN_ACTIVATED', 'TRAINING_OBJECTIVE_SET', 'TRAINING_REVIEW_RECORDED'],
};

/** Lo que la lista de Revisiones sabe de cada revisión: su resultado y si se aplicó. */
export interface RevisionDeLaLista {
  readonly reviewId: string;
  readonly result: keyof typeof ETIQUETA_DE_RESULTADO;
  readonly aplicada: boolean;
}

export interface HitoDeRevision {
  readonly entrada: EntradaDeLineaDeTiempo;
  /** `null` si la revisión no está en la lista leída (no se sabe si se aplicó). */
  readonly revision: RevisionDeLaLista | null;
}

export type RenglonDeHito =
  | { readonly tipo: 'HECHO'; readonly clave: string; readonly entrada: EntradaDeLineaDeTiempo; readonly revision: RevisionDeLaLista | null }
  | {
      readonly tipo: 'GRUPO';
      readonly clave: string;
      /** De la más nueva a la más vieja, como la línea de tiempo. */
      readonly revisiones: readonly HitoDeRevision[];
      readonly desde: string;
      readonly hasta: string;
      readonly sinAplicar: number;
    };

const esRevision = (e: EntradaDeLineaDeTiempo): boolean => e.eventType === 'NUTRITION_REVIEW_RECORDED' || e.eventType === 'TRAINING_REVIEW_RECORDED';

/**
 * Los hitos, de lo más nuevo a lo más viejo, con las revisiones «Mantener» seguidas en un grupo (dos o más, sin otro
 * hito entre ellas). Una revisión que la lista no conoce queda sola: sin su resultado no se agrupa.
 */
export function hitosDelPeriodo(entradas: readonly EntradaDeLineaDeTiempo[], revisiones: readonly RevisionDeLaLista[]): RenglonDeHito[] {
  const porId = new Map(revisiones.map((r) => [r.reviewId, r]));
  const salida: RenglonDeHito[] = [];
  let tanda: HitoDeRevision[] = [];
  const cerrar = () => {
    if (tanda.length >= 2) {
      const fechas = tanda.map((h) => h.entrada.occurredDate);
      salida.push({
        tipo: 'GRUPO',
        clave: `grupo:${tanda[0]!.entrada.source.id}`,
        revisiones: tanda,
        desde: fechas.reduce((a, b) => (b < a ? b : a)),
        hasta: fechas.reduce((a, b) => (b > a ? b : a)),
        sinAplicar: tanda.filter((h) => h.revision?.aplicada === false).length,
      });
    } else {
      for (const h of tanda) salida.push({ tipo: 'HECHO', clave: h.entrada.timelineEntryId, entrada: h.entrada, revision: h.revision });
    }
    tanda = [];
  };
  for (const e of ordenarEntradas(entradas)) {
    const revision = esRevision(e) ? (porId.get(e.source.id) ?? null) : null;
    if (revision?.result === 'MAINTAIN') {
      tanda.push({ entrada: e, revision });
      continue;
    }
    cerrar();
    salida.push({ tipo: 'HECHO', clave: e.timelineEntryId, entrada: e, revision });
  }
  cerrar();
  return salida;
}

/** La clave del renglón que lleva una revisión (el grupo, si está en uno), o `null` si no está entre los hitos. */
export function renglonDeLaRevision(renglones: readonly RenglonDeHito[], reviewId: string): string | null {
  for (const r of renglones) {
    if (r.tipo === 'HECHO' && esRevision(r.entrada) && r.entrada.source.id === reviewId) return r.clave;
    if (r.tipo === 'GRUPO' && r.revisiones.some((h) => h.entrada.source.id === reviewId)) return r.clave;
  }
  return null;
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'] as const;
const mes = (f: string): string => MESES[Number(f.slice(5, 7)) - 1] ?? '';

/** «may–nov»; «nov» si es un solo mes; con años distintos, cada mes con el suyo («dic 2025–mar 2026»). */
export function mesesDelGrupo(desde: string, hasta: string): string {
  if (desde.slice(0, 4) !== hasta.slice(0, 4)) return `${mes(desde)} ${desde.slice(0, 4)}–${mes(hasta)} ${hasta.slice(0, 4)}`;
  return desde.slice(0, 7) === hasta.slice(0, 7) ? mes(desde) : `${mes(desde)}–${mes(hasta)}`;
}

/** «7 revisiones · Mantener · may–nov · todas aplicadas», o cuántas están sin aplicar. */
export function textoDelGrupo(g: Extract<RenglonDeHito, { tipo: 'GRUPO' }>): string {
  const aplicacion = g.sinAplicar === 0 ? 'todas aplicadas' : `${numero(g.sinAplicar)} sin aplicar`;
  return `${numero(g.revisiones.length)} revisiones · ${ETIQUETA_DE_RESULTADO.MAINTAIN} · ${mesesDelGrupo(g.desde, g.hasta)} · ${aplicacion}`;
}

export const COPY_HITOS = {
  titulo: 'Hitos del período',
  rango: (rango: string): string => `Último año: ${rango}. Las activaciones del plan, las versiones del objetivo y las revisiones.`,
  sinHitos: 'En este período no hay activaciones del plan, versiones del objetivo ni revisiones.',
  noSeLeyo: 'No se pudo leer la historia del seguimiento: no quiere decir que no haya.',
  sinAcceso: 'No disponible con tu acceso actual.',
  recortada: (n: number): string => `Se muestran los ${numero(n)} hitos más recientes del período.`,
  verTodos: (n: number): string => `Ver los ${numero(n)} renglones`,
  verMenos: 'Ver menos',
  verLaRevision: 'Ver la revisión',
  aplicada: 'aplicada',
  sinAplicar: 'sin aplicar',
} as const;

// ─── RR-41 · Las sesiones del período, con las palabras de Entrenamiento ─────────────────────────

const contar = (n: number, uno: string, varios: string): string => `${numero(n)} ${n === 1 ? uno : varios}`;

/**
 * Lo que hay registrado en el período, en renglones cortos: las sesiones, las series indicadas de las que se cargaron
 * serie por serie, las resumidas y las no realizadas aparte, y los días sin registro (que no son un cero: no hay dato).
 */
export function sesionesDelPeriodoEnPalabras(filas: readonly Pick<FilaDeSesion, 'clase' | 'registradas' | 'planificadas'>[], diasSinRegistro: number): string[] {
  if (filas.length === 0) return ['Sin sesiones registradas en el período.', ...(diasSinRegistro > 0 ? [`${contar(diasSinRegistro, 'día', 'días')} sin registro: no hay dato.`] : [])];
  const porSerie = filas.filter((f) => f.clase === 'POR_SERIE');
  const registradas = porSerie.reduce((n, f) => n + (f.registradas ?? 0), 0);
  const planificadas = porSerie.reduce((n, f) => n + (f.planificadas ?? 0), 0);
  const resumidas = filas.filter((f) => f.clase === 'RESUMIDA').length;
  const noRealizadas = filas.filter((f) => f.clase === 'NO_REALIZADA').length;
  const partes = [contar(filas.length, 'sesión registrada', 'sesiones registradas')];
  if (porSerie.length > 0) partes.push(`${numero(registradas)} de ${contar(planificadas, 'serie indicada', 'series indicadas')} registradas, en ${contar(porSerie.length, 'sesión cargada', 'sesiones cargadas')} serie por serie`);
  if (resumidas > 0) partes.push(`${contar(resumidas, 'resumida', 'resumidas')}, sin series`);
  if (noRealizadas > 0) partes.push(`${contar(noRealizadas, 'registrada', 'registradas')} como no realizada${noRealizadas === 1 ? '' : 's'}`);
  return [partes.join(' · '), ...(diasSinRegistro > 0 ? [`${contar(diasSinRegistro, 'día', 'días')} sin registro: no hay dato.`] : [])];
}
