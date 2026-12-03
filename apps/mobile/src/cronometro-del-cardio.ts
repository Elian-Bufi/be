/**
 * DL-223 (pedido de Dirección del 2026-12-03, prueba de la 0.35 con Carolina R.) · el cardio en la sesión en curso.
 *
 * Un ejercicio de cardio (DL-199: la «Duración» de BE y una sola serie sin repeticiones ni carga) no se registra con la
 * tabla de series: la sesión muestra lo indicado («30 min · 5 km · zona 2») y un cronómetro con «Empezar», «Pausa» y
 * «Terminar». Al terminar se registra la serie con la duración real en `durationSeconds` (DL-161), sin carga ni
 * repeticiones: no se inventa ninguna.
 *
 * - **Se calcula con la hora, no con un contador.** El cronómetro guarda el instante en que empezó el tramo que corre
 *   (`desde`, la hora del teléfono en ms) y lo acumulado de los tramos anteriores. Con la pantalla apagada o la app atrás,
 *   al volver se resta de nuevo: nada depende de que corra un intervalo. Lo guarda el almacén del teléfono
 *   (`almacen-de-entrenamiento.ts`), así que también vuelve si el sistema cerró la app.
 * - Una hora que retrocede (se cambió el reloj del teléfono) no resta: el tramo cuenta cero, nunca negativo.
 * - Lo que falta no es un cero: sin empezar no hay cronómetro (no se dibuja «00:00»), y terminar sin un segundo medido
 *   no registra nada.
 *
 * Es puro: lo prueba `cronometro-del-cardio.test.ts`.
 */
import { cardioDe, cardioEnPalabras, type PrescripcionConObjetivos, type SerieEjecutadaApi } from '@be/domain';
import { leerTiempo, MAXIMO_DE_SEGUNDOS, textoDeTiempo } from './series-de-la-sesion';

/** El cronómetro de un cardio que empezó. Sin empezar, no hay (el almacén no guarda nada). */
export type CronometroDelCardio =
  | { readonly estado: 'corriendo'; readonly desde: number; readonly acumuladoMs: number }
  | { readonly estado: 'en-pausa'; readonly acumuladoMs: number };

const numeroValido = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Lo guardado en el teléfono, leído con cuidado: lo que no tiene la forma esperada se descarta (`almacen-de-entrenamiento.ts`). */
export function esCronometroDelCardio(v: unknown): v is CronometroDelCardio {
  if (!v || typeof v !== 'object') return false;
  const c = v as Record<string, unknown>;
  if (!numeroValido(c.acumuladoMs)) return false;
  if (c.estado === 'en-pausa') return true;
  return c.estado === 'corriendo' && numeroValido(c.desde);
}

/** «Empezar»: el primer tramo arranca ahora. */
export const empezarElCardio = (ahora: number): CronometroDelCardio => ({ estado: 'corriendo', desde: ahora, acumuladoMs: 0 });

/** Lo que lleva el tramo que corre: la hora de ahora menos la de inicio. Si el reloj retrocedió, cero. */
const delTramo = (c: CronometroDelCardio, ahora: number): number => (c.estado === 'corriendo' ? Math.max(0, ahora - c.desde) : 0);

/** «Pausa»: lo que llevaba el tramo pasa a lo acumulado. En pausa, no cambia nada. */
export function pausarElCardio(c: CronometroDelCardio, ahora: number): CronometroDelCardio {
  return c.estado === 'corriendo' ? { estado: 'en-pausa', acumuladoMs: c.acumuladoMs + delTramo(c, ahora) } : c;
}

/** «Seguir»: un tramo nuevo desde ahora, con lo acumulado. Corriendo, no cambia nada. */
export function seguirElCardio(c: CronometroDelCardio, ahora: number): CronometroDelCardio {
  return c.estado === 'en-pausa' ? { estado: 'corriendo', desde: ahora, acumuladoMs: c.acumuladoMs } : c;
}

/** Lo medido hasta ahora, en ms, sin las pausas. */
export const transcurridoDelCardio = (c: CronometroDelCardio, ahora: number): number => c.acumuladoMs + delTramo(c, ahora);

/** «32:10», o «1:02:30» con horas: lo que muestra el cronómetro. */
export const relojDelCardio = (c: CronometroDelCardio, ahora: number): string => textoDeTiempo(Math.floor(transcurridoDelCardio(c, ahora) / 1000));

/**
 * «Terminar»: los segundos que se registran, redondeados. Sin un segundo medido no hay qué registrar (`sin-tiempo`); con
 * más de diez horas (el máximo de `durationSeconds`), la persona escribe cuánto duró (`muy-largo`): nunca se recorta.
 */
export function segundosAlTerminarElCardio(c: CronometroDelCardio, ahora: number): { readonly ok: true; readonly segundos: number } | { readonly ok: false; readonly motivo: 'sin-tiempo' | 'muy-largo' } {
  const segundos = Math.round(transcurridoDelCardio(c, ahora) / 1000);
  if (segundos < 1) return { ok: false, motivo: 'sin-tiempo' };
  if (segundos > MAXIMO_DE_SEGUNDOS) return { ok: false, motivo: 'muy-largo' };
  return { ok: true, segundos };
}

/**
 * La serie del cardio que se registra: solo la duración, medida o escrita (DL-161), sin carga, repeticiones ni RIR.
 * `TYPED`: no es «como el plan» (la duración real no es un valor del plan) y no lleva procedencia (no hay valores).
 */
export function serieDelCardio(setIndex: number, segundos: number): SerieEjecutadaApi {
  return { setIndex, load: null, completedRepetitions: null, rir: null, perceivedExertion: null, recordedAs: 'TYPED', durationSeconds: segundos };
}

/** La duración escrita a mano («32:10», «1:02:30» o «45» segundos), para cuando no se cronometró. Vacío o cero, no. */
export function leerLaDuracionDelCardio(texto: string): { readonly ok: true; readonly segundos: number } | { readonly ok: false; readonly error: string } {
  const leida = leerTiempo(texto);
  if (!leida.ok) return leida;
  if (leida.segundos === null || leida.segundos < 1) return { ok: false, error: TEXTOS_DEL_CARDIO.escribiUnaDuracion };
  return { ok: true, segundos: leida.segundos };
}

/** El cardio de la prescripción y su primera serie, o `null` si no es de cardio: entonces va la tabla de siempre. */
export function cardioDeLaPrescripcion(p: PrescripcionConObjetivos): { readonly indicado: string; readonly setIndex: number } | null {
  const c = cardioDe(p);
  if (!c) return null;
  return { indicado: cardioEnPalabras(c), setIndex: p.sets[0]?.setIndex ?? 1 };
}

/** Los textos del cardio en la sesión. Describen lo indicado y lo medido; no comparan ni califican. */
export const TEXTOS_DEL_CARDIO = {
  titulo: 'Cardio',
  indicado: 'Indicado',
  medido: 'Tiempo',
  empezar: 'Empezar',
  pausa: 'Pausa',
  seguir: 'Seguir',
  terminar: 'Terminar',
  enPausa: 'En pausa',
  sigueContando: 'Sigue contando con la pantalla apagada o con la app en segundo plano.',
  registrado: 'Registrado',
  deshacer: 'Deshacer',
  loEscriboYo: 'Escribir cuánto duró',
  usarElCronometro: 'Usar el cronómetro',
  duracion: 'Cuánto duró',
  ayudaDeLaDuracion: 'Minutos y segundos (32:10) o con horas (1:02:30).',
  registrar: 'Registrar',
  escribiUnaDuracion: 'Escribí cuánto duró, por ejemplo 32:10.',
  sinTiempo: 'El cronómetro todavía no midió un segundo: no hay qué registrar.',
  muyLargo: 'Pasaron más de diez horas: escribí cuánto duró.',
  otroDia: 'Otro día no se cronometra: escribí cuánto duró.',
  empezado: 'Cronómetro del cardio en marcha',
  pausado: 'Cronómetro del cardio en pausa',
  registradoAnuncio: (tiempo: string) => `Cardio registrado: ${tiempo}`,
  paraLeer: (tiempo: string) => `Tiempo del cardio: ${tiempo}`,
} as const;
