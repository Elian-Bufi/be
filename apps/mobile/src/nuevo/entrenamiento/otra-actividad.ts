/**
 * «Hice otra actividad» (DL-265), sin pantalla: con qué abre la hoja, qué falta para guardar, qué se manda y cómo se lee cada
 * una. No es una sesión del plan: no suma series ni carga, y siempre se dice «fuera del plan».
 *
 * Es lógica pura: la prueba `otra-actividad.test.ts`.
 */
import {
  CLASES_DE_ACTIVIDAD,
  COPY_OTRA_ACTIVIDAD,
  duracionDeLaActividad,
  MINUTOS_SUGERIDOS,
  nombreDeLaActividad,
  PASO_DE_MINUTOS,
  sumarDiasCiviles,
  textoDelEsfuerzoDeLaSesion,
  TOPES_DE_LA_ACTIVIDAD,
  type AnotarActividadRequest,
  type ClaseDeActividad,
  type MiActividad,
  type Resultado,
} from '@be/domain';

/**
 * Si se ofrece anotar otra actividad. Una API que todavía no la tiene contesta «no encontrado» a la lista: ahí no se ofrece
 * algo que no se va a poder guardar. Sin señal o con otra falla sí, como todo lo demás. `null`: todavía no contestó.
 */
export const sePuedeAnotarOtra = (r: Resultado<unknown> | null): boolean => r !== null && (r.ok || r.tipo !== 'API' || r.codigo !== 'RESOURCE_NOT_FOUND');
import { diaDeLaSemana, fechaCorta, fechaLarga } from '../../formato';

export interface LoAnotado {
  readonly clase: ClaseDeActividad | null;
  readonly nombre: string;
  readonly fecha: string;
  /** Como está escrito. */
  readonly minutos: string;
  readonly esfuerzo: number | null;
  readonly nota: string;
}

/** Una nueva abre con la fecha de hoy y 45 minutos; una que ya está, con lo suyo. Qué fue nunca viene elegido. */
export const loAnotadoDe = (a: MiActividad | null, hoy: string): LoAnotado =>
  a
    ? { clase: a.kind, nombre: a.name ?? '', fecha: a.date, minutos: String(a.minutes), esfuerzo: a.effort, nota: a.note ?? '' }
    : { clase: null, nombre: '', fecha: hoy, minutos: String(MINUTOS_SUGERIDOS), esfuerzo: null, nota: '' };

const minutosDe = (texto: string): number | null => {
  if (!/^\d{1,4}$/.test(texto.trim())) return null;
  const n = Number(texto);
  return n >= TOPES_DE_LA_ACTIVIDAD.minutosMinimo && n <= TOPES_DE_LA_ACTIVIDAD.minutosMaximo ? n : null;
};

/** Lo primero que falta, con palabras; `null` si se puede guardar. */
export function loQueFalta(x: LoAnotado): string | null {
  if (x.clase === null) return 'Elegí qué hiciste.';
  if (x.clase === 'OTHER' && x.nombre.trim() === '') return 'Decí cuál fue.';
  if (minutosDe(x.minutos) === null) return `Los minutos van de ${TOPES_DE_LA_ACTIVIDAD.minutosMinimo} a ${TOPES_DE_LA_ACTIVIDAD.minutosMaximo}, sin decimales.`;
  return null;
}

export function loQueSeAnota(x: LoAnotado): AnotarActividadRequest | null {
  const minutes = minutosDe(x.minutos);
  if (x.clase === null || minutes === null || loQueFalta(x) !== null) return null;
  return { date: x.fecha, kind: x.clase, name: x.clase === 'OTHER' ? x.nombre.trim() : null, minutes, effort: x.esfuerzo, note: x.nota.trim() || null };
}

/** La misma, anotada de nuevo en otra ventana. Con otro tiempo puede ser otra: dos caminatas en un día son dos. */
export const esLaMismaActividad = (a: AnotarActividadRequest, b: AnotarActividadRequest): boolean => a.date === b.date && a.kind === b.kind && a.name === b.name && a.minutes === b.minutes;

export const hayCambiosEnLaActividad = (antes: LoAnotado, ahora: LoAnotado): boolean => JSON.stringify(antes) !== JSON.stringify(ahora);

/** Los minutos se mueven de a cinco y caen en múltiplos de cinco: de 47, más es 50 y menos es 45. */
export function moverMinutos(texto: string, sentido: 1 | -1): string {
  const escrito = /^\d+$/.test(texto.trim()) ? Number(texto) : MINUTOS_SUGERIDOS;
  const en = escrito / PASO_DE_MINUTOS;
  const siguiente = (sentido === 1 ? Math.floor(en) + 1 : Math.ceil(en) - 1) * PASO_DE_MINUTOS;
  return String(Math.min(TOPES_DE_LA_ACTIVIDAD.minutosMaximo, Math.max(PASO_DE_MINUTOS, siguiente)));
}

export interface DiaParaElegir {
  readonly fecha: string;
  readonly texto: string;
  readonly paraLeer: string;
}
const DIAS_A_LA_VISTA = 7;

/** La última semana, de hoy para atrás. Si la que se corrige es de antes, su día va también, al final. */
export function diasDeLaActividad(hoy: string, elQueTiene: string | null): DiaParaElegir[] {
  const fechas = Array.from({ length: DIAS_A_LA_VISTA }, (_, i) => sumarDiasCiviles(hoy, -i));
  if (elQueTiene && !fechas.includes(elQueTiene)) fechas.push(elQueTiene);
  return fechas.map((fecha, i) => ({
    fecha,
    texto: i === 0 ? 'Hoy' : i === 1 ? 'Ayer' : i < DIAS_A_LA_VISTA ? `${conMayuscula(diaDeLaSemana(fecha).slice(0, 3))} ${Number(fecha.slice(8))}` : fechaCorta(fecha),
    paraLeer: i === 0 ? 'Hoy' : i === 1 ? 'Ayer' : fechaLarga(fecha),
  }));
}
const conMayuscula = (s: string): string => s.charAt(0).toLocaleUpperCase('es-AR') + s.slice(1);

export const OPCIONES_DE_ACTIVIDAD = CLASES_DE_ACTIVIDAD.map((c) => ({ codigo: c, texto: COPY_OTRA_ACTIVIDAD.clase[c] }));

/** Quiénes la ven, dicho antes de guardar. */
export function quienesLaVen(nombres: readonly string[]): string {
  if (nombres.length === 0) return 'Va aparte de tus sesiones. Por ahora la ves solo vos.';
  const juntos = nombres.length === 1 ? nombres[0]! : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]!}`;
  return `Va aparte de tus sesiones. También la ${nombres.length === 1 ? 've' : 'ven'} ${juntos}.`;
}

/** «45 min · 6, Duro». El esfuerzo sin contestar no se nombra. */
export const detalleDeLaActividad = (a: Pick<MiActividad, 'minutes' | 'effort'>): string =>
  [duracionDeLaActividad(a.minutes), a.effort === null ? null : `esfuerzo ${a.effort} de 10, ${textoDelEsfuerzoDeLaSesion(a.effort).toLocaleLowerCase('es-AR')}`].filter(Boolean).join(' · ');

export const nombreParaVer = nombreDeLaActividad;
