/**
 * Lo que dice cada banda de la mesa: qué se dibuja, el número del período que se revisa, qué hay en un tramo y dónde cae lo que se marca
 * con el mouse o con las flechas. Sin React ni red (`test/nuevo-revisiones-dibujos.test.mjs`).
 * - **Lo indicado sale de lo que la persona tenía escrito ese día,** no del plan de hoy: cada sesión guarda su indicación.
 * - **Una banda sin datos en el período no dice cero:** dice que no hay.
 */
import { cantidad, compararEjecucion, diasEntreFechas, fechasDelRango, identidadDeVersiones, numero, sumarDias, valorPlanificado, type EjecucionDeEntrenamiento, type PuntoAnalitico } from '@be/domain';
import type { LoQueSeDibuja } from '../dibujo';
import { altoDe, barrasDe, deQueAQue, diasConRegistros, elEscalonDe, enSuUnidad, escalaDeBarras, escalaDeLinea, lasSemanas, losDias, losDiasEnPalabras, mediaDelPeriodo, puntosDe, tramosDeLaLinea, type Escala, type Escalon, type Metrica, type PuntoDeLaLinea } from '../series';
import { adentro, delAl, ejeDe, elDiaCorto, elDiaDeLaSemana, lugarDe, type Eje, type Tramo } from '../tiempo';
import type { BandaDelEjercicio, Cuanto } from './bandas';

const JUNTO = '\u00a0';

/** Un rato con la misma indicación: de cuánto a cuánto. */
export interface Franja {
  readonly desde: string;
  readonly hasta: string;
  readonly min: number;
  readonly max: number;
}
export type DatosDeLaBanda =
  | { readonly tipo: 'comidas'; readonly metrica: Metrica; readonly puntos: readonly PuntoAnalitico[]; readonly objetivo: readonly Escalon[] }
  /** `cada`: qué es cada punto, en singular y en plural. */
  | { readonly tipo: 'linea'; readonly puntos: readonly PuntoDeLaLinea[]; readonly unidad: string; readonly cada: readonly [string, string]; readonly indicado: readonly Franja[] };

// ─── Lo indicado ──────────────────────────────────────────────────────────────────────────────

/** Lo que se le indicó para la primera serie de un ejercicio, sesión por sesión, junto mientras no cambia. */
export function franjasDeLoIndicado(ejecuciones: readonly EjecucionDeEntrenamiento[], exerciseId: string, que: BandaDelEjercicio, unidad: 'kg' | 'lb'): Franja[] {
  const versiones = identidadDeVersiones(ejecuciones);
  const medida = que === 'carga' ? ({ variable: 'carga', unidad } as const) : ({ variable: que } as const);
  const franjas: Franja[] = [];
  const enOrden = [...ejecuciones].sort((a, b) => a.date.localeCompare(b.date));
  for (const c of enOrden.flatMap((x) => compararEjecucion(x, versiones)).filter((c) => c.prescripto.exerciseId === exerciseId)) {
    const primera = c.filas.find((f) => f.numero === 1);
    const v = primera ? valorPlanificado(c, primera, medida) : null;
    const [min, max] = v?.tipo === 'valor' ? [v.valor, v.valor] : v?.tipo === 'rango' ? [v.min, v.max] : [null, null];
    const ultima = franjas.at(-1);
    if (min === null || max === null) continue;
    if (ultima && ultima.min === min && ultima.max === max) franjas[franjas.length - 1] = { ...ultima, hasta: c.fecha };
    else franjas.push({ desde: c.fecha, hasta: c.fecha, min, max });
  }
  return franjas;
}
const deCuanto = ({ min, max }: Franja): string => (min === max ? numero(min) : `${numero(min)} a ${numero(max)}`);
/** «indicado 6 a 8»: lo último que se indicó en el período. */
export function indicadoEnPalabras(franjas: readonly Franja[], unidad: string): string {
  const ultima = franjas.at(-1);
  return ultima ? `indicado ${deCuanto(ultima)}${unidad ? `${JUNTO}${unidad}` : ''}` : '';
}

// ─── Lo que se dibuja ─────────────────────────────────────────────────────────────────────────

/** Cuánto se ve, terminando hoy. Con «Año», lo que haya. */
export function loQueSeVe(cuanto: Cuanto, hoy: string, todo: Tramo): Tramo {
  return cuanto === 'anio' ? todo : { desde: sumarDias(hoy, 1 - Number(cuanto) * 7), hasta: hoy };
}
/** Con pocas semanas, las rayas son los lunes; con muchas, los meses. */
const HASTA_ACA_POR_SEMANA = 100;
export function ejeDeLaMesa(tramo: Tramo, hoy: string): Eje {
  const eje = ejeDe(tramo);
  if (eje.dias > HASTA_ACA_POR_SEMANA) return eje;
  const lunes = fechasDelRango(eje.desde, eje.hasta).filter((d) => new Date(`${d}T12:00:00Z`).getUTCDay() === 1);
  return { ...eje, meses: lunes.map((dia) => ({ dia, texto: elDiaCorto(dia, hoy), en: (diasEntreFechas(eje.desde, dia) / eje.dias) * 100 })) };
}
export function dibujoDe(datos: DatosDeLaBanda, eje: Eje, hoy: string): LoQueSeDibuja & { readonly escala: Escala } {
  if (datos.tipo === 'comidas') {
    const semanas = lasSemanas(datos.puntos, datos.metrica, eje, hoy);
    const dias = losDias(datos.puntos, eje, hoy);
    const objetivo = datos.objetivo.filter((o) => o.desde <= eje.hasta && (o.hasta ?? hoy) >= eje.desde);
    const escala = escalaDeBarras([...semanas.map((s) => s.valor), ...dias.map((x) => x.valor), ...objetivo.map((o) => o.valor)]);
    return { eje, escala, barras: barrasDe(semanas, eje, escala), dias: puntosDe(dias, eje, escala), objetivo };
  }
  const seVen = datos.puntos.filter((p) => adentro(eje, p.dia)).map((p) => p.valor);
  const franjas = datos.indicado.filter((f) => f.desde <= eje.hasta && f.hasta >= eje.desde);
  const escala = escalaDeLinea([...seVen, ...franjas.flatMap((f) => [f.min, f.max])]);
  return { eje, escala, linea: tramosDeLaLinea(datos.puntos, eje, escala) };
}

export interface ValorEscrito {
  readonly en: number;
  readonly alto: number;
  readonly texto: string;
  /** De qué lado del punto entra. */
  readonly lado: 'despues' | 'centro';
}
/** Los valores que se escriben en el dibujo, para leerlo sin recorrerlo: el objetivo, o la primera y la última de las que se ven. */
export function valoresEscritos(datos: DatosDeLaBanda, eje: Eje, escala: Escala, hoy: string): ValorEscrito[] {
  if (datos.tipo === 'comidas') {
    const objetivo = elEscalonDe(datos.objetivo, hoy);
    return objetivo ? [{ en: 0, alto: altoDe(escala, objetivo.valor), texto: `objetivo ${numero(objetivo.valor, 0)}`, lado: 'despues' }] : [];
  }
  const seVen = datos.puntos.filter((p) => adentro(eje, p.dia));
  const [primero, ultimo] = [seVen[0], seVen.at(-1)];
  if (!primero || !ultimo) return [];
  const uno = (p: PuntoDeLaLinea): ValorEscrito => ({ en: lugarDe(eje, p.dia), alto: altoDe(escala, p.valor), texto: conCantidad(p.valor, datos.unidad === 'kg' || datos.unidad === 'lb' ? datos.unidad : ''), lado: 'centro' });
  return primero === ultimo || lugarDe(eje, ultimo.dia) - lugarDe(eje, primero.dia) < 12 ? [uno(ultimo)] : [uno(primero), uno(ultimo)];
}

// ─── El número del período ────────────────────────────────────────────────────────────────────

export interface EnNumeros {
  /** `null`: no hay con qué decirlo, y `nota` dice por qué. */
  readonly numero: string | null;
  readonly unidad: string;
  readonly nota: string;
}
export function enNumeros(datos: DatosDeLaBanda, periodo: Tramo, hoy: string): EnNumeros {
  if (datos.tipo === 'comidas') {
    const { media } = mediaDelPeriodo(datos.puntos, periodo, hoy);
    const { con, de } = diasConRegistros(datos.puntos, periodo);
    const objetivo = elEscalonDe(datos.objetivo, periodo.hasta);
    const unidad = datos.metrica === 'ENERGY' ? `kcal por${JUNTO}día` : `g por${JUNTO}día`;
    const cuantos = `${numero(con)} de ${numero(de)} días con registros`;
    if (media === null) return { numero: null, unidad: '', nota: con === 0 ? 'Sin comidas registradas en el período.' : `Sin media: pide cuatro días con todo registrado. ${cuantos}.` };
    return { numero: numero(media, 0), unidad, nota: `${objetivo ? `Objetivo ${numero(objetivo.valor, 0)}. ` : ''}${cuantos}.` };
  }
  const suyos = datos.puntos.filter((p) => adentro(periodo, p.dia));
  const ultimo = suyos.at(-1);
  const indicado = indicadoEnPalabras(datos.indicado, datos.unidad === 'rep.' ? '' : datos.unidad);
  if (!ultimo) return { numero: null, unidad: '', nota: `Sin ${datos.cada[1]} en el período.` };
  const cuantas = `${numero(suyos.length)} ${suyos.length === 1 ? datos.cada[0] : datos.cada[1]}`;
  const fue = suyos.length > 1 && suyos.some((p) => p.valor !== ultimo.valor) ? `, ${deQueAQue(suyos, '')?.trim()}` : suyos.length > 1 ? ', siempre igual' : '';
  return { numero: numero(ultimo.valor), unidad: datos.unidad, nota: `${cuantas}${fue}${indicado ? `; ${indicado}` : ''}.` };
}

// ─── Qué hay en un tramo ──────────────────────────────────────────────────────────────────────

const conCantidad = (valor: number, unidad: string): string => (unidad ? cantidad(valor, unidad).replace(' ', JUNTO) : numero(valor));
/** «mié 16 dic: 50 kg», «del 14 al 20 dic: 1.830 kcal de media, en 6 días». */
export function loQueHayEn(datos: DatosDeLaBanda, tramo: Tramo, hoy: string): string {
  const unDia = tramo.desde === tramo.hasta;
  const cuando = unDia ? `${elDiaDeLaSemana(tramo.desde)} ${elDiaCorto(tramo.desde, hoy)}` : delAl(tramo.desde, tramo.hasta, hoy);
  if (datos.tipo === 'comidas') {
    const dias = losDias(datos.puntos, tramo, hoy);
    if (dias.length === 0) return `${cuando}: sin comidas registradas.`;
    if (unDia) return `${cuando}: ${dias[0]?.entero ? '' : `al menos${JUNTO}`}${enSuUnidad(dias[0]?.valor ?? 0, datos.metrica)}.`;
    const { media, con } = mediaDelPeriodo(datos.puntos, tramo, hoy);
    if (media !== null) return `${cuando}: ${enSuUnidad(media, datos.metrica)} de media por día, en ${con} días con todo registrado.`;
    return `${cuando}: ${losDiasEnPalabras(dias, tramo, datos.metrica)}.`;
  }
  const suyos = datos.puntos.filter((p) => adentro(tramo, p.dia));
  if (suyos.length === 0) return `${cuando}: sin ${datos.cada[1]}.`;
  if (unDia) return `${cuando}: ${suyos.map((p) => conCantidad(p.valor, datos.unidad)).join(' y ')}.`;
  return `${cuando}: ${deQueAQue(suyos, datos.unidad)?.trim()}, en ${numero(suyos.length)} ${suyos.length === 1 ? datos.cada[0] : datos.cada[1]}.`;
}

// ─── Dónde cae lo que se marca ────────────────────────────────────────────────────────────────

/** Los días en los que hay algo, para recorrerlos con las flechas. */
export function losDiasConAlgo(datos: DatosDeLaBanda, eje: Tramo, hoy: string): string[] {
  const dias = datos.tipo === 'comidas' ? losDias(datos.puntos, eje, hoy).map((x) => x.dia) : datos.puntos.filter((p) => adentro(eje, p.dia)).map((p) => p.dia);
  return [...new Set(dias)];
}
/** El día en un lugar del eje, de 0 a 1. Nunca después de hoy. */
export function diaEn(eje: Eje, donde: number, hoy: string): string {
  const dia = sumarDias(eje.desde, Math.min(eje.dias - 1, Math.max(0, Math.floor(donde * eje.dias))));
  return dia > hoy ? hoy : dia;
}
/** Un clic en una línea vale por la sesión o la toma más cercana, si la hay cerca: entre un punto y otro no hay nada. */
const CERCA = 3;
export function elDiaTocado(datos: DatosDeLaBanda, eje: Eje, donde: number, hoy: string): string {
  const dia = diaEn(eje, donde, hoy);
  if (datos.tipo === 'comidas') return dia;
  const cerca = losDiasConAlgo(datos, eje, hoy).reduce<string | null>((m, d) => (Math.abs(lugarDe(eje, d) - donde * 100) <= CERCA && (m === null || Math.abs(diasEntreFechas(dia, d)) < Math.abs(diasEntreFechas(dia, m))) ? d : m), null);
  return cerca ?? dia;
}
export const entreDos = (a: string, b: string): Tramo => (a <= b ? { desde: a, hasta: b } : { desde: b, hasta: a });

/** A dónde van las flechas entre los días con algo: de a uno, y a la punta con Inicio y Fin. `null`, esa tecla no es de acá. */
export function conLaTecla(dias: readonly string[], ahora: string | null, tecla: string): string | null {
  if (dias.length === 0) return null;
  const i = ahora === null ? dias.length : dias.findIndex((d) => d >= ahora);
  const en = i < 0 ? dias.length : i;
  if (tecla === 'ArrowLeft') return dias[Math.max(0, en - 1)] ?? null;
  if (tecla === 'ArrowRight') return dias[Math.min(dias.length - 1, ahora === null ? dias.length - 1 : dias[en] === ahora ? en + 1 : en)] ?? null;
  return tecla === 'Home' ? (dias[0] ?? null) : tecla === 'End' ? (dias.at(-1) ?? null) : null;
}
