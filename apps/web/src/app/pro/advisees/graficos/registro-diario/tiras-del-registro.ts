/**
 * El registro diario de la persona en la ficha del profesional (propuesta de datos diarios del 2026-12-02, aprobada en su
 * dirección): tres tiras finas (pasos, sueño y peso declarado) sobre el mismo tiempo que las etapas del plan y las tomas,
 * con lo vigente de cada día que trae API-DIA-03 (hasta 366 días por lectura). Y el peso de la balanza frente al de la
 * toma: dos carriles con la misma escala, nunca unidos (`peso-de-dos-fuentes.ts`).
 *
 * Reglas (DL-209):
 * - **Un faltante no es un cero.** Un día sin el dato queda en blanco; un cero cargado es una raya en la base.
 * - **Cada promedio cuenta solo los días con dato**, y lo dice («49 días con dato»). Los pasos de hoy pueden estar a medio
 *   cargar: quedan fuera del promedio. Nada es una meta: no hay cifra de referencia, rachas ni colores de juicio.
 * - **Coincidir no es causar.** Las tiras van sobre el mismo tiempo que el plan para ubicarlas; ningún texto relaciona
 *   un cambio con otro.
 *
 * Es puro: lo prueba `apps/web/test/evolucion-y-registro-diario.test.mjs`.
 */
import { diaSiguiente, diasEntreFechas, numero, type DiaDelRegistroLeido } from '@be/domain';

export type DatoDeLaTira = 'pasos' | 'sueno';

export interface DiaDeLaTira {
  readonly fecha: string;
  /** `null`: ese día no lo cargó (un hueco, no un cero). */
  readonly valor: number | null;
}

export interface TiraDelRegistro {
  readonly dato: DatoDeLaTira;
  readonly nombre: string;
  readonly unidad: string;
  /** Cada día del período, del más viejo al más nuevo. */
  readonly dias: readonly DiaDeLaTira[];
  readonly conDato: number;
  /** La media de los días con dato (sin los pasos de hoy); `null` sin ninguno. */
  readonly promedio: number | null;
  /** El tope de las barras: el mayor valor del período (las barras arrancan en cero). */
  readonly maximo: number;
  /** Si hoy tiene pasos cargados y quedaron fuera del promedio. */
  readonly sinHoyEnElPromedio: boolean;
}

const CAMPO: Readonly<Record<DatoDeLaTira, 'steps' | 'sleepHours'>> = { pasos: 'steps', sueno: 'sleepHours' };
const NOMBRE: Readonly<Record<DatoDeLaTira, string>> = { pasos: 'Pasos', sueno: 'Sueño' };
const UNIDAD: Readonly<Record<DatoDeLaTira, string>> = { pasos: 'pasos', sueno: 'h' };

/** Los días del período, del primero al último, uno por uno. */
export function diasDelPeriodo(desde: string, hasta: string): string[] {
  if (hasta < desde) return [];
  const dias: string[] = [];
  for (let f = desde; f <= hasta; f = diaSiguiente(f)) dias.push(f);
  return dias;
}

/** La tira de un dato: cada día del período con su valor o su hueco, cuántos tienen dato y el promedio de esos. */
export function tiraDelRegistro(dato: DatoDeLaTira, dias: readonly DiaDelRegistroLeido[], periodo: { readonly desde: string; readonly hasta: string; readonly hoy: string }): TiraDelRegistro {
  const campo = CAMPO[dato];
  const porFecha = new Map<string, number>();
  for (const d of dias) {
    const v = d[campo];
    if (typeof v === 'number' && Number.isFinite(v)) porFecha.set(d.date, v);
  }
  const deLaTira = diasDelPeriodo(periodo.desde, periodo.hasta).map((fecha) => ({ fecha, valor: porFecha.get(fecha) ?? null }));
  const conValor = deLaTira.filter((d): d is { fecha: string; valor: number } => d.valor !== null);
  const sinHoy = dato === 'pasos' && conValor.some((d) => d.fecha === periodo.hoy);
  const paraElPromedio = sinHoy ? conValor.filter((d) => d.fecha !== periodo.hoy) : conValor;
  return {
    dato,
    nombre: NOMBRE[dato],
    unidad: UNIDAD[dato],
    dias: deLaTira,
    conDato: conValor.length,
    promedio: paraElPromedio.length === 0 ? null : paraElPromedio.reduce((s, d) => s + d.valor, 0) / paraElPromedio.length,
    maximo: conValor.reduce((m, d) => Math.max(m, d.valor), 0),
    sinHoyEnElPromedio: sinHoy,
  };
}

/** Las horas en horas y minutos: 7,25 → «7 h 15»; 8 → «8 h». */
export function horasYMinutos(horas: number): string {
  const minutos = Math.round(horas * 60);
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

/** Un valor de la tira como se escribe: los pasos enteros con su punto de miles; el sueño en horas y minutos. */
export const valorDeLaTira = (dato: DatoDeLaTira, valor: number): string => (dato === 'pasos' ? numero(Math.round(valor)) : horasYMinutos(valor));

/** «49 días con dato», «1 noche con dato»: el sueño se cuenta por noches. */
export function textoDeLosDiasConDato(t: Pick<TiraDelRegistro, 'dato' | 'conDato'>): string {
  const [uno, varios] = t.dato === 'sueno' ? ['noche', 'noches'] : ['día', 'días'];
  return `${numero(t.conDato)} ${t.conDato === 1 ? uno : varios} con dato`;
}

/**
 * Lo que lee el lector de pantalla de una tira: «Pasos: 49 días con dato de 56. Promedio de esos días, 7.335. Los otros 7
 * quedan en blanco: no son cero.». Sin dato en todo el período, lo dice.
 */
export function lecturaDeLaTira(t: TiraDelRegistro): string {
  const total = t.dias.length;
  if (t.conDato === 0) return `${t.nombre}: ningún día con dato en el período.`;
  const sin = total - t.conDato;
  const promedio = t.promedio === null ? '' : ` Promedio de esos días${t.sinHoyEnElPromedio ? ', sin hoy, que puede estar a medio cargar' : ''}: ${valorDeLaTira(t.dato, t.promedio)}.`;
  const huecos = sin === 0 ? '' : ` ${sin === 1 ? 'El otro queda' : `Los otros ${numero(sin)} quedan`} en blanco: no ${sin === 1 ? 'es' : 'son'} cero.`;
  return `${t.nombre}: ${textoDeLosDiasConDato(t)} de ${numero(total)}.${promedio}${huecos}`;
}

/** Cuántos días tiene el período: para la línea de arriba de la banda. */
export const diasDelTramo = (desde: string, hasta: string): number => (hasta < desde ? 0 : diasEntreFechas(desde, hasta) + 1);

// ─── Las notas del día (DL-225) ─────────────────────────────────────────────────────────────────────

export interface NotaDelDiaEnLaFicha {
  readonly fecha: string;
  /** Tal cual la escribió la persona (ya limpia por la API): BE no la califica ni la resume. */
  readonly texto: string;
}

/**
 * Las notas que la persona escribió para sus profesionales en el período, del día más nuevo al más viejo: una por día (la
 * vigente). Un día sin nota no aparece; un texto vacío no es una nota.
 */
export function notasDelPeriodo(dias: readonly { readonly date: string; readonly note?: string | null }[], periodo: { readonly desde: string; readonly hasta: string }): NotaDelDiaEnLaFicha[] {
  return dias
    .flatMap((d) => (d.note && d.note.trim() !== '' && d.date >= periodo.desde && d.date <= periodo.hasta ? [{ fecha: d.date, texto: d.note }] : []))
    .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
}