/**
 * El momento de una comida que se carga para otra hora o para otro día («¿Cuándo fue?»): un día y una hora. Son cuentas
 * solas, sin pantalla: la hoja está en `comida.tsx`.
 *
 * Reglas: nunca en el futuro (BE no registra hacia adelante), la hora se mueve de a un cuarto, y se puede elegir hasta
 * seis días atrás, que es lo que muestra la tira de la semana, sin ir antes del día en que empezó el plan.
 */
import { enHora, sumarDias } from './dia';

/** El momento elegido: un día civil y una hora, de 0 a 24. */
export interface Cuando {
  readonly fecha: string;
  readonly hora: number;
}

export const DIAS_PARA_ELEGIR = 7;
/** De a cuánto se mueve la hora, en horas: un cuarto. */
export const PASO_DE_LA_HORA = 0.25;
/** Los pasos de una hora entera: para una comida de hace rato, el cuarto queda chico. */
export const UNA_HORA = 1 / PASO_DE_LA_HORA;
/** La última hora que se puede elegir en un día: 23:45. */
export const ULTIMA_HORA = 24 - PASO_DE_LA_HORA;

export const enMayuscula = (texto: string): string => texto.charAt(0).toLocaleUpperCase('es-AR') + texto.slice(1);

/** «Hoy», «Ayer» o «Dom 20». `diaDeLaSemana` da el nombre del día de una fecha, en minúscula. */
export function diaCorto(fecha: string, hoy: string, diaDeLaSemana: (fecha: string) => string): string {
  if (fecha === hoy) return 'Hoy';
  if (fecha === sumarDias(hoy, -1)) return 'Ayer';
  return `${enMayuscula(diaDeLaSemana(fecha)).slice(0, 3)} ${Number(fecha.slice(8, 10))}`;
}

/** Lo que dice el botón del momento: «Ahora, 13:15» o «Ayer, 21:00». */
export const textoDeCuando = (cuando: Cuando | null, hoy: string, ahora: number, diaDeLaSemana: (fecha: string) => string): string =>
  cuando === null ? `Ahora, ${enHora(ahora)}` : `${diaCorto(cuando.fecha, hoy, diaDeLaSemana)}, ${enHora(cuando.hora)}`;

/** El mismo momento, sin pasarse de ahora si el día es hoy. */
export const sinPasarDeAhora = (c: Cuando, hoy: string, ahora: number): Cuando => (c.fecha === hoy && c.hora > ahora ? { ...c, hora: ahora } : c);

/**
 * Los días que se ofrecen, del más nuevo al más viejo: hoy y los de atrás, sin ir antes del día en que empezó el plan
 * (`desde`). Una comida se anota con el plan vigente (API-ING-02): puesta en un día que regía otro, quedaría en el plan
 * equivocado, y al lado de la que ya se había anotado con aquel.
 */
export const diasParaElegir = (hoy: string, desde: string | null): string[] => Array.from({ length: DIAS_PARA_ELEGIR }, (_, i) => sumarDias(hoy, -i)).filter((d) => d === hoy || desde === null || d >= desde);

/** Unos pasos más o menos de la hora, al cuarto, dentro del día y sin pasar de ahora. */
export function moverLaHora(c: Cuando, pasos: number, hoy: string, ahora: number): Cuando {
  const corrida = Math.round((c.hora + pasos * PASO_DE_LA_HORA) / PASO_DE_LA_HORA) * PASO_DE_LA_HORA;
  return sinPasarDeAhora({ ...c, hora: Math.min(ULTIMA_HORA, Math.max(0, corrida)) }, hoy, ahora);
}

/** Si esa hora todavía no llegó. Se compara al minuto: escribir la hora que marca el reloj no es el futuro. */
export const todaviaNoEs = (c: Cuando, hoy: string, ahora: number): boolean => c.fecha === hoy && Math.round(c.hora * 60) > Math.floor(ahora * 60 + 0.5);

/**
 * La hora que alguien escribió, o `null` si no es una hora. Vale como salga: «13:25», «13.25», «1325», «825», «13 h» o «8».
 */
export function leerLaHora(texto: string): number | null {
  const limpio = texto.trim().replace(/\s*(h|hs|horas?)\.?$/i, '');
  const partes = /^(\d{1,2})$/.exec(limpio) ?? /^(\d{1,2})\s*[:.,h]\s*(\d{2})$/i.exec(limpio) ?? /^(\d{1,2})\s*(\d{2})$/.exec(limpio);
  if (!partes) return null;
  const hora = Number(partes[1]);
  const minutos = Number(partes[2] ?? 0);
  return hora <= 23 && minutos <= 59 ? hora + minutos / 60 : null;
}

/** Si un paso más de la hora ya no entra: es hoy y se pasaría de ahora, o es la última del día. */
export const estaAlTope = (c: Cuando, hoy: string, ahora: number): boolean => c.hora >= ULTIMA_HORA || (c.fecha === hoy && c.hora + PASO_DE_LA_HORA > ahora);

/** Lo que se eligió en «¿Cuándo fue?», con la comida para la que se eligió. */
export interface CuandoDeUnaComida {
  readonly clave: string;
  readonly cuando: Cuando;
}

/**
 * Dónde estaba la persona en Inicio: el día, la parada del centro y la hora que había elegido. Se recuerda para que abrir un
 * detalle y volver la deje en el mismo lugar, y vale un rato: si vuelve más tarde, Inicio abre en lo que sigue.
 */
export interface LugarEnInicio {
  readonly dia: string | null;
  readonly clave: string | null;
  readonly cuando: CuandoDeUnaComida | null;
  /** Cuándo se guardó, en milisegundos. */
  readonly guardado: number;
}

export const MINUTOS_QUE_VALE_EL_LUGAR = 10;

export const lugarAlVolver = (lugar: LugarEnInicio | null, ahora: number): LugarEnInicio | null =>
  lugar !== null && ahora >= lugar.guardado && ahora - lugar.guardado < MINUTOS_QUE_VALE_EL_LUGAR * 60_000 ? lugar : null;

/** La hora elegida es de esa comida: al mirar otra, vuelve a ser «ahora». */
export const cuandoDe = (elegido: CuandoDeUnaComida | null, clave: string | null | undefined): Cuando | null => (elegido !== null && elegido.clave === clave ? elegido.cuando : null);
