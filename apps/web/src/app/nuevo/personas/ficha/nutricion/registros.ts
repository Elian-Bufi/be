/**
 * Lo que registró de sus comidas, para el calendario, las cuentas de cada día de la semana y lo que más elige. Sin React ni red
 * (`test/nuevo-ficha-nutricion.test.mjs`). Las filas de cada día las arma el dominio (`registros-de-nutricion.ts`).
 * - **Sin anotar no es que no comió:** es que no hay dato. Tampoco es un cero.
 * - **Hoy sigue en curso:** lo que todavía no anotó no cuenta como que faltó.
 * - **Otra cosa no es peor:** es una comida distinta de las opciones del plan, y se dice cuál.
 */
import { componerLosRegistros, diaDeLaSemanaCivil, filaEnLaVista, horasPorComida, minutosEnLaZona, numero, opcionDeUnaComida, type ClaveDeVistaDeRegistros, type ContextoDeRevisionResponse, type DiaDeRegistros, type EntradaDeLineaDeTiempo, type FilaDeRegistro, type HorasDeUnaComida, type VersionDePlan } from '@be/domain';
import type { Trozo } from '../general/hechos';
import type { Rango } from '../general/mirada';
import type { ResumenDeLoComido } from '../general/nutricion';

export type Contexto = ContextoDeRevisionResponse['data'];

/** Las comidas que van todos los días de una versión del plan, y si con eso ya se sabe qué le tocaba cualquier día. */
export interface DeTodosLosDias {
  readonly comidas: readonly string[];
  readonly sonTodas: boolean;
}
export function deTodosLosDias({ dayTypes }: Pick<VersionDePlan, 'dayTypes'>): DeTodosLosDias {
  const deCada = dayTypes.map((d) => [...new Set(d.meals.map((m) => m.label))]);
  const comidas = (deCada[0] ?? []).filter((c) => deCada.every((de) => de.includes(c)));
  return { comidas, sonTodas: deCada.every((de) => de.length === comidas.length) };
}
/** Las versiones de las que hace falta saberlo: rigieron un día en el que no se sabe cuál de los días del plan le tocaba. */
export const planesConDiasSinSaber = (contextos: readonly Contexto[]): string[] => [...new Set(contextos.flatMap((c) => c.descriptiveContrast.days.flatMap((d) => (d.planId && d.meals.length === 0 ? [d.planId] : []))))];

/** Sin saber qué día del plan era, las comidas que van en todos igual le tocaban: quedaron sin anotar. */
function conLasDeTodosLosDias(d: DiaDeRegistros, suyas: DeTodosLosDias | undefined): DiaDeRegistros {
  if (d.sinComidasDelPlan !== 'SIN_DIA_TIPO' || !suyas || suyas.comidas.length === 0) return d;
  const sinAnotar = suyas.comidas.map((comida): FilaDeRegistro => ({ clave: `${d.fecha}|${comida}`, fecha: d.fecha, comida, estado: 'SIN_REGISTRO', registros: [], diferencias: [] }));
  return { ...d, filas: [...sinAnotar, ...d.filas], sinComidasDelPlan: suyas.sonTodas ? null : d.sinComidasDelPlan };
}

/** Igual que en la app: sin tildes ni mayúsculas. */
const sinAdornos = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
const igual = (a: string | null, b: string | null): boolean => a !== null && b !== null && sinAdornos(a) === sinAdornos(b);
/**
 * Si ese día cambió de tipo de día o de versión del plan, lo que ya había anotado llega como una comida más, con el mismo nombre y al
 * final: el desayuno quedaba sin anotar y otra vez, anotado. Es una sola. Con dos comidas que se llaman igual no se adivina.
 */
function conLoDeAntesDelCambio(d: DiaDeRegistros, { descriptiveContrast, registeredIntakes }: Contexto): DiaDeRegistros {
  const contraste = descriptiveContrast.days.find((x) => x.date === d.fecha);
  const deOtroPlan = (fila: FilaDeRegistro): boolean => {
    const suya = registeredIntakes.find((i) => i.executionId === fila.registros[0]?.id);
    return suya !== undefined && (suya.planId !== contraste?.planId || suya.dayTypeId !== contraste.dayTypeId);
  };
  const juntas = new Map<FilaDeRegistro, FilaDeRegistro>();
  for (const [i, falta] of d.filas.entries()) {
    if (falta.estado !== 'SIN_REGISTRO' || falta.comida === null) continue;
    const mismas = d.filas.filter((x) => x !== falta && igual(x.comida, falta.comida));
    const anotada = mismas[0];
    if (mismas.length === 1 && anotada?.estado === 'REGISTRADA' && d.filas.indexOf(anotada) > i && deOtroPlan(anotada)) juntas.set(falta, anotada);
  }
  if (juntas.size === 0) return d;
  const yaEstan = new Set(juntas.values());
  return { ...d, filas: d.filas.filter((x) => !yaEstan.has(x)).map((x) => { const anotada = juntas.get(x); return anotada ? { ...anotada, comida: x.comida } : x; }) };
}

const SIN_SABER: ReadonlyMap<string, DeTodosLosDias> = new Map();
/** Lo de varios trimestres junto, solo con los días que se miran, del más nuevo al más viejo. */
export function losDias(tramos: readonly { readonly contexto: Contexto; /** `null`, todavía no llegó o no se pudo leer. */ readonly entradas: readonly EntradaDeLineaDeTiempo[] | null }[], { desde, hasta }: Rango, porPlan: ReadonlyMap<string, DeTodosLosDias> = SIN_SABER): DiaDeRegistros[] {
  return tramos
    .flatMap(({ contexto, entradas }) => {
      const planDe = new Map(contexto.descriptiveContrast.days.map((d) => [d.date, d.planId]));
      return componerLosRegistros(contexto.descriptiveContrast, entradas).map((d) => conLoDeAntesDelCambio(conLasDeTodosLosDias(d, porPlan.get(planDe.get(d.fecha) ?? '')), contexto));
    })
    .filter((d) => d.fecha >= desde && d.fecha <= hasta)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

// ─── El calendario ────────────────────────────────────────────────────────────────────────────

/**
 * Cómo quedó una comida de un día: una opción del plan, otra cosa, sin anotar, en un día que sigue en curso (`por-ahora`), o que ese
 * día no estaba en el plan (`no-va`).
 */
export type ComoQuedo = 'opcion' | 'otra-cosa' | 'sin-anotar' | 'por-ahora' | 'no-va';
export function comoQuedo(f: FilaDeRegistro | null, hoy: string): ComoQuedo {
  if (f === null) return 'no-va';
  if (f.estado === 'REGISTRADA') return 'opcion';
  if (f.estado === 'COMIDA_DIFERENTE') return 'otra-cosa';
  return f.fecha === hoy ? 'por-ahora' : 'sin-anotar';
}

export interface Celda {
  readonly como: ComoQuedo;
  /** Está entre lo que se eligió ver. */
  readonly seVe: boolean;
}
export interface DiaDelCalendario {
  readonly dia: DiaDeRegistros;
  readonly celdas: readonly Celda[];
  /** Comidas que no anotó en ninguna del plan. */
  readonly aparte: number;
  readonly aparteSeVe: boolean;
  /** Empieza una semana. */
  readonly lunes: boolean;
}
export interface Calendario {
  readonly comidas: readonly string[];
  readonly conAparte: boolean;
  /** Del más viejo al más nuevo, como se lee. */
  readonly dias: readonly DiaDelCalendario[];
}

/** Las comidas en el orden del plan de ahora; las que ya no están, después. */
export function comidasDe(dias: readonly DiaDeRegistros[]): string[] {
  const vistas = new Set<string>();
  for (const d of dias) for (const f of d.filas) if (f.comida !== null) vistas.add(f.comida);
  return [...vistas];
}

export function elCalendario(dias: readonly DiaDeRegistros[], vista: ClaveDeVistaDeRegistros, hoy: string): Calendario {
  const comidas = comidasDe(dias);
  const seVe = (f: FilaDeRegistro | null): boolean => vista === 'TODAS' || (f !== null && !(vista === 'SIN_REGISTRO' && f.fecha === hoy) && filaEnLaVista(f, vista));
  const con = [...dias].reverse().map((dia): DiaDelCalendario => {
    const aparte = dia.filas.filter((f) => f.comida === null);
    return {
      dia,
      celdas: comidas.map((c) => {
        const f = dia.filas.find((x) => x.comida === c) ?? null;
        return { como: comoQuedo(f, hoy), seVe: seVe(f) };
      }),
      aparte: aparte.length,
      aparteSeVe: aparte.some(seVe),
      lunes: diaDeLaSemanaCivil(dia.fecha) === 0,
    };
  });
  return { comidas, conAparte: con.some((d) => d.aparte > 0), dias: con };
}

/** Lo que se eligió ver, comida por comida y de la más nueva a la más vieja. Lo de hoy no quedó sin anotar todavía. */
export const lasDe = (dias: readonly DiaDeRegistros[], vista: ClaveDeVistaDeRegistros, hoy: string): FilaDeRegistro[] => dias.flatMap((d) => d.filas.filter((f) => filaEnLaVista(f, vista) && !(vista === 'SIN_REGISTRO' && f.fecha === hoy)));

/** Qué fue: la opción que eligió, lo que escribió, o `null` si todavía no se sabe. */
export function queFue(f: FilaDeRegistro): string | null {
  for (const r of f.registros) {
    const dice = r.clase === 'COMIDA_DIFERENTE' ? r.descripcion : r.entrada ? opcionDeUnaComida(r.entrada) : null;
    if (dice) return dice;
  }
  return null;
}

// ─── Las cuentas ──────────────────────────────────────────────────────────────────────────────

export interface Cuentas {
  readonly conRegistro: number;
  readonly opcion: number;
  readonly otraCosa: number;
  /** De los días en que anotó algo. */
  readonly sinAnotar: number;
  /** Los días con comidas del plan de los que no anotó ninguna. */
  readonly diasSinNada: number;
}
export function cuentasDe(dias: readonly DiaDeRegistros[], hoy: string): Cuentas {
  const con = dias.filter((d) => !d.sinRegistros);
  const filas = con.flatMap((d) => d.filas).map((f) => comoQuedo(f, hoy));
  const de = (c: ComoQuedo) => filas.filter((x) => x === c).length;
  return { conRegistro: con.length, opcion: de('opcion'), otraCosa: de('otra-cosa'), sinAnotar: de('sin-anotar'), diasSinNada: dias.filter((d) => d.sinRegistros && d.filas.some((f) => comoQuedo(f, hoy) === 'sin-anotar')).length };
}

const JUNTO = '\u00a0';
const f = (texto: string): Trozo => ({ texto, fuerte: true });
const enComidas = (n: number): string => `${numero(n)}${JUNTO}${n === 1 ? 'comida' : 'comidas'}`;

/** «En los 65 días con registro, 237 comidas fueron una opción del plan, 14 otra cosa y 9 quedaron sin anotar. De otros 21 días no anotó ninguna.» */
export function fraseDeLosRegistros({ conRegistro, opcion, otraCosa, sinAnotar, diasSinNada }: Cuentas): Trozo[] {
  if (conRegistro === 0) return [f('No hay comidas registradas'), { texto: ' en estas fechas.' }];
  const principio = conRegistro === 1 ? 'En el único día con registro, ' : `En los ${numero(conRegistro)} días con registro, `;
  const partes = [
    ...(otraCosa > 0 ? [`${numero(otraCosa)} otra cosa`] : []),
    ...(sinAnotar > 0 ? [`${numero(sinAnotar)} ${sinAnotar === 1 ? 'quedó' : 'quedaron'} sin anotar`] : []),
  ];
  const resto = partes.length === 0 ? '.' : partes.length === 1 ? ` y ${partes[0]}.` : `, ${partes[0]} y ${partes[1]}.`;
  const primera = opcion === 0 ? 'ninguna comida fue una opción del plan' : `${enComidas(opcion)} ${opcion === 1 ? 'fue' : 'fueron'} una opción del plan`;
  const deMas = diasSinNada === 0 ? '' : diasSinNada === 1 ? ' De otro día no anotó ninguna.' : ` De otros ${numero(diasSinNada)} días no anotó ninguna.`;
  return [{ texto: principio }, f(primera), { texto: resto + deMas }];
}

/** «Registró 65 de 86 días, con una media de 1.800 kcal en los 42 con todas las cantidades. Con las opciones de hoy, el plan puede dar entre 1.397 y 2.374.» */
export function fraseDeComoViene({ media, conRegistro, enteros, dias }: ResumenDeLoComido, plan: { readonly menos: string; readonly mas: string } | null): Trozo[] {
  const registro: Trozo[] =
    dias === 0 ? [] : conRegistro === 0 ? [f('No hay comidas registradas'), { texto: ' en estas fechas' }] : [{ texto: 'Registró ' }, f(`${numero(conRegistro)} de ${numero(dias)}${JUNTO}${dias === 1 ? 'día' : 'días'}`), ...(media === null ? [] : [{ texto: ', con una media de ' }, f(`${numero(Math.round(media))}${JUNTO}kcal`), ...(enteros === conRegistro ? [] : [{ texto: ` en los ${numero(enteros)} con todas las cantidades` }])])];
  const deHoy: Trozo[] = plan === null ? [] : plan.menos === plan.mas ? [{ texto: `Elija lo que elija, el plan de hoy da ${plan.menos}${JUNTO}kcal.` }] : [{ texto: `Con las opciones de hoy, el plan puede dar entre ${plan.menos} y${JUNTO}${plan.mas}.` }];
  return [...registro, ...(registro.length > 0 ? [{ texto: deHoy.length > 0 ? '. ' : '.' }] : []), ...deHoy];
}

/** De un día de la semana y una comida: cuántas veces le tocó, cuántas eligió del plan y cuántas otra cosa. */
export interface DeUnDiaDeLaSemana {
  readonly veces: number;
  readonly opcion: number;
  readonly otraCosa: number;
}
export function porDiaDeLaSemana(dias: readonly DiaDeRegistros[], hoy: string): { readonly comida: string; readonly dias: readonly DeUnDiaDeLaSemana[] }[] {
  const cuentan = dias.filter((d) => d.fecha !== hoy);
  return comidasDe(cuentan).map((comida) => ({
    comida,
    dias: Array.from({ length: 7 }, (_, i) => {
      const suyas = cuentan.filter((d) => diaDeLaSemanaCivil(d.fecha) === i).flatMap((d) => d.filas.filter((x) => x.comida === comida).map((x) => comoQuedo(x, hoy)));
      return { veces: suyas.length, opcion: suyas.filter((c) => c === 'opcion').length, otraCosa: suyas.filter((c) => c === 'otra-cosa').length };
    }),
  }));
}

// ─── Lo que más elige y a qué hora ────────────────────────────────────────────────────────────

export interface LoElegido {
  readonly nombre: string;
  readonly comida: string;
  readonly veces: number;
  readonly ultima: string;
}
/** Las opciones del plan que registró, de la que más veces a la que menos; a igual cantidad, la más reciente. */
export function loQueElige(dias: readonly DiaDeRegistros[]): LoElegido[] {
  const por = new Map<string, LoElegido>();
  for (const d of dias) {
    for (const fila of d.filas) {
      if (fila.comida === null || fila.estado !== 'REGISTRADA') continue;
      const nombre = queFue(fila);
      if (nombre === null) continue;
      const clave = `${fila.comida}|${nombre}`;
      const hay = por.get(clave);
      por.set(clave, { nombre, comida: fila.comida, veces: (hay?.veces ?? 0) + 1, ultima: hay && hay.ultima > d.fecha ? hay.ultima : d.fecha });
    }
  }
  return [...por.values()].sort((a, b) => b.veces - a.veces || b.ultima.localeCompare(a.ultima) || a.nombre.localeCompare(b.nombre, 'es'));
}
export const vecesQueEligio = (elegidas: readonly LoElegido[]): ((comida: string, opcion: string) => number) => {
  const por = new Map(elegidas.map((e) => [`${e.comida}|${e.nombre}`, e.veces]));
  return (comida, opcion) => por.get(`${comida}|${opcion}`) ?? 0;
};

/** A qué hora anotó que comió cada comida. Una comida anotada aparte no es de ninguna. `entreno`: los días con una sesión; `null`, no se sabe. */
export function aQueHora(dias: readonly DiaDeRegistros[], contextos: readonly Contexto[], zona: string, paso: number, entreno: ReadonlySet<string> | null = null): HorasDeUnaComida[] {
  const cuando = new Map(contextos.flatMap((c) => c.registeredIntakes.map((i) => [i.executionId, i.occurredAt] as const)));
  const registros = dias.flatMap((d) =>
    d.filas.flatMap((fila) => {
      const instante = fila.registros.map((r) => cuando.get(r.id)).find((x) => x !== undefined);
      return fila.comida !== null && instante ? [{ comida: fila.comida, fecha: d.fecha, minutos: minutosEnLaZona(instante, zona) }] : [];
    }),
  );
  return horasPorComida(registros, entreno, paso);
}

/** Entre qué horas se dibuja: enteras, con lugar para todas y nunca menos que de 7 a 22. */
export function entreQueHoras(horas: readonly HorasDeUnaComida[]): { readonly de: number; readonly a: number } {
  const todas = horas.flatMap((h) => h.puntos.map((p) => p.minutos));
  return { de: Math.min(7, ...todas.map((m) => Math.floor(m / 60))) * 60, a: Math.max(22, ...todas.map((m) => Math.floor(m / 60) + 1)) * 60 };
}
