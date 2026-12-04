/**
 * DL-209 · El registro diario de la persona (pedido de Dirección del 2026-12-02): «tres datos diarios, si la persona lo
 * quiere cargar: pasos diarios, peso y horas de sueño. Si la persona quiere los carga diariamente, y cuando los carga le
 * sirven». La lógica que comparten la API, la APK y el website: los límites, cómo se lee lo que se escribe con el teclado,
 * cómo se muestra cada dato y los días de la tabla. Los contratos están en `contratos-registro-diario.ts` (familia DIA).
 *
 * Lo que cuida:
 * - **Es de la persona, no de un área**: lo carga ella, cuando quiere, y cada dato es optativo. Nada es obligatorio ni
 *   tiene meta: se muestra el dato, sin calificarlo (nada de «poco», «bien», rachas ni porcentajes).
 * - **Declarado por la persona** (SELF_REPORTED): el peso es el de su balanza, distinto del peso de una toma de
 *   Antropometría, que sigue siendo el que usa Nutrición para los g/kg.
 * - **Un faltante no es un cero**: un día sin pasos es un hueco, no «0 pasos». Cero pasos es un dato si lo escribe.
 * - **Las horas de sueño de un día** son las de la noche anterior a ese día (la que termina esa mañana).
 * - **La nota para el profesional** (DL-225): un texto libre y optativo del día, que BE guarda y muestra sin calificarlo.
 */
import { sumarDias as fechaMasDias } from './planificacion-del-plan';

/** Los límites de cada dato, los mismos en la base (CHECK), en la API (zod) y en el teclado de la app. */
export const LIMITES_DEL_REGISTRO_DIARIO = {
  pasos: { minimo: 0, maximo: 100_000 },
  /** En kg, con hasta dos decimales (el de la balanza de casa). */
  pesoKg: { minimo: 20, maximo: 400, paso: 0.01 },
  /** En horas, en cuartos de hora: 7,5 son 7 h 30 min. */
  horasDeSueno: { minimo: 0, maximo: 24, paso: 0.25 },
} as const;

/** Los días que la persona ve de lo suyo (API-DIA-01): hoy y los 13 anteriores. */
export const DIAS_DEL_REGISTRO_DIARIO = 14;
/** Hasta cuántos días antes de hoy se puede cargar o corregir un día (API-DIA-02): un mes. El futuro, nunca. */
export const DIAS_HACIA_ATRAS_DEL_REGISTRO_DIARIO = 30;
/** Cuántos días lee el profesional por pedido, como mucho (API-DIA-03): un año. */
export const DIAS_MAXIMOS_DEL_REGISTRO_DIARIO = 366;

export type DatoDelRegistroDiario = 'pasos' | 'peso' | 'sueno';
export const DATOS_DEL_REGISTRO_DIARIO: readonly DatoDelRegistroDiario[] = ['pasos', 'peso', 'sueno'];

/** Lo vigente de un día: cada dato o `null` si no lo cargó (o lo quitó). */
export interface ValoresDelDia {
  readonly steps: number | null;
  readonly weightKg: number | null;
  readonly sleepHours: number | null;
}

const CAMPO: Readonly<Record<DatoDelRegistroDiario, keyof ValoresDelDia>> = { pasos: 'steps', peso: 'weightKg', sueno: 'sleepHours' };
export const valorDelDato = (dia: ValoresDelDia | null, dato: DatoDelRegistroDiario): number | null => (dia ? dia[CAMPO[dato]] : null);

// ─── Los límites, para la API y la app ──────────────────────────────────────────────────────────────

const enPasos = (x: number, paso: number): boolean => Math.abs(Math.round(x / paso) * paso - x) < 1e-9;

export function pasosValidos(n: number): boolean {
  const l = LIMITES_DEL_REGISTRO_DIARIO.pasos;
  return Number.isInteger(n) && n >= l.minimo && n <= l.maximo;
}

export function pesoValido(kg: number): boolean {
  const l = LIMITES_DEL_REGISTRO_DIARIO.pesoKg;
  return Number.isFinite(kg) && kg >= l.minimo && kg <= l.maximo && enPasos(kg, l.paso);
}

export function suenoValido(h: number): boolean {
  const l = LIMITES_DEL_REGISTRO_DIARIO.horasDeSueno;
  return Number.isFinite(h) && h >= l.minimo && h <= l.maximo && enPasos(h, l.paso);
}

/**
 * Si un día no tiene ningún dato: no se dibuja ni se cuenta (lo vigente puede quedar vacío si la persona lo quitó todo).
 * DL-225: la nota para el profesional también es algo del día; un día con solo la nota no está vacío.
 */
export const diaVacio = (d: ValoresDelDia & { readonly note?: string | null }): boolean => d.steps === null && d.weightKg === null && d.sleepHours === null && (d.note ?? null) === null;

/** Si dos estados del día dicen lo mismo: guardar lo mismo no agrega una versión. */
export const mismosValores = (a: ValoresDelDia, b: ValoresDelDia): boolean => a.steps === b.steps && a.weightKg === b.weightKg && a.sleepHours === b.sleepHours;

// ─── Lo que se escribe con el teclado numérico ──────────────────────────────────────────────────────

export type LecturaDelTeclado = { readonly ok: true; readonly valor: number | null } | { readonly ok: false; readonly motivo: string };

/** Un número escrito a la manera de acá: coma o punto decimal; los puntos de miles en los pasos («8.432»). */
function numeroEscrito(texto: string, conDecimales: boolean): number | null {
  const t = texto.trim().replace(/\s+/g, '');
  if (!conDecimales) {
    if (!/^\d{1,3}(\.\d{3})+$|^\d+$/.test(t)) return null;
    return Number(t.replace(/\./g, ''));
  }
  if (!/^\d+([.,]\d+)?$/.test(t)) return null;
  return Number(t.replace(',', '.'));
}

/** Los pasos: un entero de 0 a 100.000. Vacío es «sin dato». */
export function leerPasos(texto: string): LecturaDelTeclado {
  if (texto.trim() === '') return { ok: true, valor: null };
  const n = numeroEscrito(texto, false);
  if (n === null || !pasosValidos(n)) return { ok: false, motivo: COPY_REGISTRO_DIARIO.motivoPasos };
  return { ok: true, valor: n };
}

/** El peso: en kg, de 20 a 400, con hasta dos decimales. Vacío es «sin dato». */
export function leerPeso(texto: string): LecturaDelTeclado {
  if (texto.trim() === '') return { ok: true, valor: null };
  const n = numeroEscrito(texto, true);
  if (n === null || !pesoValido(n)) return { ok: false, motivo: COPY_REGISTRO_DIARIO.motivoPeso };
  return { ok: true, valor: n };
}

/** Las horas de sueño: de 0 a 24, en cuartos de hora («7,5» o «7:30»). Vacío es «sin dato». */
export function leerHorasDeSueno(texto: string): LecturaDelTeclado {
  const t = texto.trim();
  if (t === '') return { ok: true, valor: null };
  const conMinutos = /^(\d{1,2}):(\d{2})$/.exec(t);
  const n = conMinutos ? Number(conMinutos[1]) + Number(conMinutos[2]) / 60 : numeroEscrito(t, true);
  if (n === null || (conMinutos && Number(conMinutos[2]) >= 60) || !suenoValido(n)) return { ok: false, motivo: COPY_REGISTRO_DIARIO.motivoSueno };
  return { ok: true, valor: n };
}

export function leerDato(dato: DatoDelRegistroDiario, texto: string): LecturaDelTeclado {
  return dato === 'pasos' ? leerPasos(texto) : dato === 'peso' ? leerPeso(texto) : leerHorasDeSueno(texto);
}

// ─── Cómo se muestra cada dato ──────────────────────────────────────────────────────────────────────

const conComa = (n: number, decimales: number): string => n.toFixed(decimales).replace(/\.?0+$/, '').replace('.', ',');

/** «8.432»: con el punto de miles de acá, sin depender del idioma del teléfono. */
export function textoDePasos(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** «72,4 kg»: hasta dos decimales, sin ceros de más. */
export const textoDePeso = (kg: number): string => `${conComa(kg, 2)} kg`;

/** «7 h 30 min», «8 h», «45 min». */
export function textoDeSueno(horas: number): string {
  const minutosTotales = Math.round(horas * 60);
  const h = Math.floor(minutosTotales / 60);
  const m = minutosTotales % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** El dato como se lee en pantalla, con su unidad. */
export function textoDelDato(dato: DatoDelRegistroDiario, valor: number): string {
  return dato === 'pasos' ? textoDePasos(valor) : dato === 'peso' ? textoDePeso(valor) : textoDeSueno(valor);
}

/** El dato como vuelve al campo para corregirlo: «8432», «72,4», «7,5». */
export function textoParaEditar(dato: DatoDelRegistroDiario, valor: number | null): string {
  if (valor === null) return '';
  return dato === 'pasos' ? String(valor) : conComa(valor, 2);
}

// ─── Los días ───────────────────────────────────────────────────────────────────────────────────────

/** Los últimos `n` días civiles hasta `hoy` (incluido), del más nuevo al más viejo. */
export function ultimosDiasCiviles(hoy: string, n: number = DIAS_DEL_REGISTRO_DIARIO): string[] {
  return Array.from({ length: n }, (_, i) => fechaMasDias(hoy, -i));
}

/** Si un día se puede cargar o corregir hoy: no en el futuro, y hasta `DIAS_HACIA_ATRAS_DEL_REGISTRO_DIARIO` días antes. */
export function diaCargable(fecha: string, hoy: string): boolean {
  return fecha <= hoy && fecha >= fechaMasDias(hoy, -DIAS_HACIA_ATRAS_DEL_REGISTRO_DIARIO);
}

export interface FilaDelRegistroDiario<D extends ValoresDelDia & { readonly date: string } = ValoresDelDia & { readonly date: string }> {
  readonly fecha: string;
  /** Lo vigente de ese día, o `null` si no cargó nada: el día está y dice «sin dato», no cero. */
  readonly dia: D | null;
}

/** Las filas de la tabla de los últimos días: una por día, del más nuevo al más viejo, con o sin lo cargado. */
export function filasDelRegistroDiario<D extends ValoresDelDia & { readonly date: string }>(hoy: string, dias: readonly D[], n: number = DIAS_DEL_REGISTRO_DIARIO): FilaDelRegistroDiario<D>[] {
  const porFecha = new Map(dias.map((d) => [d.date, d] as const));
  return ultimosDiasCiviles(hoy, n).map((fecha) => {
    const dia = porFecha.get(fecha) ?? null;
    return { fecha, dia: dia && !diaVacio(dia) ? dia : null };
  });
}

/** Los puntos de un dato en el tiempo: solo los días que lo tienen, en orden de fecha. Un día sin el dato es un hueco. */
export function puntosDelDato(dias: readonly (ValoresDelDia & { readonly date: string })[], dato: DatoDelRegistroDiario): { readonly fecha: string; readonly valor: number }[] {
  return dias
    .flatMap((d) => {
      const valor = valorDelDato(d, dato);
      return valor === null ? [] : [{ fecha: d.date, valor }];
    })
    .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
}

/**
 * El cuerpo para guardar un dato del día sin tocar los otros dos: lo vigente que se vio, con ese dato cambiado (o quitado,
 * con `null`). La versión que se vio va como `expectedVersion`: si entró otra en el medio, la API responde 409.
 */
export function cuerpoParaGuardarElDato(
  vigente: (ValoresDelDia & { readonly version: string }) | null,
  dato: DatoDelRegistroDiario,
  valor: number | null,
): ValoresDelDia & { readonly expectedVersion: string | null } {
  const base: ValoresDelDia = vigente ? { steps: vigente.steps, weightKg: vigente.weightKg, sleepHours: vigente.sleepHours } : { steps: null, weightKg: null, sleepHours: null };
  return { expectedVersion: vigente?.version ?? null, ...base, [CAMPO[dato]]: valor };
}

// ─── La nota para el profesional (DL-225) ───────────────────────────────────────────────────────────

/**
 * DL-225 (pedido de Dirección del 2026-12-04): «algún mensajito del día» para sus profesionales, fuera de todo contexto
 * (no es la observación de una comida ni la nota de una sesión). Texto libre, optativo, uno por día: corregirlo reemplaza
 * el del día (una versión nueva, como los otros datos) y borrarlo lo deja en `null`. BE no lo califica ni lo analiza: lo
 * guarda y lo muestra tal cual, limpio de lo que no se ve (`normalizarNotaDelDia`).
 *
 * El largo se cuenta como lo cuentan el campo de la app (`maxLength`) y el contrato (zod `max`): en unidades de texto de
 * JavaScript. Un emoji puede contar dos; la base, que cuenta caracteres, nunca ve más de 500.
 */
export const LARGO_MAXIMO_DE_LA_NOTA_DEL_DIA = 500;

/**
 * La nota como se guarda: los saltos de línea de cualquier teléfono como `\n`, el tabulador como espacio, sin caracteres
 * de control, sin espacios al final de cada renglón, a lo sumo un renglón en blanco seguido y sin blancos al principio ni
 * al final. Vacía o solo blancos es «sin nota»: `null`, nunca `""`.
 */
export function normalizarNotaDelDia(texto: string | null | undefined): string | null {
  if (texto === null || texto === undefined) return null;
  const limpio = texto
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[^\P{Cc}\n]/gu, '')
    // Auditoría del 4/12: tampoco los invisibles que esconden o dan vuelta el texto (el espacio de ancho cero, la marca de
    // orden de bytes, la unión de palabras y los controles de dirección). La unión de ancho cero queda: arma emojis.
    .replace(/[​⁠﻿‪-‮⁦-⁩]/g, '')
    .replace(/[^\S\n]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  // Lo que no tiene ningún carácter que se vea no es una nota.
  return limpio === '' || !/[^\s\p{Cf}]/u.test(limpio) ? null : limpio;
}

/** Si una nota entra: con algo escrito y hasta `LARGO_MAXIMO_DE_LA_NOTA_DEL_DIA`, ya limpia. */
export function notaDelDiaValida(texto: string): boolean {
  const nota = normalizarNotaDelDia(texto);
  return nota !== null && nota.length <= LARGO_MAXIMO_DE_LA_NOTA_DEL_DIA;
}

/**
 * El cuerpo para guardar (o borrar, con un texto vacío) la nota de un día sin tocar los tres datos: lo vigente que se vio,
 * con la nota nueva. La versión que se vio va como `expectedVersion`, como en `cuerpoParaGuardarElDato`.
 */
export function cuerpoParaGuardarLaNota(
  vigente: (ValoresDelDia & { readonly version: string }) | null,
  texto: string,
): ValoresDelDia & { readonly expectedVersion: string | null; readonly note: string | null } {
  const base: ValoresDelDia = vigente ? { steps: vigente.steps, weightKg: vigente.weightKg, sleepHours: vigente.sleepHours } : { steps: null, weightKg: null, sleepHours: null };
  return { expectedVersion: vigente?.version ?? null, ...base, note: normalizarNotaDelDia(texto) };
}

// ─── Los textos (voseo, sin calificar) ──────────────────────────────────────────────────────────────

export const COPY_REGISTRO_DIARIO = {
  hoy: 'Hoy',
  pasos: 'Pasos',
  peso: 'Peso',
  sueno: 'Sueño',
  cargar: 'Cargar',
  sinDato: 'Sin dato',
  unidadPasos: 'pasos',
  /** La línea que dice quién lo ve, debajo de los tres datos. */
  quienLoVe: 'Lo ven tus profesionales si compartís tus hábitos.',
  quienLoVeCompartido: 'Lo ven los profesionales con los que compartís tus hábitos.',
  verLosUltimosDias: 'Tus últimos 14 días',
  tusUltimosDias: 'Tus últimos 14 días',
  tusUltimosDiasPista: 'Lo que cargaste cada día. Tocá un dato para cargarlo o corregirlo.',
  ningunDato: 'Todavía no cargaste ningún día. Cuando quieras, desde Inicio.',
  // El campo de cada dato
  pistaPasos: 'Los pasos de ese día, de 0 a 100.000.',
  pistaPeso: 'El de tu balanza, en kg. No cambia las mediciones de tu profesional.',
  pistaSueno: 'Lo que dormiste la noche anterior, en horas: 7,5 son 7 h 30 min.',
  motivoPasos: 'Escribí un número entero de 0 a 100.000.',
  motivoPeso: 'Escribí el peso en kg, de 20 a 400 (por ejemplo, 72,4).',
  motivoSueno: 'Escribí las horas de 0 a 24, en cuartos de hora (por ejemplo, 7,5 o 7:30).',
  guardar: 'Guardar',
  cancelar: 'Cancelar',
  quitar: 'Quitar el dato',
  guardando: 'Guardando…',
  noSeGuardo: 'No se pudo guardar. Probá de nuevo.',
  cambioEnOtroLado: 'Ese día cambió en otro teléfono: ya ves lo último. Volvé a cargarlo si hace falta.',
  necesitaA3: 'Para cargar tus datos del día, primero aceptá el tratamiento de tus datos de salud.',
  /** Para el lector de pantalla: el dato con su nombre, o que falta. */
  paraLeer: (nombre: string, texto: string | null): string => (texto === null ? `${nombre}: sin dato. Tocá para cargarlo.` : `${nombre}: ${texto}. Tocá para corregirlo.`),
  tituloDelCampo: (nombre: string, fecha: string): string => `${nombre} · ${fecha}`,
  // El website
  declaradoPorLaPersona: 'Declarado por la persona',
  pesoDeclarado: 'Peso declarado',
  // DL-225 · la nota para el profesional
  nota: 'Nota para tu profesional',
  notaPista: 'Algo que le quieras contar de tu día. La lee tal cual: BE no la califica ni la analiza.',
  notaEscribir: 'Escribir una nota',
  notaSinNota: 'Sin nota',
  notaBorrar: 'Borrar la nota',
  /** Quién la ve: la misma regla que los otros datos del día, dicha para un mensaje. */
  notaQuienLaVe: 'Hoy no la ve ningún profesional: la ven los que reciben tus hábitos, si los compartís.',
  notaQuienLaVeCompartido: 'La ven los profesionales con los que compartís tus hábitos.',
  notaContador: (largo: number): string => `${largo} de ${LARGO_MAXIMO_DE_LA_NOTA_DEL_DIA}`,
  notaParaLeer: (texto: string | null): string => (texto === null ? 'Nota para tu profesional: sin nota. Tocá para escribirla.' : `Nota para tu profesional: ${texto}. Tocá para corregirla.`),
  /** En «Tus últimos 14 días», el día que tiene nota. */
  conNota: 'Con nota',
  // El website
  notasDelDia: 'Notas del día',
  notasDelDiaPista: 'Lo que escribió para sus profesionales, tal cual. Una por día; si la corrigió, la última.',
} as const;
