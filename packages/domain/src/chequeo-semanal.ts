/**
 * DL-261 · El chequeo semanal: «¿Cómo fue tu semana?», cuatro toques y, si la persona quiere, unas palabras (Dirección,
 * 2026-12-26). Lo enciende el profesional para cada persona y elige el día. Acá están las preguntas, los textos y las cuentas
 * de fechas, sin base ni pantalla.
 *
 * - **Una sola vez por semana**, aunque lo pidan dos profesionales: responde una vez y le llega a los dos.
 * - **No insiste ni puntúa.** Una semana sin responder queda sin dato, nunca en cero. No hay racha, promedio ni puntaje.
 * - **No explica.** BE muestra lo que coincide en las mismas semanas; no dice que una cosa causa la otra.
 */
import { diasEntreFechas } from './fechas-civiles';
import { sumarDiasCiviles } from './vista-general-de-la-ficha';

export const NIVELES_DEL_CHEQUEO = ['LOW', 'MEDIUM', 'HIGH'] as const;
export type NivelDelChequeo = (typeof NIVELES_DEL_CHEQUEO)[number];

export const LO_QUE_MAS_COSTO = ['NOTHING', 'SCHEDULE', 'COOKING', 'WEEKEND', 'PORTIONS', 'TRAINING'] as const;
export type LoQueMasCosto = (typeof LO_QUE_MAS_COSTO)[number];

/** 1 es lunes y 7, domingo (ISO 8601). */
export const DIAS_DEL_CHEQUEO = [1, 2, 3, 4, 5, 6, 7] as const;
export type DiaDelChequeo = (typeof DIAS_DEL_CHEQUEO)[number];
export const DIA_SUGERIDO: DiaDelChequeo = 7;

export const TOPE_DEL_MENSAJE_DEL_CHEQUEO = 500;
/** Cuántas semanas se muestran. */
export const SEMANAS_DEL_CHEQUEO = 6;

export const PREGUNTAS_DEL_CHEQUEO = ['hunger', 'energy', 'rest'] as const;
export type PreguntaDelChequeo = (typeof PREGUNTAS_DEL_CHEQUEO)[number];

export const COPY_CHEQUEO = {
  titulo: '¿Cómo fue tu semana?',
  bajada: 'Cuatro toques. Si querés, sumá unas palabras.',
  pregunta: { hunger: 'Hambre', energy: 'Energía', rest: 'Descanso', hardest: 'Lo que más te costó' } satisfies Record<PreguntaDelChequeo | 'hardest', string>,
  nivel: {
    hunger: { LOW: 'Poca', MEDIUM: 'Normal', HIGH: 'Mucha' },
    energy: { LOW: 'Baja', MEDIUM: 'Normal', HIGH: 'Alta' },
    rest: { LOW: 'Mal', MEDIUM: 'Regular', HIGH: 'Bien' },
  } satisfies Record<PreguntaDelChequeo, Record<NivelDelChequeo, string>>,
  costo: { NOTHING: 'Nada', SCHEDULE: 'Los horarios', COOKING: 'Cocinar', WEEKEND: 'El fin de semana', PORTIONS: 'Las cantidades', TRAINING: 'Entrenar' } satisfies Record<LoQueMasCosto, string>,
  mensaje: 'Contarle algo a tu profe',
  mensajeOpcional: 'Opcional',
  enviar: 'Enviar',
  dia: { 1: 'lunes', 2: 'martes', 3: 'miércoles', 4: 'jueves', 5: 'viernes', 6: 'sábado', 7: 'domingo' } satisfies Record<DiaDelChequeo, string>,
  /** «Lo leen Julieta Arce y Esteban Ríos.» */
  loLeen: (nombres: readonly string[]): string =>
    nombres.length === 1 ? `Lo lee ${nombres[0]}.` : `Lo leen ${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}.`,
  enviado: 'Listo, ya se lo mandaste.',
  cambiar: 'Cambiar lo que puse',
  sinResponder: 'Sin responder',
} as const;

/** El día de la semana de una fecha civil: 1, lunes; 7, domingo. */
export const diaIsoDeLaSemana = (fecha: string): DiaDelChequeo => ((((diasEntreFechas('2024-01-01', fecha) % 7) + 7) % 7) + 1) as DiaDelChequeo;

/** Con menos días que estos entre dos chequeos no se pregunta de nuevo: pasa solo al cambiar el día. */
const MINIMO_ENTRE_CHEQUEOS = 4;
/** Cuántos días antes de su día vale una respuesta dada para otro profesional. */
const SE_ADELANTA = 3;

/** Un chequeo encendido, con lo último que la persona respondió ahí. */
export interface ChequeoEncendido {
  readonly id: string;
  readonly weekday: DiaDelChequeo;
  /** Desde cuándo pregunta con ese día. */
  readonly since: string;
  /** La fecha del último chequeo respondido; `null` si nunca. */
  readonly ultima: string | null;
  /** El envío de esa respuesta: dos chequeos con el mismo se respondieron de una vez. */
  readonly envio: string | null;
}

const ultimoDia = (weekday: DiaDelChequeo, hasta: string): string => sumarDiasCiviles(hasta, -((diaIsoDeLaSemana(hasta) - weekday + 7) % 7));

/** La fecha que ese chequeo está preguntando hoy, o `null` si no hay nada que preguntar (todavía no llegó el día, o ya respondió). */
export function fechaQuePregunta(c: ChequeoEncendido, hoy: string): string | null {
  const fecha = ultimoDia(c.weekday, hoy);
  if (fecha < c.since) return null;
  return c.ultima !== null && diasEntreFechas(c.ultima, fecha) < MINIMO_ENTRE_CHEQUEOS ? null : fecha;
}

/** Para qué fecha de este chequeo vale lo que se responde hoy por otro: la que pregunta o, si está por llegar, la próxima. */
function fechaQueAcompania(c: ChequeoEncendido, hoy: string): string | null {
  const proxima = ultimoDia(c.weekday, sumarDiasCiviles(hoy, SE_ADELANTA));
  const libre = proxima >= c.since && (c.ultima === null || diasEntreFechas(c.ultima, proxima) >= MINIMO_ENTRE_CHEQUEOS);
  return libre ? proxima : fechaQuePregunta(c, hoy);
}

export interface ChequeoDeHoy {
  /** La fecha que se muestra y la que vuelve con la respuesta. */
  readonly date: string;
  /** Los chequeos a los que llega, cada uno con su fecha. */
  readonly destinos: readonly { readonly id: string; readonly date: string }[];
  /** Ya lo respondió: enviar de nuevo corrige esa respuesta. */
  readonly respondido: boolean;
}

/**
 * Lo que la persona ve hoy, de todos sus chequeos encendidos. Con alguno esperando, uno solo que le llega a todos. Si no espera
 * ninguno, el último que respondió, para poder corregirlo hasta que llegue el próximo. `null`: nada para mostrar.
 */
export function chequeoDeHoy(chequeos: readonly ChequeoEncendido[], hoy: string): ChequeoDeHoy | null {
  const esperan = chequeos.flatMap((c) => {
    const fecha = fechaQuePregunta(c, hoy);
    return fecha === null ? [] : [fecha];
  });
  if (esperan.length > 0) {
    // La más nueva de las que esperan: es la semana que la persona tiene en la cabeza.
    const date = esperan.reduce((a, b) => (b > a ? b : a));
    const destinos = chequeos.flatMap((c) => {
      const fecha = ultimoDia(c.weekday, hoy) === date ? fechaQuePregunta(c, hoy) : fechaQueAcompania(c, hoy);
      return fecha === null ? [] : [{ id: c.id, date: fecha }];
    });
    return { date, destinos, respondido: false };
  }
  const respondidos = chequeos.filter((c): c is ChequeoEncendido & { ultima: string; envio: string } => c.ultima !== null && c.envio !== null && diasEntreFechas(c.ultima, hoy) < 7);
  if (respondidos.length === 0) return null;
  const ultimo = respondidos.reduce((a, b) => (b.ultima > a.ultima ? b : a));
  const destinos = respondidos.filter((c) => c.envio === ultimo.envio).map((c) => ({ id: c.id, date: c.ultima }));
  // La primera de sus fechas: es la que se le mostró al responder. La otra puede ser la de un profesional al que se le adelantó.
  return { date: destinos.reduce((a, d) => (d.date < a ? d.date : a), ultimo.ultima), destinos, respondido: true };
}

/**
 * Las fechas que ve el profesional, de la más vieja a la más nueva: las respondidas y, desde que está encendido con este día, las
 * que quedaron sin responder. La de hoy o la que sigue abierta también entra: se ve que todavía no contestó.
 */
export function semanasDelChequeo(c: { readonly weekday: DiaDelChequeo; readonly since: string } | null, respondidas: readonly string[], hoy: string, cuantas = SEMANAS_DEL_CHEQUEO): readonly string[] {
  const fechas = new Set(respondidas);
  if (c) {
    for (let i = 0, f = ultimoDia(c.weekday, hoy); i < cuantas && f >= c.since; i += 1, f = sumarDiasCiviles(f, -7)) {
      if (!respondidas.some((r) => Math.abs(diasEntreFechas(r, f)) < MINIMO_ENTRE_CHEQUEOS)) fechas.add(f);
    }
  }
  return [...fechas].sort().slice(-cuantas);
}

/** El próximo día que pregunta, contando hoy. Si lo último que respondió ya vale para ese día, el de la semana siguiente. */
export function proximaFechaDelChequeo(weekday: DiaDelChequeo, hoy: string, ultima: string | null = null): string {
  const fecha = sumarDiasCiviles(hoy, (weekday - diaIsoDeLaSemana(hoy) + 7) % 7);
  return ultima !== null && diasEntreFechas(ultima, fecha) < MINIMO_ENTRE_CHEQUEOS ? sumarDiasCiviles(fecha, 7) : fecha;
}

// ─── Al lado de lo que pasó esas semanas ──────────────────────────────────────

/** Los siete días que cubre un chequeo: los seis anteriores y el suyo. */
export const diasDelChequeo = (fecha: string): { readonly desde: string; readonly hasta: string } => ({ desde: sumarDiasCiviles(fecha, -6), hasta: fecha });

/** Cuántos de esos hechos cayeron en la semana de cada chequeo. `null` si la semana todavía no empezó: no es un cero. */
export const hechosPorChequeo = (fechas: readonly string[], hechos: readonly string[], hoy: string): readonly (number | null)[] =>
  fechas.map((f) => {
    const { desde, hasta } = diasDelChequeo(f);
    return desde > hoy ? null : hechos.filter((h) => h >= desde && h <= hasta).length;
  });

export interface SemanaConSesiones {
  readonly date: string;
  readonly rest: NivelDelChequeo | null;
  readonly energy: NivelDelChequeo | null;
  readonly sessions: number | null;
}

/**
 * Lo que coincide en las mismas semanas, para mirarlo en la revisión: las sesiones de las semanas en que dijo que descansó mal o
 * que tuvo poca energía, y las de las demás que respondió. Con menos de dos de cada lado no hay qué comparar: `null`. Van los
 * números de cada semana, sin promedio y sin decir que una cosa causa la otra.
 */
export function loQueCoincide(semanas: readonly SemanaConSesiones[]): { readonly bajas: readonly { readonly date: string; readonly sessions: number }[]; readonly otras: readonly { readonly date: string; readonly sessions: number }[] } | null {
  const conTodo = semanas.flatMap((s) => (s.rest !== null && s.energy !== null && s.sessions !== null ? [{ date: s.date, sessions: s.sessions, baja: s.rest === 'LOW' || s.energy === 'LOW' }] : []));
  const lado = (baja: boolean) => conTodo.filter((s) => s.baja === baja).map(({ date, sessions }) => ({ date, sessions }));
  const [bajas, otras] = [lado(true), lado(false)];
  return bajas.length >= 2 && otras.length >= 2 ? { bajas, otras } : null;
}
