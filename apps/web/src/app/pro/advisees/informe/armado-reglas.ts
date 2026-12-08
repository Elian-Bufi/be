/**
 * El armado web del informe de revisión (DL-236, RF-INF-02, 05, 06, 10, 12 y 14; CA-01 a CA-03), sin React, para probarlo
 * solo. El modelo es el del dominio (`informe-de-revision.ts`): acá van las reglas de la pantalla.
 * - **Nada viene marcado** (CA-01, UX-1): el botón dice cuántos gráficos se eligieron.
 * - **Señales** (RF-INF-06): se guardan fechas, nunca píxeles. Un arrastre se ajusta a días enteros; con el teclado, las
 *   flechas mueven un borde de a un día (Mayús, el de la izquierda) y nunca salen del período ni se cruzan.
 * - **Lo que falta para registrar** (CA-03): los problemas del dominio en modo REGISTRO, más la decisión, cada uno con el
 *   lugar al que se lleva.
 */
import { LARGO_DE_LA_EXPLICACION_DEL_HALLAZGO, LARGO_DEL_TITULO_DEL_HALLAZGO, problemasDelInforme, type DecisionDelBorrador, type InformeDeRevision, type Senal } from '@be/domain';

export interface Periodo {
  readonly start: string;
  readonly end: string;
}

// ─── Los días ───────────────────────────────────────────────────────────────────────────────────

const aMs = (f: string): number => Date.parse(`${f}T12:00:00Z`);
export const sumarDias = (f: string, n: number): string => new Date(aMs(f) + n * 86_400_000).toISOString().slice(0, 10);
export const diasEntre = (desde: string, hasta: string): number => Math.round((aMs(hasta) - aMs(desde)) / 86_400_000);
export const diasDelPeriodo = (p: Periodo): number => diasEntre(p.start, p.end) + 1;

/** El día de una posición horizontal (de 0 a `ancho`), en días enteros: cada día ocupa su franja. */
export function diaEnLaPosicion(x: number, ancho: number, p: Periodo): string {
  const dias = diasDelPeriodo(p);
  const i = Math.min(dias - 1, Math.max(0, Math.floor((x / Math.max(1, ancho)) * dias)));
  return sumarDias(p.start, i);
}

/** Un tramo a partir de un arrastre, en cualquier sentido, dentro del período. */
export function tramoDelArrastre(x0: number, x1: number, ancho: number, p: Periodo): { readonly start: string; readonly end: string } {
  return { start: diaEnLaPosicion(Math.min(x0, x1), ancho, p), end: diaEnLaPosicion(Math.max(x0, x1), ancho, p) };
}

/** Dónde se dibuja un tramo sobre el eje, en porcentajes del ancho (izquierda y ancho). */
export function lugarDelTramo(start: string, end: string, p: Periodo): { readonly izquierda: number; readonly ancho: number } {
  const dias = diasDelPeriodo(p);
  const i = Math.max(0, diasEntre(p.start, start));
  const f = Math.min(dias - 1, diasEntre(p.start, end));
  return { izquierda: (i / dias) * 100, ancho: ((f - i + 1) / dias) * 100 };
}

/** El día de una señal de punto sobre el eje (solo un punto de un día se dibuja en un gráfico). */
export const diaDelPunto = (s: Senal): string | null => (s.kind === 'POINT' && s.at.kind === 'DAY' ? s.at.date : null);

/**
 * Con el teclado (RNF-INF-01): las flechas mueven un borde de a un día, sin salir del período y sin cruzar el otro. En un
 * tramo, `borde` dice cuál; en un punto de un día, se mueve el punto.
 */
export function moverBorde(s: Senal, borde: 'start' | 'end', dias: number, p: Periodo): Senal {
  const dentro = (f: string) => (f < p.start ? p.start : f > p.end ? p.end : f);
  if (s.kind === 'POINT') return s.at.kind === 'DAY' ? { ...s, at: { kind: 'DAY', date: dentro(sumarDias(s.at.date, dias)) } } : s;
  if (borde === 'start') {
    const d = dentro(sumarDias(s.start, dias));
    return { ...s, start: d > s.end ? s.end : d };
  }
  const h = dentro(sumarDias(s.end, dias));
  return { ...s, end: h < s.start ? s.start : h };
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const enPalabras = (f: string) => ({ dia: Number(f.slice(8, 10)), mes: MESES[Number(f.slice(5, 7)) - 1] ?? '' });

/** «del 27 al 30 de noviembre», «del 30 de noviembre al 2 de diciembre», «el 4 de diciembre». */
export function fechasEnPalabras(start: string, end: string): string {
  const a = enPalabras(start);
  const b = enPalabras(end);
  if (start === end) return `el ${a.dia} de ${a.mes}`;
  return a.mes === b.mes ? `del ${a.dia} al ${b.dia} de ${b.mes}` : `del ${a.dia} de ${a.mes} al ${b.dia} de ${b.mes}`;
}

/** Lo que dice el lector (Señalar): «Señal B, del 27 al 30 de noviembre, en los 3 gráficos, Almuerzos del plan». */
export function anuncioDeLaSenal(s: Senal, letra: string, graficos = 1): string {
  const cuando = s.kind === 'RANGE' ? fechasEnPalabras(s.start, s.end) : s.at.kind === 'DAY' ? fechasEnPalabras(s.at.date, s.at.date) : s.at.kind === 'TAKE' ? 'en la toma' : 'en la sesión';
  return [`Señal ${letra}`, cuando, ...(graficos > 1 ? [`en los ${graficos} gráficos`] : []), ...(s.label ? [s.label] : [])].join(', ');
}

/** Un tramo nuevo, para crearlo con el teclado: los últimos 3 días del período (o el período, si es más corto). */
export const tramoInicial = (p: Periodo): Senal => ({ kind: 'RANGE', start: diasDelPeriodo(p) > 3 ? sumarDias(p.end, -2) : p.start, end: p.end, label: null });
export const puntoInicial = (p: Periodo): Senal => ({ kind: 'POINT', at: { kind: 'DAY', date: p.end }, label: null });

// ─── El orden ───────────────────────────────────────────────────────────────────────────────────

/** Mueve un elemento de `desde` a `hasta` (el arrastre o las flechas); fuera de rango, la lista queda igual. */
export function mover<T>(lista: readonly T[], desde: number, hasta: number): T[] {
  if (desde < 0 || desde >= lista.length || hasta < 0 || hasta >= lista.length || desde === hasta) return [...lista];
  const copia = [...lista];
  const [x] = copia.splice(desde, 1);
  copia.splice(hasta, 0, x as T);
  return copia;
}

// ─── Empezar ────────────────────────────────────────────────────────────────────────────────────

/** CA-01: el botón de empezar dice cuántos gráficos se eligieron; sin ninguno, «Empezar en blanco». */
export const textoDeEmpezar = (elegidos: number): string => (elegidos === 0 ? 'Empezar en blanco' : elegidos === 1 ? 'Empezar con 1 gráfico' : `Empezar con ${elegidos} gráficos`);

// ─── Lo que falta para registrar ────────────────────────────────────────────────────────────────

export interface LoQueFalta {
  /** El `id` del lugar al que se lleva. */
  readonly lugar: string;
  readonly texto: string;
}

const SIN_FECHA: readonly string[] = ['FINALIZE'];

/**
 * CA-03: lo que falta para registrar, en orden. Los hallazgos, con la regla del dominio (`problemasDelInforme` en modo
 * REGISTRO); la decisión, con la de la revisión de hoy (resultado, por qué, qué cambia y, salvo al finalizar, la fecha).
 */
export function loQueFaltaParaRegistrar(informe: InformeDeRevision, decision: DecisionDelBorrador | null): LoQueFalta[] {
  const falta: LoQueFalta[] = [];
  for (const p of problemasDelInforme(informe, 'REGISTRO', { prefijo: 'report' })) {
    const m = /^report\.findings\[(\d+)\]\.(title|explanation|evidence)/.exec(p.path);
    if (!m) {
      if (p.path === 'report.findings') falta.push({ lugar: 'informe-hallazgos', texto: 'Sumá al menos un hallazgo.' });
      continue;
    }
    const n = Number(m[1]) + 1;
    const campo = m[2];
    const texto = campo === 'title' ? `Falta el título del hallazgo ${n}.` : campo === 'explanation' ? `Falta la explicación del hallazgo ${n}.` : `El hallazgo ${n} no tiene evidencia.`;
    if (!falta.some((f) => f.texto === texto)) falta.push({ lugar: `hallazgo-${n}-${campo === 'title' ? 'titulo' : campo === 'explanation' ? 'explicacion' : 'evidencia'}`, texto });
  }
  informe.findings.forEach((h, i) => {
    if (h.title.length > LARGO_DEL_TITULO_DEL_HALLAZGO) falta.push({ lugar: `hallazgo-${i + 1}-titulo`, texto: `El título del hallazgo ${i + 1} pasa de ${LARGO_DEL_TITULO_DEL_HALLAZGO} caracteres.` });
    if (h.explanation.length > LARGO_DE_LA_EXPLICACION_DEL_HALLAZGO) falta.push({ lugar: `hallazgo-${i + 1}-explicacion`, texto: `La explicación del hallazgo ${i + 1} pasa de ${LARGO_DE_LA_EXPLICACION_DEL_HALLAZGO} caracteres.` });
  });
  if (!decision?.result) falta.push({ lugar: 'informe-resultado', texto: 'Elegí el resultado de la revisión.' });
  if (!decision?.rationale.trim()) falta.push({ lugar: 'informe-por-que', texto: 'Falta el porqué de la decisión.' });
  if (!decision?.nextAction.description.trim()) falta.push({ lugar: 'informe-que-cambia', texto: 'Falta qué cambia.' });
  if (decision?.result && !SIN_FECHA.includes(decision.result) && !decision.nextAction.nextReviewAt) falta.push({ lugar: 'informe-proxima', texto: 'Falta la fecha de la próxima revisión.' });
  return falta;
}

const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** «Para registrar falta 1 cosa: la explicación del hallazgo 3.» o «Todo listo para registrar…». */
export function resumenDeLoQueFalta(falta: readonly LoQueFalta[], hallazgos: number): string {
  if (falta.length === 0) return `Todo listo para registrar: ${hallazgos === 1 ? '1 hallazgo' : `${hallazgos} hallazgos`} con explicación y la decisión completa.`;
  return falta.length === 1 ? `Para registrar falta 1 cosa: ${minuscula(falta[0]!.texto.replace(/^Falta /, ''))}` : `Para registrar faltan ${falta.length} cosas.`;
}

// ─── Deshacer ───────────────────────────────────────────────────────────────────────────────────

/** UX-6: lo último que se hizo se puede deshacer por 10 s. */
export const SEGUNDOS_PARA_DESHACER = 10;

/** RN-INF-02: con gráficos de áreas distintas, la pista de que coincidir no es causar. */
export const PISTA_DE_AREAS_CRUZADAS = 'Estos gráficos son de dos áreas. Coinciden en el tiempo: contá qué creés que pasó, sin afirmar que una cosa causó la otra.';
export const cruzaAreas = (areas: readonly (string | null)[]): boolean => new Set(areas.filter((a): a is string => a !== null)).size > 1;
