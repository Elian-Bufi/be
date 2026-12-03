/**
 * Rediseño de Entrenamiento (maqueta aprobada el 2026-12-03) · lo que se cuenta por semana, de lunes a domingo:
 * - **El gráfico de Historial**: las sesiones hechas de cada una de las últimas 8 semanas y, si el plan vigente tiene
 *   agenda (DL-137), las previstas. Sin agenda no hay «previstas»: se muestran solo las hechas, y una semana sin nada
 *   registrado no se dibuja como un cero (`hechas: 0` con `previstas: null` se lee «sin sesiones registradas»). Las
 *   previstas se cuentan solo desde que rige la agenda: antes, no se sabe, y no se inventa.
 * - **La línea chica del Plan**: la carga más alta registrada de un ejercicio en cada una de las últimas 6 semanas. Una
 *   semana sin registro es `null`: la línea se corta y no baja a cero, igual que en Mi evolución.
 * «Hecha» es lo registrado como realizada (con o sin cambios). «No realizada» no suma, y no se resta de nada: no es
 * «adherencia» ni un porcentaje.
 *
 * Es puro: lo prueba `semanas-de-entrenamiento.test.ts`.
 */
import { esDeCalentamiento, numero, type TipoDeSerie } from '@be/domain';
import { diaYMes, fechaCorta } from './formato';

export const SEMANAS_DEL_HISTORIAL = 8;
export const SEMANAS_DE_LA_CARGA = 6;

const enUtc = (fecha: string): Date => new Date(`${fecha}T12:00:00Z`);
const comoFecha = (d: Date): string => d.toISOString().slice(0, 10);

/** La fecha civil `n` días después (o antes, con `n` negativo). */
export function sumarDias(fecha: string, n: number): string {
  const d = enUtc(fecha);
  d.setUTCDate(d.getUTCDate() + n);
  return comoFecha(d);
}

/** 0 el lunes, 6 el domingo: la semana empieza el lunes, como se lee un calendario en Argentina. */
export const diaDeLaSemanaDesdeElLunes = (fecha: string): number => (enUtc(fecha).getUTCDay() + 6) % 7;

/** El lunes de la semana de una fecha civil. */
export const lunesDe = (fecha: string): string => sumarDias(fecha, -diaDeLaSemanaDesdeElLunes(fecha));

/** Los lunes de las últimas `cantidad` semanas, la más vieja primero; la última es la de `hoy`. */
export function lunesDeLasUltimasSemanas(hoy: string, cantidad: number): string[] {
  const actual = lunesDe(hoy);
  return Array.from({ length: cantidad }, (_, i) => sumarDias(actual, -7 * (cantidad - 1 - i)));
}

// ─── Historial: hechas / previstas ──────────────────────────────────────────────────────────────

/** La agenda del plan vigente, para contar las previstas: desde cuándo rige y cuántas sesiones hay cada día de la semana. */
export interface AgendaDeLasSemanas {
  readonly desde: string;
  /** Siete números, del lunes al domingo. */
  readonly porDia: readonly number[];
}

/**
 * La agenda de la semana, desde la de hoy (API-AGE-01): lo previsto para hoy y lo que viene en los seis días siguientes
 * cubren cada día de la semana una vez. `null` sin agenda (sin `startDate`) o si no prevé ninguna sesión.
 */
export function agendaDeLasSemanas(a: {
  readonly date: string;
  readonly startDate: string | null;
  readonly today: readonly { readonly plannedDate: string }[];
  readonly upcoming: readonly { readonly plannedDate: string }[];
}): AgendaDeLasSemanas | null {
  if (a.startDate === null) return null;
  const hasta = sumarDias(a.date, 6);
  const porDia = [0, 0, 0, 0, 0, 0, 0];
  for (const f of [...a.today, ...a.upcoming]) {
    if (f.plannedDate < a.date || f.plannedDate > hasta) continue;
    porDia[diaDeLaSemanaDesdeElLunes(f.plannedDate)]! += 1;
  }
  return porDia.some((n) => n > 0) ? { desde: a.startDate, porDia } : null;
}

export interface SemanaDelHistorial {
  readonly lunes: string;
  readonly hechas: number;
  /** `null` sin agenda, o en una semana anterior a la agenda: no se sabe, y no es un cero. */
  readonly previstas: number | null;
  /** La semana en curso: lo que falta todavía puede pasar, y no cuenta como no hecho. */
  readonly actual: boolean;
  /** «12 oct», o «Esta» para la semana en curso. */
  readonly rotulo: string;
  /** Lo que se ve arriba de la columna: «2/3», «2», o `null` (sin nada registrado y sin previstas). */
  readonly cuenta: string | null;
  /** Lo que dice TalkBack de esta semana. */
  readonly paraLeer: string;
}

/**
 * Las últimas `cantidad` semanas, la más vieja primero, con las sesiones hechas (por la fecha de la sesión) y las
 * previstas por la agenda en los días en que regía.
 */
export function semanasDelHistorial(o: {
  readonly hoy: string;
  readonly ejecuciones: readonly { readonly date: string; readonly hecha: boolean }[];
  readonly agenda: AgendaDeLasSemanas | null;
  readonly cantidad?: number;
}): SemanaDelHistorial[] {
  const actual = lunesDe(o.hoy);
  return lunesDeLasUltimasSemanas(o.hoy, o.cantidad ?? SEMANAS_DEL_HISTORIAL).map((lunes) => {
    const domingo = sumarDias(lunes, 6);
    const hechas = o.ejecuciones.filter((e) => e.hecha && e.date >= lunes && e.date <= domingo).length;
    let previstas: number | null = null;
    if (o.agenda && domingo >= o.agenda.desde) {
      previstas = 0;
      for (let i = 0; i < 7; i++) if (sumarDias(lunes, i) >= o.agenda.desde) previstas += o.agenda.porDia[i] ?? 0;
    }
    const esActual = lunes === actual;
    const cuenta = previstas !== null ? `${numero(hechas, 0)}/${numero(previstas, 0)}` : hechas > 0 ? numero(hechas, 0) : null;
    const deLaSemana = esActual ? TEXTOS_DE_LAS_SEMANAS.estaSemana : `${TEXTOS_DE_LAS_SEMANAS.semanaDel} ${diaYMes(lunes)}`;
    const hechasEnPalabras = hechas === 0 ? TEXTOS_DE_LAS_SEMANAS.sinSesionesRegistradas : `${numero(hechas, 0)} ${hechas === 1 ? 'hecha' : 'hechas'}`;
    const paraLeer = previstas !== null ? `${deLaSemana}: ${hechasEnPalabras} de ${numero(previstas, 0)} ${previstas === 1 ? 'prevista' : 'previstas'}` : `${deLaSemana}: ${hechasEnPalabras}`;
    return { lunes, hechas, previstas, actual: esActual, rotulo: esActual ? TEXTOS_DE_LAS_SEMANAS.esta : fechaCorta(lunes), cuenta, paraLeer };
  });
}

/** El texto equivalente del gráfico entero, para TalkBack. */
export function semanasParaLeer(semanas: readonly SemanaDelHistorial[], conAgenda: boolean): string {
  const titulo = conAgenda ? TEXTOS_DE_LAS_SEMANAS.tituloConAgenda : TEXTOS_DE_LAS_SEMANAS.tituloSinAgenda;
  return `${titulo}. ${semanas.map((s) => s.paraLeer).join('. ')}.`;
}

export const TEXTOS_DE_LAS_SEMANAS = {
  porSemana: 'Por semana',
  conAgenda: (n: number) => `Hechas / previstas en tu plan · últimas ${numero(n, 0)} semanas`,
  sinAgenda: (n: number) => `Sesiones hechas · últimas ${numero(n, 0)} semanas`,
  tituloConAgenda: 'Sesiones hechas sobre previstas, por semana',
  tituloSinAgenda: 'Sesiones hechas, por semana',
  hecha: 'Hecha',
  prevista: 'Prevista, sin registrar',
  todaviaEstaSemana: 'Todavía esta semana',
  esta: 'Esta',
  estaSemana: 'Esta semana',
  semanaDel: 'Semana del',
  sinSesionesRegistradas: 'sin sesiones registradas',
} as const;

// ─── Plan: la carga más alta registrada por semana ──────────────────────────────────────────────

/** Lo mínimo de una sesión registrada: su fecha y lo que rige de su registro (`registroVigente`). */
export interface RegistroParaLaCarga {
  readonly date: string;
  readonly exercises: readonly {
    readonly performedExerciseVersionId: string;
    readonly performedExerciseName: string;
    readonly sets: readonly { readonly load: { readonly value: number; readonly unit: string } | null; readonly setKind?: TipoDeSerie }[] | null;
  }[];
}

export interface CargaPorSemana {
  /** Una por semana, la más vieja primero; `null` si esa semana no tiene carga registrada. */
  readonly valores: readonly (number | null)[];
  readonly unidad: string;
  /** «6 semanas: 65 → 72,5 kg», o «72,5 kg» con una sola semana con registro. */
  readonly texto: string;
  /** Lo que dice TalkBack, semana por semana. */
  readonly paraLeer: string;
}

const normalizado = (t: string): string => t.trim().toLocaleLowerCase('es-AR');

/**
 * La carga más alta registrada de un ejercicio en cada una de las últimas `cantidad` semanas. Cuenta lo realizado con
 * ese ejercicio (la misma versión o el mismo nombre: un plan nuevo puede citar otra versión del mismo ejercicio), en las
 * series efectivas y con carga. Si se registró en dos unidades, vale la de la sesión más reciente. `null` si ninguna
 * semana tiene carga: no hay línea.
 */
export function cargaMaximaPorSemana(o: {
  readonly hoy: string;
  readonly ejercicio: { readonly exerciseVersionId: string; readonly exerciseName: string };
  readonly registros: readonly RegistroParaLaCarga[];
  readonly cantidad?: number;
}): CargaPorSemana | null {
  const cantidad = o.cantidad ?? SEMANAS_DE_LA_CARGA;
  const semanas = lunesDeLasUltimasSemanas(o.hoy, cantidad);
  const desde = semanas[0]!;
  const hasta = sumarDias(semanas[semanas.length - 1]!, 6);
  const nombre = normalizado(o.ejercicio.exerciseName);
  const cargas: { readonly date: string; readonly value: number; readonly unit: string }[] = [];
  for (const r of o.registros) {
    if (r.date < desde || r.date > hasta) continue;
    for (const e of r.exercises) {
      if (e.performedExerciseVersionId !== o.ejercicio.exerciseVersionId && normalizado(e.performedExerciseName) !== nombre) continue;
      for (const s of e.sets ?? []) if (s.load && !esDeCalentamiento(s)) cargas.push({ date: r.date, value: s.load.value, unit: s.load.unit });
    }
  }
  if (cargas.length === 0) return null;
  const unidad = [...cargas].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0]!.unit;
  const valores = semanas.map((lunes) => {
    const domingo = sumarDias(lunes, 6);
    const deLaSemana = cargas.filter((c) => c.unit === unidad && c.date >= lunes && c.date <= domingo).map((c) => c.value);
    return deLaSemana.length > 0 ? Math.max(...deLaSemana) : null;
  });
  const conDato = valores.filter((v): v is number => v !== null);
  const primera = conDato[0]!;
  const ultima = conDato[conDato.length - 1]!;
  const texto = conDato.length === 1 ? `${numero(ultima)} ${unidad}` : `${numero(cantidad, 0)} semanas: ${numero(primera)} → ${numero(ultima)} ${unidad}`;
  const paraLeer = `${TEXTOS_DE_LA_CARGA.titulo}: ${semanas
    .map((lunes, i) => `${TEXTOS_DE_LAS_SEMANAS.semanaDel} ${diaYMes(lunes)}, ${valores[i] === null ? TEXTOS_DE_LA_CARGA.sinRegistro : `${numero(valores[i]!)} ${unidad}`}`)
    .join('; ')}.`;
  return { valores, unidad, texto, paraLeer };
}

export const TEXTOS_DE_LA_CARGA = {
  titulo: 'Carga más alta registrada por semana',
  sinRegistro: 'sin registro',
} as const;
