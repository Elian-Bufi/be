/**
 * Lo que comparten las dos pantallas donde una sesión se anota a mano, sin reloj: «Ya la hice» y la corrección de una ya
 * registrada. Dice qué queda en cada serie con lo escrito hasta ahora. Las reglas de qué se manda siguen en
 * `registro-rapido.ts` y `correccion-de-la-sesion.ts`: esto no agrega ninguna.
 */
import { cardioDe, cardioEnPalabras, tipoDeSerie, type PrescripcionConObjetivos } from '@be/domain';
import { textoCortoDeSerie, textoDeLosErrores, type FilaEnCorreccion } from '../../correccion-de-la-sesion';
import type { NotacionDelEsfuerzo } from '../../esfuerzo-en-la-app';
import { dejarComoElPlan, escribir, esPorTiempo, lineaDeLaSerie, marcarCambio, marcarEjercicio, serieDelPlanDe, tiempoDelPlan, tieneAlgoEscrito, type Contexto, type Respuestas, type SerieRapida } from '../../registro-rapido';
import { leerTiempo, serieAlTildar, textoDeTiempo, unidadDelEjercicio, type FilaDeLaTabla, type FilaEscrita } from '../../series-de-la-sesion';

export const TEXTOS_A_MANO = {
  revisar: 'Revisá lo que escribiste.',
  falta: 'Falta anotar lo que hiciste.',
  noLaHiciste: 'No la hiciste.',
} as const;

export interface LoQueQueda {
  readonly texto: string;
  /** Sin escribir nada: se registra lo que pide el plan. */
  readonly comoElPlan: boolean;
  /** Sin un dato que registrar, o con algo que no se entiende. */
  readonly falta: boolean;
}

/** El plan de una serie, en una línea: «60 kg · 8 reps · RIR 2», «45 s», «30 min · zona 2». */
export function planDeLaSerie(p: PrescripcionConObjetivos, setIndex: number, notacion: NotacionDelEsfuerzo): string {
  const cardio = cardioDe(p);
  if (cardio) return cardioEnPalabras(cardio);
  if (esPorTiempo(p)) return tiempoDelPlan(p)?.texto ?? '';
  const s = p.sets.find((x) => x.setIndex === setIndex);
  return s ? lineaDeLaSerie(s, notacion) : '';
}

/** El tiempo que pide el plan, escrito como en el campo: «00:45». Vacío si no se sabe en qué unidad está. */
export function tiempoPedido(p: PrescripcionConObjetivos): string {
  const minutos = cardioDe(p)?.duracionMinutos ?? null;
  const segundos = minutos === null ? (tiempoDelPlan(p)?.segundos ?? null) : Math.round(minutos * 60);
  return segundos === null ? '' : textoDeTiempo(segundos);
}

/** Lo que se va a registrar de una serie en «Ya la hice», con lo escrito hasta ahora. */
export function loQueQueda(p: PrescripcionConObjetivos, setIndex: number, serie: SerieRapida, notacion: NotacionDelEsfuerzo, conEsfuerzo: boolean): LoQueQueda {
  const s = p.sets.find((x) => x.setIndex === setIndex);
  if (!s || !serie.hecha) return { texto: TEXTOS_A_MANO.noLaHiciste, comoElPlan: false, falta: false };
  if (!tieneAlgoEscrito(serie.escrita)) {
    const falta = serieDelPlanDe(p, s, conEsfuerzo) === null;
    return { texto: planDeLaSerie(p, setIndex, notacion), comoElPlan: !falta, falta };
  }
  if (cardioDe(p) || esPorTiempo(p)) {
    const t = leerTiempo(serie.escrita.tiempo ?? '');
    return t.ok && t.segundos ? { texto: textoDeTiempo(t.segundos), comoElPlan: false, falta: false } : { texto: TEXTOS_A_MANO.revisar, comoElPlan: false, falta: true };
  }
  const leida = serieAlTildar(serie.escrita, s.target, setIndex, unidadDelEjercicio(p), tipoDeSerie(s), notacion, conEsfuerzo);
  return leida.ok ? { texto: textoCortoDeSerie(leida.serie, notacion), comoElPlan: false, falta: false } : { texto: textoDeLosErrores(leida.errores, notacion) ?? TEXTOS_A_MANO.revisar, comoElPlan: false, falta: true };
}

/**
 * Tildar o destildar un ejercicio entero. Volver a tildarlo recupera lo que se le había cambiado, así lo que se ve en sus
 * series es siempre lo que se registra. Si no quedaba ninguna serie hecha, vuelve como el plan.
 */
export function tildarEjercicio(ctx: Contexto, r: Respuestas, id: string, hecho: boolean): Respuestas {
  if (!hecho) return marcarEjercicio(r, id, false);
  const series = Object.values(r.ejercicios[id]?.series ?? {});
  if (series.every((s) => !s.hecha)) return dejarComoElPlan(ctx, r, id);
  return series.some((s) => !s.hecha || tieneAlgoEscrito(s.escrita)) ? marcarCambio(r, id, true) : marcarEjercicio(r, id, true);
}

/** Las series que vienen después de esta, de su mismo tipo y que la persona hizo. */
function lasQueSiguen(r: Respuestas, p: PrescripcionConObjetivos, setIndex: number): readonly number[] {
  const esta = p.sets.find((s) => s.setIndex === setIndex);
  if (!esta) return [];
  return p.sets.filter((s) => s.setIndex > setIndex && tipoDeSerie(s) === tipoDeSerie(esta) && r.ejercicios[p.prescriptionId]?.series[s.setIndex]?.hecha).map((s) => s.setIndex);
}

const CAMPOS = ['carga', 'repeticiones', 'rir', 'tiempo'] as const;

/** Si tiene sentido ofrecer «Igual en las que siguen»: hay algo escrito acá, y alguna de las que siguen no lo tiene igual. */
export function hayParaCopiar(r: Respuestas, p: PrescripcionConObjetivos, setIndex: number): boolean {
  const series = r.ejercicios[p.prescriptionId]?.series;
  const esta = series?.[setIndex]?.escrita;
  if (!series || !esta || !tieneAlgoEscrito(esta)) return false;
  return lasQueSiguen(r, p, setIndex).some((n) => CAMPOS.some((c) => (esta[c] ?? '').trim() !== '' && (esta[c] ?? '').trim() !== (series[n]?.escrita[c] ?? '').trim()));
}

/** Copia lo escrito en una serie a las que siguen. Lo que quedó vacío no se copia: en cada una sigue valiendo su plan. */
export function igualEnLasQueSiguen(r: Respuestas, p: PrescripcionConObjetivos, setIndex: number): Respuestas {
  const esta = r.ejercicios[p.prescriptionId]?.series[setIndex]?.escrita;
  if (!esta) return r;
  return lasQueSiguen(r, p, setIndex).reduce((rs, n) => CAMPOS.reduce((x, c) => ((esta[c] ?? '').trim() === '' ? x : escribir(x, p.prescriptionId, n, c, esta[c] ?? '')), rs), r);
}

/** Una serie, para el editor. Acá no hay nada registrado antes en la misma sesión que sirva de referencia. */
export const filaParaEditar = (f: Pick<FilaDeLaTabla, 'setIndex' | 'objetivo' | 'planificada' | 'tipo' | 'numero'>): FilaDeLaTabla => ({ ...f, nota: null, estado: 'sin-registrar', proteccion: null, registrada: null });

/**
 * Una fila de la corrección, para el editor. En una ya registrada los números son los que se registraron: si no se había
 * anotado la carga, se ve que falta, y nunca el número del plan como si lo hubiera hecho.
 */
export const filaDeLaCorreccion = (f: FilaEnCorreccion, numero: number | null): FilaDeLaTabla =>
  filaParaEditar({ setIndex: f.setIndex, objetivo: f.origen === 'registrada' ? null : f.objetivo, planificada: f.origen !== 'nueva', tipo: f.tipo ?? 'WORKING', numero });

/** El tiempo que se ve en el campo de una serie por tiempo: lo escrito o, sin tocarla, lo que se había registrado. */
export const tiempoEscrito = (escrita: FilaEscrita, antes: { readonly durationSeconds?: number | null } | null): string => escrita.tiempo ?? (antes?.durationSeconds ? textoDeTiempo(antes.durationSeconds) : '');
