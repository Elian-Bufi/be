/**
 * El armado web del informe de revisión (DL-236, RF-INF-02, 05, 06, 10, 12 y 14; CA-01 a CA-03), sin React, para probarlo
 * solo. El modelo es el del dominio (`informe-de-revision.ts`): acá van las reglas de la pantalla.
 * - **Nada viene marcado** (CA-01, UX-1): el botón dice cuántos gráficos se eligieron.
 * - **Señales** (RF-INF-06): se guardan fechas, nunca píxeles. Un arrastre se ajusta a días enteros; con el teclado, las
 *   flechas mueven un borde de a un día (Mayús, el de la izquierda) y nunca salen del período ni se cruzan.
 * - **Lo que falta para registrar** (CA-03): los problemas del dominio en modo REGISTRO, más la decisión, cada uno con el
 *   lugar al que se lleva.
 */
import {
  conLetras,
  FAMILIA_DE_METRICA,
  LARGO_DE_LA_EXPLICACION_DEL_HALLAZGO,
  LARGO_DEL_TITULO_DEL_HALLAZGO,
  nombreCortoDeMetrica,
  problemasDelInforme,
  type DecisionDelBorrador,
  type Hallazgo,
  type InformeDeRevision,
  type Senal,
} from '@be/domain';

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

// ─── «Mostrar desde» (DL-244) ──────────────────────────────────────────────────────────────────

/**
 * Cuánto antes de la revisión muestra el gráfico de un hallazgo (pedido de Elián del 14/12: «debería poder verse y marcar
 * lo que pasó previamente»). Siempre termina con la revisión y nunca muestra menos que ella: con una revisión de 5 semanas,
 * «4 semanas» es la revisión entera. Las señales se pueden poner en cualquier día que se ve, también antes de la revisión.
 */
export type Alcance = 'REVISION' | 'CUATRO_SEMANAS' | 'TRES_MESES';
export const ALCANCES: readonly { readonly valor: Alcance; readonly texto: string }[] = [
  { valor: 'REVISION', texto: 'Esta revisión' },
  { valor: 'CUATRO_SEMANAS', texto: '4 semanas' },
  { valor: 'TRES_MESES', texto: '3 meses' },
];
/** Lo que se ve al agregar un gráfico: las 4 semanas que terminan con la revisión (o la revisión, si es más larga). */
export const ALCANCE_POR_OMISION: Alcance = 'CUATRO_SEMANAS';
const DIAS_DEL_ALCANCE: Readonly<Record<Alcance, number>> = { REVISION: 0, CUATRO_SEMANAS: 28, TRES_MESES: 91 };

export function periodoDelAlcance(revision: Periodo, alcance: Alcance): Periodo {
  const dias = DIAS_DEL_ALCANCE[alcance];
  const desde = dias > 0 ? sumarDias(revision.end, -(dias - 1)) : revision.start;
  return { start: desde < revision.start ? desde : revision.start, end: revision.end };
}

/** Los alcances que dan este período (con una revisión larga, más de uno da lo mismo). */
export const alcancesDelPeriodo = (revision: Periodo, p: Periodo): Alcance[] =>
  ALCANCES.map((a) => a.valor).filter((a) => {
    const q = periodoDelAlcance(revision, a);
    return q.start === p.start && q.end === p.end;
  });

/**
 * El hallazgo con otro alcance: el período del gráfico cambia y una señal que queda afuera se recorta al período nuevo (o se
 * quita, si queda entera afuera). Devuelve también las quitadas, para decirlo y poder deshacerlo.
 */
export function conAlcance(h: Hallazgo, revision: Periodo, alcance: Alcance): { readonly hallazgo: Hallazgo; readonly quitadas: number; readonly recortadas: number } {
  if (h.evidence?.kind !== 'CHARTS') return { hallazgo: h, quitadas: 0, recortadas: 0 };
  const p = periodoDelAlcance(revision, alcance);
  let quitadas = 0;
  let recortadas = 0;
  const signals = h.signals.flatMap((s): Senal[] => {
    const afuera = s.kind === 'RANGE' ? s.end < p.start || s.start > p.end : s.at.kind === 'DAY' && (s.at.date < p.start || s.at.date > p.end);
    if (afuera) {
      quitadas++;
      return [];
    }
    if (s.kind === 'RANGE' && (s.start < p.start || s.end > p.end)) {
      recortadas++;
      return [{ ...s, start: s.start < p.start ? p.start : s.start, end: s.end > p.end ? p.end : s.end }];
    }
    return [s];
  });
  return { hallazgo: { ...h, evidence: { ...h.evidence, period: p }, signals }, quitadas, recortadas };
}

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

// ─── La revisión del armado (2026-12-09) ────────────────────────────────────────────────────────

/**
 * Cada hallazgo lleva en la pantalla un identificador propio (`idLocal`), estable al quitar, mover o deshacer: es la `key`
 * de su tarjeta. Así lo que tiene abierto una tarjeta (la confirmación de «Quitar», el modo de señal, el detalle, las
 * tomas) no lo hereda la de al lado. No viaja: `informeParaGuardar` arma el hallazgo campo por campo.
 */
export type ConIdLocal<T> = T & { readonly idLocal?: string };
let ultimoIdLocal = 0;
export const nuevoIdLocal = (): string => `h${++ultimoIdLocal}`;
export const conIdLocal = <T extends object>(h: T): ConIdLocal<T> => ((h as ConIdLocal<T>).idLocal ? (h as ConIdLocal<T>) : { ...h, idLocal: nuevoIdLocal() });
export const idLocalDe = (h: object): string => (h as ConIdLocal<object>).idLocal ?? '';

/**
 * «Deshacer» deshace solo esa acción, sobre lo que hay ahora: no vuelve a una foto de antes (pisaría lo escrito después).
 * - Quitar: el hallazgo vuelve a su lugar (o al final, si ya no hay tantos).
 * - Mover: el hallazgo vuelve a la posición de la que salió.
 * - Quitar una señal o un gráfico de un hallazgo: vuelve a su lugar en ese hallazgo, si sigue estando.
 */
export function reponerEnSuLugar<T>(lista: readonly T[], x: T, posicion: number): T[] {
  const r = [...lista];
  r.splice(Math.max(0, Math.min(posicion, r.length)), 0, x);
  return r;
}
export function devolverALaPosicion<T extends object>(lista: readonly T[], id: string, posicion: number): T[] {
  const desde = lista.findIndex((h) => idLocalDe(h) === id);
  if (desde < 0) return [...lista];
  return mover(lista, desde, Math.max(0, Math.min(posicion, lista.length - 1)));
}

/**
 * El autoguardado, de a uno (API-INF-03 con `expectedVersion`): si se pide guardar mientras otro guardado está en vuelo,
 * no sale un segundo con la misma versión (daba VERSION_CONFLICT y el cartel falso de «cambió en otra pestaña»): queda
 * anotado y sale al terminar el primero, con la versión que devolvió.
 */
export class ColaDeGuardado {
  private enVuelo = false;
  private otraVez = false;
  /** La versión con que sale el próximo guardado (la última que devolvió la API, o la del borrador leído). */
  version: number;
  constructor(version: number) {
    this.version = version;
  }
  /** `true`: mandá ahora, con `version`; `false`: hay uno en vuelo, sale después. */
  pedir(): boolean {
    if (this.enVuelo) {
      this.otraVez = true;
      return false;
    }
    this.enVuelo = true;
    return true;
  }
  /** Terminó el que estaba en vuelo (con la versión nueva, si se guardó). `true`: mandá el que quedó anotado. */
  terminar(versionNueva: number | null): boolean {
    if (versionNueva !== null) this.version = versionNueva;
    this.enVuelo = false;
    const otra = this.otraVez;
    this.otraVez = false;
    return otra;
  }
  get ocupada(): boolean {
    return this.enVuelo;
  }
}

/** Un guardado que falló se reintenta solo: a los 5 s y después cada 15 s, sin esperar el próximo cambio. */
export const esperaDelReintento = (intento: number): number => (intento === 0 ? 5_000 : 15_000);

/**
 * La figura con otra toma (RF-INF-07): «La toma» y «Frente a» nunca son la misma (si coinciden, «Frente a» pasa a otra),
 * y los puntos sobre la toma pasan a la toma nueva; uno sobre un sitio que la toma nueva no mide se quita.
 */
export function figuraConOtraToma(
  evidencia: { readonly currentTakeId: string; readonly comparedTakeId: string; readonly measures: readonly string[] },
  senales: readonly Senal[],
  tomas: readonly { readonly id: string; readonly metricas: readonly string[] }[],
  nueva: string,
): { readonly currentTakeId: string; readonly comparedTakeId: string; readonly senales: Senal[] } {
  // Si «Frente a» era la toma elegida ahora, pasa a la que estaba en «La toma» (se dan vuelta) o, si no, a otra.
  const comparada =
    evidencia.comparedTakeId !== nueva ? evidencia.comparedTakeId : evidencia.currentTakeId !== nueva ? evidencia.currentTakeId : (tomas.find((t) => t.id !== nueva)?.id ?? evidencia.comparedTakeId);
  const mide = new Set(tomas.find((t) => t.id === nueva)?.metricas ?? []);
  const nuevas = senales.flatMap((s): Senal[] => {
    if (s.kind !== 'POINT' || s.at.kind !== 'TAKE') return [s];
    if (s.siteKey && !mide.has(s.siteKey)) return [];
    return [{ ...s, at: { ...s.at, takeId: nueva } }];
  });
  return { currentTakeId: nueva, comparedTakeId: comparada, senales: nuevas };
}

/**
 * DL-245 · un nombre que cierra una oración, con su punto: «Valeria Q.» ya lo trae y no se le agrega otro («Valeria Q..»).
 * Lo mismo con «?», «!» o «…».
 */
export function conPuntoFinal(texto: string): string {
  const t = texto.trimEnd();
  return /[.!?…]$/.test(t) ? t : `${t}.`;
}

/** Una medida que se puede elegir para la figura: su clave y cómo se nombra en el selector y en la tabla. */
export interface MedidaDeLaFigura {
  readonly clave: string;
  readonly nombre: string;
}

const FAMILIA_EN_EL_NOMBRE: Readonly<Partial<Record<string, string>>> = { PLIEGUES: 'pliegue', PERIMETROS: 'perímetro', DIAMETROS: 'diámetro' };

/**
 * DL-245 · las medidas de la toma que se ofrecen para la figura, en el orden de la toma:
 * - **Solo lo medido.** «Edad al momento de la toma» es un dato de la toma, no una medida del cuerpo: no se ofrece.
 * - **Cada una se distingue.** El nombre corto («Pantorrilla») se repite entre un pliegue y un perímetro (y en el
 *   antebrazo): esos llevan su familia, «Pantorrilla · pliegue» y «Pantorrilla · perímetro». Los demás, el corto.
 */
export function medidasDeLaFigura(metricas: readonly string[]): MedidaDeLaFigura[] {
  const claves = [...new Set(metricas)].filter((m) => FAMILIA_DE_METRICA[m] !== 'OTRAS');
  const cortos = claves.map((m) => nombreCortoDeMetrica(m));
  return claves.map((clave, i) => {
    const corto = cortos[i]!;
    const familia = FAMILIA_EN_EL_NOMBRE[FAMILIA_DE_METRICA[clave] ?? ''];
    const repetido = cortos.indexOf(corto) !== cortos.lastIndexOf(corto);
    return { clave, nombre: repetido && familia ? `${corto} · ${familia}` : corto };
  });
}

/** El nombre de una medida de la figura: el de la lista si está; si no (una guardada que la toma ya no mide), el corto. */
export const nombreDeLaMedida = (clave: string, medidas: readonly MedidaDeLaFigura[]): string => medidas.find((m) => m.clave === clave)?.nombre ?? nombreCortoDeMetrica(clave);

/**
 * En modo Tramo o Punto, un toque crea una señal solo si cae en el área de trazado y no en un control (un botón como
 * «Detalle» o «Quitar este gráfico», un enlace, un campo): esos hacen lo suyo.
 */
export const SELECTOR_DE_CONTROLES = 'button, a, input, select, textarea, summary, label';
export const creaUnaSenal = (enUnControl: boolean, x: number, ancho: number): boolean => !enUnControl && x >= 0 && x <= ancho;

/** La letra que va a tener una señal nueva del hallazgo `i`, con la misma regla que `conLetras` (para el anuncio). */
export function letraDeLaSenalNueva(hallazgos: readonly Hallazgo[], i: number, nueva: Senal): string {
  const con = conLetras(hallazgos.map((h, j) => (j === i ? { ...h, signals: [...h.signals, nueva] } : h)));
  return con[i]?.signals.at(-1)?.letter ?? '';
}
