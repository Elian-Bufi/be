/**
 * Lo que comparten las dos pantallas donde una sesión se anota a mano, sin reloj: «Ya la hice» y la corrección de una ya
 * registrada. Dice qué queda en cada serie con lo escrito hasta ahora. Las reglas de qué se manda siguen en
 * `registro-rapido.ts` y `correccion-de-la-sesion.ts`: esto no agrega ninguna.
 */
import { cardioDe, cardioEnPalabras, tiempoDeLaSerie, tipoDeSerie, type PrescripcionConObjetivos } from '@be/domain';
import { textoCortoDeSerie, textoDeLosErrores, type FilaEnCorreccion } from '../../correccion-de-la-sesion';
import type { NotacionDelEsfuerzo } from '../../esfuerzo-en-la-app';
import {
  dejarComoElPlan,
  escribir,
  esPorTiempo,
  estadoEnElFinal,
  lineaDeLaSerie,
  marcarCambio,
  marcarEjercicio,
  seAnotaLaDuracion,
  serieDelPlanDe,
  seRegistraConElPlan,
  tiempoPedidoEnLaSerie,
  tieneAlgoEscrito,
  TEXTOS_DEL_REGISTRO_RAPIDO as T,
  type Contexto,
  type EjercicioRapido,
  type EstadoEnElFinal,
  type Respuestas,
  type SerieRapida,
} from '../../registro-rapido';
import { leerTiempo, serieAlTildar, textoDeTiempo, unidadDelEjercicio, type FilaDeLaTabla, type FilaEscrita } from '../../series-de-la-sesion';

import { tiempoEnPalabras } from './dia';

export const TEXTOS_A_MANO = {
  revisar: 'Revisá lo que escribiste.',
  falta: 'Anotá lo que hiciste.',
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
  if (esPorTiempo(p)) return tiempoPedidoEnLaSerie(p, setIndex)?.texto ?? '';
  const s = p.sets.find((x) => x.setIndex === setIndex);
  return s ? lineaDeLaSerie(s, notacion) : '';
}

/** El tiempo que pide el plan en una serie, escrito como en el campo: «00:45». Vacío si no se sabe en qué unidad está. */
export function tiempoPedido(p: PrescripcionConObjetivos, setIndex: number): string {
  const minutos = cardioDe(p)?.duracionMinutos ?? null;
  const segundos = minutos === null ? (tiempoPedidoEnLaSerie(p, setIndex)?.segundos ?? null) : Math.round(minutos * 60);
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
    return t.ok && t.segundos ? { texto: tiempoDeLaSerie(t.segundos), comoElPlan: false, falta: false } : { texto: TEXTOS_A_MANO.revisar, comoElPlan: false, falta: true };
  }
  const leida = serieAlTildar(serie.escrita, s.target, setIndex, unidadDelEjercicio(p), tipoDeSerie(s), notacion, conEsfuerzo);
  return leida.ok ? { texto: textoCortoDeSerie(leida.serie, notacion, tiempoDeLaSerie), comoElPlan: false, falta: false } : { texto: textoDeLosErrores(leida.errores, notacion) ?? TEXTOS_A_MANO.revisar, comoElPlan: false, falta: true };
}

/** Los segundos escritos en una serie por tiempo, o `null` si está vacía o no se entiende. */
const segundosDe = (s: SerieRapida | undefined): number | null => {
  const t = leerTiempo(s?.escrita.tiempo ?? '');
  return t.ok ? t.segundos : null;
};

const segundosDelPlan = (p: PrescripcionConObjetivos, setIndex: number): number | null => {
  const t = leerTiempo(tiempoPedido(p, setIndex));
  return t.ok ? t.segundos : null;
};

/** Si en esta serie por tiempo se anotó justo lo que pedía el plan. */
export const duroLoDelPlan = (p: PrescripcionConObjetivos, setIndex: number, s: SerieRapida | undefined): boolean =>
  seAnotaLaDuracion(p) && segundosDelPlan(p, setIndex) !== null && segundosDe(s) === segundosDelPlan(p, setIndex);

/** Si el plan de esa serie ya dice cuánto dura y con eso se puede registrar, sin anotar nada (DL-263). */
const alcanzaConElPlan = (p: PrescripcionConObjetivos, setIndex: number): boolean => {
  const s = p.sets.find((x) => x.setIndex === setIndex);
  return s !== undefined && serieDelPlanDe(p, s) !== null;
};

/**
 * Cómo queda un ejercicio en la lista. Son los estados de siempre (`estadoEnElFinal`), con otras palabras en uno por tiempo:
 * ahí «1 cambiada» no dice nada. Se dice cuánto duró, y «Como el plan» si duró eso. Lo que no se tocó dura lo del plan, si el
 * plan lo dice en la serie (DL-263); en los planes de antes hay que anotarlo (DL-223).
 */
export function comoQuedaElEjercicio(p: PrescripcionConObjetivos, e: EjercicioRapido | undefined): { readonly estado: EstadoEnElFinal; readonly texto: string } {
  const queda = estadoEnElFinal(p, e);
  const porTiempo = seAnotaLaDuracion(p);
  if (queda.estado === 'falta-anotar') return { ...queda, texto: porTiempo ? T.anotaLaDuracion : TEXTOS_A_MANO.falta };
  if (queda.estado !== 'cambiado' || !porTiempo) return queda;
  const hechas = p.sets.flatMap(({ setIndex }) => {
    const s = e?.series[setIndex];
    if (!s?.hecha) return [];
    const duro = !tieneAlgoEscrito(s.escrita) && alcanzaConElPlan(p, setIndex) ? segundosDelPlan(p, setIndex) : segundosDe(s);
    return [{ duro, comoElPlan: duro !== null && duro === segundosDelPlan(p, setIndex) }];
  });
  const duraron = hechas.map((s) => s.duro);
  if (duraron.some((x) => !x)) return { estado: 'falta-anotar', texto: TEXTOS_A_MANO.revisar };
  if (hechas.length === p.sets.length && hechas.every((s) => s.comoElPlan)) return { estado: 'como-el-plan', texto: T.comoElPlan };
  const distintas = [...new Set(duraron)].map((x) => tiempoEnPalabras(x!));
  return { estado: 'cambiado', texto: [hechas.length < p.sets.length ? T.seriesDe(hechas.length, p.sets.length) : null, distintas.join(' / ')].filter(Boolean).join(' · ') };
}

/** Qué hace «como el plan» en un ejercicio: borrar lo cambiado, anotar el tiempo del plan en todas, o nada. */
export type VolverAlPlan = 'borrar' | 'anotar' | null;

/**
 * Cuándo se ofrece dejar un ejercicio como el plan, para que el botón nunca quede sin efecto:
 * - **`borrar`**: el plan da un número para cada serie y se cambió alguna.
 * - **`anotar`**: varias series por tiempo que no duraron todas lo del plan. Con una sola, ya está el botón de la serie.
 * - **`null`**: no se tocó nada, o el plan trae un rango y hay que decir qué se hizo.
 */
export function volverAlPlan(p: PrescripcionConObjetivos, e: EjercicioRapido | undefined): VolverAlPlan {
  const series = p.sets.map((s) => e?.series[s.setIndex]);
  if (seAnotaLaDuracion(p) && !seRegistraConElPlan(p)) {
    const pedidos = p.sets.every((s) => segundosDelPlan(p, s.setIndex) !== null);
    return p.sets.length > 1 && pedidos && p.sets.some(({ setIndex }) => !e?.series[setIndex]?.hecha || !duroLoDelPlan(p, setIndex, e?.series[setIndex])) ? 'anotar' : null;
  }
  return seRegistraConElPlan(p) && series.some((s) => s && (!s.hecha || tieneAlgoEscrito(s.escrita))) ? 'borrar' : null;
}

/** El ejercicio como el plan. En uno por tiempo de los de antes se anota el tiempo pedido en cada serie: sin eso, faltaría en todas. */
export function dejarloComoElPlan(ctx: Contexto, r: Respuestas, p: PrescripcionConObjetivos): Respuestas {
  const limpio = dejarComoElPlan(ctx, r, p.prescriptionId);
  if (!seAnotaLaDuracion(p) || seRegistraConElPlan(p)) return limpio;
  return p.sets.reduce((x, s) => (tiempoPedido(p, s.setIndex) ? escribir(x, p.prescriptionId, s.setIndex, 'tiempo', tiempoPedido(p, s.setIndex)) : x), limpio);
}

/** Los ejercicios que el plan no deja registrar sin anotar algo: traen un rango o van por tiempo. */
export const losQueSeAnotan = (ps: readonly PrescripcionConObjetivos[]): readonly PrescripcionConObjetivos[] => ps.filter((p) => p.sets.length > 0 && !seRegistraConElPlan(p));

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
