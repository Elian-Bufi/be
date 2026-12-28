/**
 * El objetivo nuevo, cuando se decide cambiarlo: qué se escribe, qué le falta, las cuentas que ayudan a escribirlo y lo que se manda. Sin
 * React ni red (`test/nuevo-revisiones-objetivo.test.mjs`).
 * - **BE no propone ninguno:** se escribe, o se parte del de hoy a propósito. La suma de los gramos es una ayuda y no frena.
 * - **El porqué es el de la revisión:** es la misma decisión, y se escribe una sola vez.
 */
import { inicioDelDia, leerNumero, motivoDeNumeroIlegible, numero, type MacroDelRango, type RepartoHabitual, type VersionDeObjetivo } from '@be/domain';
import type { ContextoDelPeriodo } from '../../../../datos/revisiones';
import { proporcionDeclarada } from '../../../../../pro/advisees/nutrition/macros-del-objetivo';
import { KCAL_POR_GRAMO, kcalDeLosGramos } from '../../../../../pro/advisees/nutrition/planificacion';
import type { AreaConRevision } from '../lectura';
import type { LoQueFalta, ObjetivoNuevo } from './reglas';

export interface ObjetivoEscrito {
  readonly kcal: string;
  readonly proteinas: string;
  readonly carbohidratos: string;
  readonly grasas: string;
  /** El de Entrenamiento es una frase. */
  readonly enunciado: string;
  readonly metodo: string;
  /** Cómo se reparte entre las comidas, en palabras. */
  readonly porComida: string;
  /** Desde qué día rige; `null`, desde que se registra. */
  readonly desde: string | null;
  /** En qué evaluación se apoya; `null`, la última. */
  readonly evaluacion: string | null;
}
export const SIN_OBJETIVO_NUEVO: ObjetivoEscrito = { kcal: '', proteinas: '', carbohidratos: '', grasas: '', enunciado: '', metodo: '', porComida: '', desde: null, evaluacion: null };
/** Lo que acepta BE en cada uno. */
export const MAXIMO_DEL_OBJETIVO = { enunciado: 2000, metodo: 1000, porComida: 1000, cantidad: 8 } as const;

/** Por encima de esto es un error al escribir, no un criterio: un cero de más se guardaría y la persona lo vería en el momento. */
const TOPE_POR_DIA = { kcal: 10000, g: 2000 } as const;

export type NumeroDelObjetivo = 'kcal' | 'proteinas' | 'carbohidratos' | 'grasas';
export const NUMEROS = [
  { campo: 'kcal', nombre: 'Calorías', unidad: 'kcal', tono: 'nutricion', falta: 'Faltan las calorías.' },
  { campo: 'proteinas', nombre: 'Proteínas', unidad: 'g', tono: 'proteinas', falta: 'Faltan las proteínas.' },
  { campo: 'carbohidratos', nombre: 'Carbohidratos', unidad: 'g', tono: 'carbohidratos', falta: 'Faltan los carbohidratos.' },
  { campo: 'grasas', nombre: 'Grasas', unidad: 'g', tono: 'grasas', falta: 'Faltan las grasas.' },
] as const satisfies readonly { campo: NumeroDelObjetivo; nombre: string; unidad: 'kcal' | 'g'; tono: string; falta: string }[];
const DEL_MACRO = { proteinas: 'protein', carbohidratos: 'carbohydrate', grasas: 'fat' } as const satisfies Record<Exclude<NumeroDelObjetivo, 'kcal'>, MacroDelRango>;
const MACROS = ['proteinas', 'carbohidratos', 'grasas'] as const;

export const LUGAR_DEL_OBJETIVO = { titulo: 'mesa-objetivo', enunciado: 'mesa-objetivo-enunciado', kcal: 'mesa-objetivo-kcal', proteinas: 'mesa-objetivo-proteinas', carbohidratos: 'mesa-objetivo-carbohidratos', grasas: 'mesa-objetivo-grasas' } as const;

/** Una evaluación en la que se puede apoyar. */
export interface Evaluacion {
  readonly id: string;
  readonly dia: string;
  readonly instante: string;
}
/** La que se eligió, si sigue estando; si no, la última. */
export const laEvaluacion = (o: ObjetivoEscrito, todas: readonly Evaluacion[]): Evaluacion | null => todas.find((x) => x.id === o.evaluacion) ?? [...todas].sort((a, b) => b.instante.localeCompare(a.instante))[0] ?? null;

// ─── Los números ──────────────────────────────────────────────────────────────────────────────
const enCampo = (n: number): string => String(Math.round(n * 10) / 10).replace('.', ',');
type Vigente = (ContextoDelPeriodo & { area: 'nutricion' })['es']['objective'];

/** El de hoy, para verlo al lado de cada campo o para partir de él. Un macro anotado como parte de las calorías se pasa a gramos. */
export function elDeHoy(contexto: ContextoDelPeriodo): Partial<Record<NumeroDelObjetivo | 'enunciado' | 'porComida', string>> | null {
  if (contexto.area === 'entrenamiento') return contexto.es.objective && { enunciado: contexto.es.objective.objective.statement };
  const o: Vigente = contexto.es.objective;
  return o && { ...enNumeros(o), porComida: o.mealDistribution ?? '' };
}
/** Sus calorías y sus gramos, como se escriben en los campos. */
export function enNumeros(o: Pick<VersionDeObjetivo, 'estimatedEnergyRequirement' | 'macronutrientDistribution'>): Record<NumeroDelObjetivo, string> {
  const kcal = o.estimatedEnergyRequirement.value;
  const gramos = (m: MacroDelRango): number => {
    const d = o.macronutrientDistribution[m];
    return d.unit === 'g/day' ? d.value : (kcal * proporcionDeclarada(d.value)) / KCAL_POR_GRAMO[m];
  };
  return { kcal: enCampo(kcal), proteinas: enCampo(gramos('protein')), carbohidratos: enCampo(gramos('carbohydrate')), grasas: enCampo(gramos('fat')) };
}
/** Los gramos de uno de sus repartos habituales. Las calorías no cambian: el reparto no las dice. */
export const conElReparto = (o: ObjetivoEscrito, r: Pick<RepartoHabitual, 'distribution'>): ObjetivoEscrito => ({ ...o, ...Object.fromEntries(MACROS.map((c) => [c, enCampo(r.distribution[DEL_MACRO[c]].value)])) });

export interface LaCuenta {
  /** «Los gramos suman 1.946 kcal: 4 menos que las que pusiste.» */
  readonly texto: string;
  /** Qué parte de las calorías lleva cada macro, de 0 a 1. Sin las calorías escritas, ninguna. */
  readonly partes: readonly { readonly campo: (typeof MACROS)[number]; readonly nombre: string; readonly parte: number }[];
  readonly partesEnTexto: string | null;
}
/** Con los tres macros escritos, cuántas calorías suman, con 4, 4 y 9 por gramo. */
export function laCuenta(o: ObjetivoEscrito): LaCuenta | null {
  const [kcal, protein, carbohydrate, fat] = [o.kcal, o.proteinas, o.carbohidratos, o.grasas].map(leerNumero) as [number | null, number | null, number | null, number | null];
  const pedidas = kcal !== null && kcal > 0 ? kcal : null;
  const k = kcalDeLosGramos({ protein, carbohydrate, fat }, pedidas);
  if (!k) return null;
  const suman = `Los gramos suman ${numero(k.kcal, 0)} kcal`;
  const de = k.frente?.diferencia ?? 0;
  const partes = pedidas === null ? [] : MACROS.map((campo) => ({ campo, nombre: NUMEROS.find((n) => n.campo === campo)?.nombre ?? '', parte: ((leerNumero(o[campo]) ?? 0) * KCAL_POR_GRAMO[DEL_MACRO[campo]]) / pedidas }));
  return {
    texto: pedidas === null ? `${suman}.` : de === 0 ? `${suman}, las que pusiste.` : `${suman}: ${numero(Math.abs(de), 0)} ${de > 0 ? 'más' : 'menos'} que las que pusiste.`,
    partes,
    partesEnTexto: pedidas === null ? null : `${partes.map((p) => `${p.nombre} ${numero(p.parte * 100, 0)}`).join(', ').replace(/, (?=[^,]*$)/, ' y ')} % de las ${numero(pedidas, 0)} kcal.`,
  };
}

// ─── Lo que falta y lo que se manda ───────────────────────────────────────────────────────────
/** `evaluaciones` en `null`: todavía no se leyeron. */
export function loQueLeFaltaAlObjetivo(o: ObjetivoEscrito, area: AreaConRevision, evaluaciones: readonly Evaluacion[] | null): LoQueFalta[] {
  const falta: LoQueFalta[] = [];
  if (area === 'entrenamiento') {
    if (o.enunciado.trim() === '') falta.push({ lugar: LUGAR_DEL_OBJETIVO.enunciado, texto: 'Falta escribir el objetivo nuevo.' });
  } else {
    for (const { campo, unidad, falta: texto } of NUMEROS) {
      const escrito = leerNumero(o[campo]);
      if (escrito === null) falta.push({ lugar: LUGAR_DEL_OBJETIVO[campo], texto: o[campo].trim() === '' ? texto : motivoDeNumeroIlegible(o[campo]) });
      else if (escrito < 0 || (campo === 'kcal' && escrito === 0)) falta.push({ lugar: LUGAR_DEL_OBJETIVO[campo], texto: campo === 'kcal' ? 'Tienen que ser más de cero.' : 'No puede ser menos de cero.' });
      else if (escrito > TOPE_POR_DIA[unidad]) falta.push({ lugar: LUGAR_DEL_OBJETIVO[campo], texto: `Revisá el número: admite hasta ${numero(TOPE_POR_DIA[unidad], 0)} ${unidad} por día.` });
    }
  }
  if (evaluaciones === null) falta.push({ lugar: LUGAR_DEL_OBJETIVO.titulo, texto: 'Todavía no leímos sus evaluaciones, y el objetivo se apoya en una. Probá en un momento.' });
  else if (evaluaciones.length === 0) falta.push({ lugar: LUGAR_DEL_OBJETIVO.titulo, texto: 'Un objetivo se apoya en una evaluación, y todavía no tiene ninguna en esta área.' });
  return falta;
}

export function elObjetivoNuevo(o: ObjetivoEscrito, { area, evaluaciones, porQue, hoy, zona, ahora }: { readonly area: AreaConRevision; readonly evaluaciones: readonly Evaluacion[]; readonly porQue: string; readonly hoy: string; readonly zona: string; readonly ahora: string }): ObjetivoNuevo | null {
  const evaluacion = laEvaluacion(o, evaluaciones);
  if (!evaluacion) return null;
  const comun = { evaluationId: evaluacion.id, effectiveFrom: o.desde === null || o.desde === hoy ? ahora : new Date(inicioDelDia(o.desde, zona)).toISOString(), effectiveUntil: null, rationale: porQue.trim() };
  if (area === 'entrenamiento') return { ...comun, objective: { statement: o.enunciado.trim() } };
  const gramos = (campo: (typeof MACROS)[number]) => ({ value: leerNumero(o[campo]) ?? 0, unit: 'g/day' as const });
  return {
    ...comun,
    estimatedEnergyRequirement: { value: leerNumero(o.kcal) ?? 0, unit: 'kcal/day' },
    macronutrientDistribution: { protein: gramos('proteinas'), carbohydrate: gramos('carbohidratos'), fat: gramos('grasas') },
    mealDistribution: o.porComida.trim() || null,
    methodStatement: o.metodo.trim() || null,
  };
}
