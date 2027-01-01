/**
 * El tiempo que se mira en las revisiones y en la bitácora: qué tramo, dónde cae cada día en el eje y cómo se dice una fecha. Sin
 * React ni red (`test/nuevo-revisiones-tiempo.test.mjs`).
 * - **Con poco más de un año de seguimiento se ve todo,** desde el comienzo: cortarlo en 365 días dejaría afuera el primer plan. Con
 *   más, se mira de a doce meses.
 * - **Lo que cae muy cerca se separa** lo justo para poder tocarlo: dos revisiones del mismo día son dos marcas, no una arriba de otra.
 */
import { diasEntreFechas, sumarDias } from '@be/domain';
import { diaDelAnioEnCurso } from '../../../../../lib/formato';

/** Lo que una proyección acepta por lectura (API-PRJ-01). */
const DIAS_POR_LECTURA = 366;
/** De a un año por lectura, de atrás para adelante. */
export function enPartes(desde: string, hasta: string): { readonly desde: string; readonly hasta: string }[] {
  const partes: { desde: string; hasta: string }[] = [];
  for (let fin = hasta; fin >= desde; ) {
    const inicio = sumarDias(fin, 1 - DIAS_POR_LECTURA);
    partes.unshift({ desde: inicio > desde ? inicio : desde, hasta: fin });
    fin = sumarDias(inicio, -1);
  }
  return partes;
}

// ─── Qué tramo se mira ────────────────────────────────────────────────────────────────────────

const DOCE_MESES = 365;
/** Hasta acá se ve todo junto. */
const TODO_JUNTO = 400;
/** Con unos días de seguimiento, el eje igual tiene tres meses: cada cosa en su lugar, y no una arriba de la otra. */
const COMO_POCO = 90;

export interface Tramo {
  readonly desde: string;
  readonly hasta: string;
}
/** Los tramos que se pueden mirar, del más nuevo al más viejo. El primero termina hoy. */
export function tramosDe(comienzo: string | null, hoy: string): Tramo[] {
  const desde = comienzo && comienzo < hoy ? comienzo : hoy;
  if (diasEntreFechas(desde, hoy) <= TODO_JUNTO) {
    const minimo = sumarDias(hoy, -COMO_POCO);
    return [{ desde: desde < minimo ? desde : minimo, hasta: hoy }];
  }
  const tramos: Tramo[] = [];
  for (let hasta = hoy; hasta >= desde; hasta = sumarDias(hasta, -DOCE_MESES)) tramos.push({ desde: sumarDias(hasta, 1 - DOCE_MESES), hasta });
  return tramos;
}
/** El que dice la dirección (`?tramo=1`), o el de hoy. */
export const elTramo = (tramos: readonly Tramo[], pedido: number): Tramo => tramos[pedido] ?? (tramos[0] as Tramo);
export const adentro = ({ desde, hasta }: Tramo, dia: string): boolean => dia >= desde && dia <= hasta;
/** El período anterior sin los días que también están en este: al compararlos, cada día cuenta una sola vez. `null`, no le queda ninguno. */
export function sinPisarse(antes: Tramo | null, ahora: Tramo): Tramo | null {
  if (!antes || antes.hasta < ahora.desde) return antes;
  const hasta = sumarDias(ahora.desde, -1);
  return antes.desde <= hasta ? { desde: antes.desde, hasta } : null;
}

// ─── El eje ───────────────────────────────────────────────────────────────────────────────────

export interface Eje {
  readonly desde: string;
  readonly hasta: string;
  readonly dias: number;
  /** El primero de cada mes que entra, con su lugar de 0 a 100. */
  readonly meses: readonly { readonly dia: string; readonly texto: string; readonly en: number }[];
}
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'] as const;

/** Un eje de días enteros. `hastaElDia`: lo que todavía no pasó y tiene que entrar, como la próxima revisión. */
export function ejeDe({ desde, hasta }: Tramo, hastaElDia: string | null = null): Eje {
  const fin = hastaElDia && hastaElDia > hasta ? hastaElDia : hasta;
  const dias = diasEntreFechas(desde, fin) + 1;
  const meses: { dia: string; texto: string; en: number }[] = [];
  let [anio, mes] = [Number(desde.slice(0, 4)), Number(desde.slice(5, 7))];
  for (;;) {
    const dia = `${anio}-${String(mes).padStart(2, '0')}-01`;
    if (dia > fin) break;
    if (dia >= desde) meses.push({ dia, texto: mes === 1 ? String(anio) : (MESES[mes - 1] as string), en: (diasEntreFechas(desde, dia) / dias) * 100 });
    [anio, mes] = mes === 12 ? [anio + 1, 1] : [anio, mes + 1];
  }
  return { desde, hasta: fin, dias, meses };
}
/** El medio de un día en el eje, de 0 a 100. Uno de afuera queda en el borde. */
export const lugarDe = (eje: Eje, dia: string): number => ((Math.min(Math.max(diasEntreFechas(eje.desde, dia), 0), eje.dias - 1) + 0.5) / eje.dias) * 100;
/** Un período con sus dos días enteros, de 0 a 100. `null` si no toca el eje. */
export function bandaDe(eje: Eje, desde: string, hasta: string): { readonly de: number; readonly a: number } | null {
  if (hasta < eje.desde || desde > eje.hasta) return null;
  const n = (dia: string): number => Math.min(Math.max(diasEntreFechas(eje.desde, dia), 0), eje.dias);
  return { de: (n(desde) / eje.dias) * 100, a: (n(sumarDias(hasta, 1)) / eje.dias) * 100 };
}

/**
 * De unos lugares en orden, los mismos, corridos lo justo para que entre uno y otro haya al menos `minimo`. Cada grupo que se
 * pisaba queda alrededor de donde estaba, y ninguno se va de `[de, a]`.
 */
export function separados(lugares: readonly number[], minimo: number, de: number, a: number): number[] {
  const grupos: { medio: number; cuantos: number }[] = [];
  for (const lugar of lugares) {
    grupos.push({ medio: lugar, cuantos: 1 });
    for (;;) {
      const [antes, este] = [grupos.at(-2), grupos.at(-1)];
      if (!antes || !este || este.medio - antes.medio >= ((antes.cuantos + este.cuantos) / 2) * minimo) break;
      const cuantos = antes.cuantos + este.cuantos;
      grupos.splice(-2, 2, { medio: (antes.medio * antes.cuantos + este.medio * este.cuantos) / cuantos, cuantos });
    }
  }
  const salen = grupos.flatMap(({ medio, cuantos }) => Array.from({ length: cuantos }, (_, i) => medio + (i - (cuantos - 1) / 2) * minimo));
  // En los bordes no hay de dos lados: se corren todos para adentro.
  for (let i = salen.length - 1, tope = a; i >= 0; i--, tope -= minimo) salen[i] = Math.min(salen[i] as number, tope);
  for (let i = 0, piso = de; i < salen.length; i++, piso += minimo) salen[i] = Math.max(salen[i] as number, piso);
  return salen;
}

/**
 * Dónde va cada marca en un dibujo de `ancho` píxeles, y cuánto ocupa. Si con su lugar entero no entran (un año de revisiones en un teléfono
 * chico), se achica el de todas y ninguna se sale.
 */
export function marcasDelAnio(dias: readonly number[], entera: number, ancho: number): { readonly marca: number; readonly lugares: number[] } {
  const marca = Math.min(entera, ancho / Math.max(1, dias.length));
  return { marca, lugares: separados(dias, marca, marca / 2, ancho - marca / 2) };
}

// ─── Cómo se dice ─────────────────────────────────────────────────────────────────────────────

const JUNTO = '\u00a0';
export const conMayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const elMes = new Intl.DateTimeFormat('es-AR', { month: 'long', timeZone: 'UTC' });
/** «14 de diciembre», y con el año si es de otro. */
export const elDiaLargo = (dia: string, hoy: string): string => `${Number(dia.slice(8))}${JUNTO}de${JUNTO}${elMes.format(new Date(`${dia}T12:00:00Z`))}${dia.slice(0, 4) === hoy.slice(0, 4) ? '' : `${JUNTO}de${JUNTO}${dia.slice(0, 4)}`}`;
/** «14 dic», y con el año si es de otro. */
export const elDiaCorto = (dia: string, hoy: string): string => diaDelAnioEnCurso(dia, hoy).replaceAll(' ', JUNTO);
const laSemana = new Intl.DateTimeFormat('es-AR', { weekday: 'short', timeZone: 'UTC' });
/** «lun», «sáb». */
export const elDiaDeLaSemana = (dia: string): string => laSemana.format(new Date(`${dia}T12:00:00Z`)).replace('.', '');
/** «del 8 nov al 8 dic»; si son de otro año, se dice una sola vez («del 8 nov al 8 dic 2026»), y en los dos si son de años distintos. */
export const delAl = (desde: string, hasta: string, hoy: string): string => (desde === hasta ? `el ${elDiaCorto(desde, hoy)}` : `del ${elDiaCorto(desde, desde.slice(0, 4) === hasta.slice(0, 4) ? desde : hoy)} al ${elDiaCorto(hasta, hoy)}`);
/** «6 días», «5 semanas», «7 meses»: en lo que mejor lo dice. */
export function cuantoTiempo(dias: number): string {
  const de = (n: number, uno: string, varios: string): string => `${n}${JUNTO}${n === 1 ? uno : varios}`;
  if (dias < 14) return de(Math.max(dias, 0), 'día', 'días');
  return dias < 90 ? de(Math.round(dias / 7), 'semana', 'semanas') : de(Math.round(dias / 30.44), 'mes', 'meses');
}
/** «Los últimos 12 meses», «Desde el comienzo» o, más atrás, «dic 2024 a nov 2025». */
export function nombreDelTramo(tramos: readonly Tramo[], n: number): string {
  const t = tramos[n] as Tramo;
  if (n === 0) return tramos.length === 1 ? 'Desde el comienzo' : 'Los últimos 12 meses';
  const mesYAnio = (dia: string): string => `${MESES[Number(dia.slice(5, 7)) - 1]}${JUNTO}${dia.slice(0, 4)}`;
  return `${mesYAnio(t.desde)} a ${mesYAnio(t.hasta)}`;
}
/** «Un año», «7 meses»: lo que dura un tramo, para empezar una frase. */
export const cuantoDura = ({ desde, hasta }: Tramo): string => {
  const dias = diasEntreFechas(desde, hasta) + 1;
  if (dias >= 350 && dias <= TODO_JUNTO + 1) return 'Un año';
  return conMayuscula(cuantoTiempo(dias));
};

/** Cada una por su día; si hay otra del mismo, también la hora: «26 de diciembre, 14:05». */
export function lasEvaluacionesPorSuDia<E extends { readonly id: string; readonly dia: string; readonly instante: string }>(todas: readonly E[], hoy: string, zona: string): { readonly id: string; readonly dice: string }[] {
  const hora = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zona });
  return todas.map((e) => ({ id: e.id, dice: `${elDiaLargo(e.dia, hoy)}${todas.some((x) => x.id !== e.id && x.dia === e.dia) ? `, ${hora.format(new Date(e.instante))}` : ''}` }));
}
