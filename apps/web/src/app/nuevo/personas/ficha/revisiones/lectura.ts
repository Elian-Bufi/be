/**
 * Las revisiones de alguien: qué se sabe de cada una, cómo está la próxima de cada área y qué dejó cada una al aplicarse. Sin React
 * ni red (`test/nuevo-revisiones.test.mjs`).
 * - **Una revisión hecha que falta aplicar no va como vencida:** lo que queda por hacer es aplicarla, y ahí se acuerda la próxima.
 * - **Lo que dejó sale de lo que quedó guardado al aplicarla** (`application`): la versión del plan y la del objetivo que creó, por su
 *   identificador. Nada se deduce por las fechas.
 * - **Se dice lo que se decidió, nunca si estuvo bien.**
 */
import {
  destinoDelPlanCreado,
  ETIQUETA_DE_RESULTADO,
  etapasDeLaRevision,
  fechaCivil,
  hallazgosDeLaInterpretacion,
  numero,
  numerosDeVersionDePlan,
  type ContextoDeRevisionDeEntrenamientoResponse,
  type ContextoDeRevisionResponse,
  type EtapasDeLaRevision,
  type HallazgoDeLaInterpretacion,
  type Revision,
  type RevisionDeEntrenamiento,
  type VersionDeObjetivo,
  type VersionDeObjetivoDeEntrenamiento,
  type VersionDelPlanLeida,
} from '@be/domain';
import { parteEnPalabras } from '../../../../pro/advisees/nutrition/calculador-del-objetivo';
import { hrefDeFicha, vistaDe, PESTANAS } from '../rutas';
import { AREA } from '../../lectura';
import { elDiaCorto, elDiaLargo, type Tramo } from './tiempo';

/** Las dos áreas que se revisan: Antropometría se mira adentro de ellas. */
export const AREAS_CON_REVISION = ['nutricion', 'entrenamiento'] as const;
export type AreaConRevision = (typeof AREAS_CON_REVISION)[number];
/** Cómo se llama cada área en los contratos de la revisión. */
export const DOMINIO: Readonly<Record<AreaConRevision, 'NUTRITION' | 'TRAINING'>> = { nutricion: 'NUTRITION', entrenamiento: 'TRAINING' };
const JUNTO = '\u00a0';

// ─── Una revisión ─────────────────────────────────────────────────────────────────────────────

export type Resultado = Revision['result'];
export interface RevisionHecha {
  readonly id: string;
  readonly area: AreaConRevision;
  /** Cuándo se registró: el instante y su día. */
  readonly instante: string;
  readonly dia: string;
  readonly periodo: Tramo;
  readonly resultado: Resultado;
  /** Lo que se vio, el por qué de lo que se decidió y lo que sigue, como se escribieron. */
  readonly vio: string;
  readonly porQue: string;
  readonly sigue: string;
  /** La próxima que se propuso ahí. Queda acordada recién al aplicarla. */
  readonly proxima: string | null;
  readonly quien: Revision['author'];
  readonly registros: Revision['evidenceReferences'];
  readonly aplicada: { readonly dia: string; readonly planId: string | null; readonly objetivoId: string | null; readonly cerro: boolean } | null;
  readonly informe: { readonly version: number; readonly hallazgos: number } | null;
  readonly graficos: NonNullable<Revision['attachedCharts']>;
}

export const deUnaRevision = (area: AreaConRevision, r: Revision | RevisionDeEntrenamiento, zona: string): RevisionHecha => ({
  id: r.reviewId,
  area,
  instante: r.recordedAt,
  dia: fechaCivil(r.recordedAt, zona),
  periodo: { desde: r.period.start, hasta: r.period.end },
  resultado: r.result,
  vio: r.interpretation.trim(),
  porQue: r.rationale.trim(),
  sigue: r.nextAction.description.trim(),
  proxima: r.nextAction.nextReviewAt ?? null,
  quien: r.author,
  registros: r.evidenceReferences,
  aplicada: r.application
    ? { dia: fechaCivil(r.application.appliedAt, zona), planId: r.application.createdPlanId, objetivoId: r.application.createdObjectiveVersionId, cerro: r.application.processStateAfter === 'CERRADO' }
    : null,
  informe: r.report ? { version: r.report.version, hallazgos: r.report.findings } : null,
  graficos: r.attachedCharts ?? [],
});

export interface Seguimiento {
  readonly area: AreaConRevision;
  /** De la más nueva a la más vieja, de todos los tiempos. */
  readonly revisiones: readonly RevisionHecha[];
  /** `null`: todavía no empezó. */
  readonly estado: 'abierto' | 'cerrado' | null;
  /** Para qué entrena, si es de Entrenamiento: los ejercicios que nombra van primero. */
  readonly objetivo: string | null;
}

export function elSeguimiento(area: AreaConRevision, d: ContextoDeRevisionResponse['data'] | ContextoDeRevisionDeEntrenamientoResponse['data'], zona: string): Seguimiento {
  const revisiones = d.previousReviews.map((r) => deUnaRevision(area, r, zona)).sort((a, b) => b.instante.localeCompare(a.instante) || b.id.localeCompare(a.id));
  return { area, revisiones, estado: d.process === null ? null : d.process.state === 'ABIERTO' ? 'abierto' : 'cerrado', objetivo: d.objective && 'objective' in d.objective ? d.objective.objective.statement : null };
}

/** Las de las dos áreas juntas, de la más nueva a la más vieja. */
export const juntas = (seguimientos: readonly Seguimiento[]): RevisionHecha[] => seguimientos.flatMap((s) => s.revisiones).sort((a, b) => b.instante.localeCompare(a.instante) || b.id.localeCompare(a.id));

/** Desde cuándo hay algo para revisar: desde que la acompañás o, si es de antes, desde su primera revisión. */
export const comienzoDe = (conVosDesde: string | null, zona: string, todas: readonly RevisionHecha[]): string | null => [conVosDesde ? fechaCivil(conVosDesde, zona) : null, todas.at(-1)?.dia ?? null].filter((d) => d !== null).sort()[0] ?? null;

/** Con informe, lo que se vio son hallazgos numerados; sin él, un texto, en sus párrafos. */
export function loQueVio(r: Pick<RevisionHecha, 'vio' | 'informe'>): { readonly hallazgos: readonly HallazgoDeLaInterpretacion[] } | { readonly parrafos: readonly string[] } {
  const hallazgos = r.informe ? hallazgosDeLaInterpretacion(r.vio, r.informe.hallazgos) : null;
  return hallazgos ? { hallazgos } : { parrafos: enParrafos(r.vio) };
}
export const enParrafos = (texto: string): string[] => texto.split(/\n+/).map((p) => p.trim()).filter(Boolean);
/** Lo que se vio, en una línea para la lista: con informe, los títulos de sus hallazgos. */
export function enCorto(r: Pick<RevisionHecha, 'vio' | 'informe'>): string {
  const que = loQueVio(r);
  return 'hallazgos' in que ? que.hallazgos.map((h) => (/[.!?…]$/.test(h.titulo) ? h.titulo : `${h.titulo}.`)).join(' ') : que.parrafos.join(' ');
}

// ─── Las versiones del plan y del objetivo ────────────────────────────────────────────────────

export interface VersionDelPlan extends VersionDelPlanLeida {
  /** Su orden de activación; `null` en un borrador. */
  readonly numero: number | null;
  /** El día en que se activó. */
  readonly dia: string | null;
  readonly objetivoId: string;
}
type VersionLeida = VersionDelPlanLeida & { readonly objectiveVersionId: string };
export function deLasVersiones(planes: readonly VersionLeida[], zona: string): VersionDelPlan[] {
  const numeros = numerosDeVersionDePlan(planes);
  return planes
    .map((p) => ({ planId: p.planId, state: p.state, activatedAt: p.activatedAt, isEffective: p.isEffective, predecessorPlanId: p.predecessorPlanId, numero: numeros.get(p.planId) ?? null, dia: p.activatedAt ? fechaCivil(p.activatedAt, zona) : null, objetivoId: p.objectiveVersionId }))
    .sort((a, b) => (b.numero ?? Infinity) - (a.numero ?? Infinity));
}

export interface VersionDelObjetivo {
  readonly id: string;
  readonly anteriorId: string | null;
  /** Desde qué día rige. */
  readonly dia: string;
  readonly instante: string;
  readonly vigente: boolean;
  /** «1.950 kcal por día» o, en Entrenamiento, lo que se busca. */
  readonly dice: string;
  /** Los tres macros, cada uno como se indicó; vacío en Entrenamiento. */
  readonly reparto: readonly { readonly nombre: string; readonly dice: string }[];
  readonly kcal: number | null;
  readonly porQue: string;
}
const porInstante = (a: VersionDelObjetivo, b: VersionDelObjetivo): number => b.instante.localeCompare(a.instante);
const enKcal = (kcal: number): string => `${numero(kcal)}${JUNTO}kcal por día`;
type Macro = VersionDeObjetivo['macronutrientDistribution']['protein'];
/** Un porcentaje va siempre con su base: es una parte de las kcal que se indicaron. */
const unMacro = (nombre: string, m: Macro, kcal: number) => ({ nombre, dice: m.unit === 'g/day' ? `${numero(m.value, 1)}${JUNTO}g` : parteEnPalabras(m.value * 100, kcal) });

export const deLosObjetivosDeComidas = (objetivos: readonly VersionDeObjetivo[], zona: string): VersionDelObjetivo[] =>
  objetivos
    .map(({ macronutrientDistribution: m, ...o }) => ({
      id: o.versionId,
      anteriorId: o.predecessorVersionId,
      dia: fechaCivil(o.effectiveFrom, zona),
      instante: o.effectiveFrom,
      vigente: o.isEffective,
      dice: enKcal(o.estimatedEnergyRequirement.value),
      reparto: [unMacro('Proteínas', m.protein, o.estimatedEnergyRequirement.value), unMacro('Carbohidratos', m.carbohydrate, o.estimatedEnergyRequirement.value), unMacro('Grasas', m.fat, o.estimatedEnergyRequirement.value)],
      kcal: o.estimatedEnergyRequirement.value,
      porQue: o.rationale.trim(),
    }))
    .sort(porInstante);
export const deLosObjetivosDeEntrenamiento = (objetivos: readonly VersionDeObjetivoDeEntrenamiento[], zona: string): VersionDelObjetivo[] =>
  objetivos
    .map((o) => ({ id: o.versionId, anteriorId: o.predecessorVersionId, dia: fechaCivil(o.effectiveFrom, zona), instante: o.effectiveFrom, vigente: o.isEffective, dice: o.objective.statement.trim(), reparto: [], kcal: null, porQue: o.rationale.trim() }))
    .sort(porInstante);

// ─── Lo que dejó ──────────────────────────────────────────────────────────────────────────────

/** `null`: esa revisión se aplicó y no creó nada (se siguió igual, o se movió la fecha). */
export interface LoQueDejo {
  readonly objetivo: { readonly id: string; readonly version: VersionDelObjetivo | null; readonly antes: VersionDelObjetivo | null } | null;
  readonly plan: { readonly id: string; readonly destino: ReturnType<typeof destinoDelPlanCreado> | null; readonly etapas: EtapasDeLaRevision | null } | null;
  readonly cerro: boolean;
}
/** `rigio`: las versiones del área, si ya se leyeron. Sin ellas se sabe que dejó algo, y no en qué quedó. */
export function loQueDejo(r: Pick<RevisionHecha, 'aplicada'>, rigio: { readonly planes: readonly VersionDelPlan[]; readonly objetivos: readonly VersionDelObjetivo[] } | null): LoQueDejo | null {
  const a = r.aplicada;
  if (!a || (!a.planId && !a.objetivoId && !a.cerro)) return null;
  const version = rigio?.objetivos.find((o) => o.id === a.objetivoId) ?? null;
  return {
    objetivo: a.objetivoId ? { id: a.objetivoId, version, antes: rigio?.objetivos.find((o) => o.id === version?.anteriorId) ?? null } : null,
    plan: a.planId ? { id: a.planId, destino: rigio ? destinoDelPlanCreado(a.planId, rigio.planes) : null, etapas: rigio ? etapasDeLaRevision(a.planId, rigio.planes) : null } : null,
    cerro: a.cerro,
  };
}
/** Para la lista: «1.950 kcal por día y la versión 4 del plan». */
export function dejoEnCorto(dejo: LoQueDejo): string {
  const { objetivo, plan } = dejo;
  const destino = plan?.destino ?? null;
  const partes = [
    objetivo ? (objetivo.version?.kcal ? enKcal(objetivo.version.kcal) : 'un objetivo nuevo') : null,
    plan ? (destino === null || destino.tipo === 'NO_FIGURA' ? 'una versión nueva del plan' : destino.tipo === 'BORRADOR' ? 'un borrador del plan' : `la versión ${numero(destino.numero)} del plan`) : null,
    dejo.cerro ? 'el seguimiento cerrado' : null,
  ].filter((x) => x !== null);
  return partes.join(' y ');
}

// ─── Cómo está cada área ──────────────────────────────────────────────────────────────────────

export interface ComoEsta {
  readonly area: AreaConRevision;
  readonly que: 'sin-empezar' | 'cerrado' | 'sin-aplicar' | 'vencida' | 'hoy' | 'acordada' | 'sin-fecha';
  /** Para cuándo está acordada la próxima o, si falta aplicar la última, el día en que se registró. */
  readonly dia: string | null;
  /** La que falta aplicar. */
  readonly revisionId: string | null;
  /** Para cuándo está acordada hoy la próxima. Lo que propone una revisión recién vale al aplicarla: hasta ahí rige la de antes. */
  readonly rige: string | null;
}
/** `acordada`: la fecha de la próxima, si todavía vale. */
export function comoEsta({ area, estado, revisiones }: Seguimiento, acordada: string | null, hoy: string): ComoEsta {
  const nada = { area, dia: null, revisionId: null, rige: estado === 'abierto' ? acordada : null };
  if (estado !== 'abierto') return { ...nada, que: estado === null ? 'sin-empezar' : 'cerrado' };
  const ultima = revisiones[0];
  if (ultima && !ultima.aplicada) return { ...nada, que: 'sin-aplicar', dia: ultima.dia, revisionId: ultima.id };
  if (!acordada) return { ...nada, que: 'sin-fecha' };
  return { ...nada, que: acordada < hoy ? 'vencida' : acordada === hoy ? 'hoy' : 'acordada', dia: acordada };
}
/** El tablero trae la última fecha que se acordó. Si la última que se aplicó no acordó ninguna, esa es de antes y ya no vale. */
export const laQueRige = ({ revisiones }: Pick<Seguimiento, 'revisiones'>, delTablero: string | null): string | null => (revisiones.find((r) => r.aplicada)?.proxima === null ? null : delTablero);
/** «Hoy rige la del 17 dic.» o que no hay ninguna; vacío si es la misma. */
export const loQueRigeHoy = (rige: string | null, propone: string | null, hoy: string): string => (rige === propone ? '' : rige ? `Hoy rige la del ${elDiaCorto(rige, hoy)}.` : 'Hoy no hay ninguna acordada.');
/** Lo que una sin aplicar propone para la próxima, y lo que rige mientras tanto: son dos fechas y se dicen juntas. */
export const proximaSinAplicar = (r: Pick<RevisionHecha, 'proxima'>, rige: string | null, hoy: string): string => (r.proxima ? `Próxima: ${elDiaCorto(r.proxima, hoy)}, cuando la apliques. ${loQueRigeHoy(rige, r.proxima, hoy)}`.trim() : '');
const URGE: Readonly<Record<ComoEsta['que'], number>> = { vencida: 0, 'sin-aplicar': 1, hoy: 2, acordada: 3, 'sin-fecha': 4, 'sin-empezar': 5, cerrado: 6 };
/** Primero lo que espera. */
export const porUrgencia = (a: ComoEsta, b: ComoEsta): number => URGE[a.que] - URGE[b.que] || (a.dia ?? '').localeCompare(b.dia ?? '');

/** Una frase con lo que importa en negrita. */
export type Trozo = string | { readonly fuerte: string };
export const sinNegrita = (frase: readonly Trozo[]): string => frase.map((t) => (typeof t === 'string' ? t : t.fuerte)).join('');
/** «La de Entrenamiento venció el 18 de diciembre. La próxima de Nutrición es el 30 de diciembre.» */
export function enFrase(estados: readonly ComoEsta[], hoy: string): Trozo[] {
  const enOrden = [...estados].sort(porUrgencia);
  const [una, otra] = enOrden;
  const largo = (dia: string | null): string => (dia ? elDiaLargo(dia, hoy) : '');
  if (una && otra && una.que === otra.que && una.dia === otra.dia) {
    if (una.que === 'sin-aplicar') return [`Las dos revisiones del ${largo(una.dia)} están hechas y `, { fuerte: 'falta aplicarlas' }, '.'];
    if (una.que === 'vencida') return ['Las dos ', { fuerte: `vencieron el ${largo(una.dia)}` }, '.'];
    if (una.que === 'hoy') return ['Las dos son ', { fuerte: 'hoy' }, '.'];
    if (una.que === 'acordada') return ['Las dos próximas son el ', { fuerte: largo(una.dia) }, '.'];
    if (una.que === 'sin-fecha') return ['No hay una próxima revisión acordada en ninguna de las dos áreas.'];
    if (una.que === 'cerrado') return ['Los dos seguimientos están cerrados. La historia se conserva.'];
    return ['Las revisiones empiezan al activar el primer plan.'];
  }
  return enOrden.flatMap((e, i): Trozo[] => {
    const { nombre } = AREA[e.area];
    const antes = i === 0 ? '' : ' ';
    switch (e.que) {
      case 'vencida':
        return [`${antes}La de ${nombre} `, { fuerte: `venció el ${largo(e.dia)}` }, '.'];
      case 'sin-aplicar':
        return [`${antes}La de ${nombre} del ${largo(e.dia)} está hecha y `, { fuerte: 'falta aplicarla' }, '.'];
      case 'hoy':
        return [`${antes}La próxima de ${nombre} es `, { fuerte: 'hoy' }, '.'];
      case 'acordada':
        return [`${antes}La próxima de ${nombre} es el `, i === 0 ? { fuerte: largo(e.dia) } : largo(e.dia), '.'];
      case 'sin-fecha':
        return [`${antes}En ${nombre} no hay una próxima acordada.`];
      case 'sin-empezar':
        return [`${antes}Las de ${nombre} empiezan al activar el primer plan.`];
      case 'cerrado':
        return [`${antes}El seguimiento de ${nombre} está cerrado.`];
    }
  });
}

// ─── Cómo se dice ─────────────────────────────────────────────────────────────────────────────

export const ICONO_DEL_RESULTADO = { MAINTAIN: 'repetir', ADJUST: 'filtros', REPLACE: 'plan', CHANGE_OBJECTIVE: 'objetivo', RESCHEDULE_REVIEW: 'calendario', FINALIZE: 'tilde' } as const satisfies Readonly<Record<Resultado, string>>;
export const nombreDelResultado = (r: Pick<RevisionHecha, 'resultado'>): string => ETIQUETA_DE_RESULTADO[r.resultado];
/** Una marca del dibujo, para quien no lo ve: «Nutrición, 9 dic: Mantener. Miró del 8 nov al 8 dic». */
export const marcaEnPalabras = (r: RevisionHecha, hoy: string): string =>
  `${AREA[r.area].nombre}, ${elDiaCorto(r.dia, hoy)}: ${nombreDelResultado(r)}${r.aplicada ? '' : ', sin aplicar'}. Miró ${r.periodo.desde === r.periodo.hasta ? 'el' : 'del'} ${elDiaCorto(r.periodo.desde, hoy)}${r.periodo.desde === r.periodo.hasta ? '' : ` al ${elDiaCorto(r.periodo.hasta, hoy)}`}`;
/** «26 revisiones», «1 revisión». */
export const enRevisiones = (n: number): string => (n === 1 ? '1 revisión' : `${numero(n)} revisiones`);

// ─── Lo que dice la dirección ─────────────────────────────────────────────────────────────────

const REVISIONES = PESTANAS.find((p) => p.clave === 'revisiones')!;
export interface Mirando {
  readonly persona: string;
  readonly vista: 'revisiones' | 'bitacora';
  /** `null`: las dos. */
  readonly area: AreaConRevision | null;
  /** Qué tramo del tiempo: 0 es el que termina hoy. */
  readonly tramo: number;
  /** El ejercicio con que se mira Entrenamiento, por su clave; `null`, el que elige BE. */
  readonly ejercicio: string | null;
  /** Con qué se mira Nutrición en la bitácora; `null`, el peso si está. */
  readonly medida: 'peso' | 'kcal' | null;
  /** En la bitácora, también las que no cambiaron nada: se siguió igual, o falta aplicarlas. */
  readonly todas: boolean;
  /** La decisión elegida en la bitácora. */
  readonly decision: string | null;
}
const uno = <V extends string>(de: readonly V[], valor: string | null): V | null => de.find((v) => v === valor) ?? null;
/** Lo que no se reconoce se ignora: un enlace viejo abre igual. */
export function leerLaDireccion(p: { readonly get: (nombre: string) => string | null }): Mirando {
  const tramo = Number(p.get('tramo'));
  const ejercicio = p.get('ejercicio');
  return {
    persona: p.get('id') ?? '',
    vista: vistaDe(REVISIONES, p.get('vista')) === 'bitacora' ? 'bitacora' : 'revisiones',
    area: uno(AREAS_CON_REVISION, p.get('area')),
    tramo: Number.isInteger(tramo) && tramo > 0 ? tramo : 0,
    ejercicio: ejercicio && /^[ev]:[0-9a-fA-F-]{36}$/.test(ejercicio) ? ejercicio : null,
    medida: uno(['peso', 'kcal'] as const, p.get('medida')),
    todas: p.get('todas') === '1',
    decision: p.get('decision'),
  };
}
/** Cada vista guarda lo suyo; el tramo y el ejercicio valen para las dos. La bitácora mira siempre las dos áreas. */
export function hrefDeLoQueSeMira(m: Mirando, revision: string | null = null): string {
  const enLaBitacora = m.vista === 'bitacora';
  return hrefDeFicha(m.persona, 'revisiones', m.vista, {
    ...(!enLaBitacora && m.area ? { area: m.area } : {}),
    ...(m.tramo > 0 ? { tramo: String(m.tramo) } : {}),
    ...(m.ejercicio ? { ejercicio: m.ejercicio } : {}),
    ...(enLaBitacora && m.medida ? { medida: m.medida } : {}),
    ...(enLaBitacora && m.todas ? { todas: '1' } : {}),
    ...(enLaBitacora && m.decision ? { decision: m.decision } : {}),
    ...(revision ? { revision } : {}),
  });
}

/** Lo que pasó al aplicar una revisión, en palabras: qué cambió ahora mismo y qué no. */
export function loQueHizo(a: { readonly processStateAfter: 'ABIERTO' | 'CERRADO'; readonly createdPlanId: string | null; readonly createdObjectiveVersionId: string | null }): string {
  if (a.processStateAfter === 'CERRADO') return 'Aplicada. El seguimiento quedó cerrado; la historia se conserva.';
  if (a.createdPlanId) return 'Aplicada. El plan nuevo quedó en borrador: hasta que lo actives, sigue el que estaba.';
  return a.createdObjectiveVersionId ? 'Aplicada. Quedó guardado el objetivo nuevo; el plan sigue como estaba.' : 'Aplicada. El plan sigue como estaba.';
}
