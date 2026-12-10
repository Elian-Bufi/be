/**
 * La sesión vive en memoria, fuera del árbol de React (2026-10-03).
 *
 * Android vuelve a crear la pantalla de la app cuando cambia el tamaño de letra o de visualización, el idioma o la
 * negrita del sistema: esos cambios no están en `configChanges`. React monta todo de nuevo y el estado de los
 * componentes se pierde, aunque el proceso y el motor de JavaScript sigan vivos. Mientras la sesión estuvo en el estado
 * de la raíz, cambiar el tamaño de letra devolvía a la bienvenida. Guardada acá, sobrevive a eso, junto con la pantalla
 * en la que se estaba.
 *
 * **No sobrevive a la muerte del proceso.** Este módulo no guarda nada: si el sistema cierra el proceso, o la persona
 * cierra la app desde Recientes, vuelve a empezar vacío. Para ese caso está la credencial guardada
 * (`sesion-persistente.ts`, DL-012): al abrir, la raíz la verifica con la API antes de mostrar nada protegido.
 *
 * **Cuándo vence.** Lo dice la API: `expiresAt`. La duración se mide contra el reloj del servidor (la cabecera `Date`
 * de la respuesta del inicio de sesión), así un reloj del teléfono adelantado o atrasado no la cambia. El tiempo que
 * pasa se mide con un reloj monótono (`performance.now()`). Ese reloj puede quedarse corto si el teléfono duerme, pero
 * nunca se adelanta. Así la app nunca da por vencida una sesión antes que la API. Si se queda corta, el próximo pedido
 * recibe `SESSION_EXPIRED` y la app lo dice igual. Sin la cabecera, se compara `expiresAt` con el reloj del teléfono y
 * el aviso no dice cuánto duraba.
 *
 * **Con el teléfono dormido**, el reloj monótono se detiene. Si al volver el reloj de pared dice que ya pasó la vigencia,
 * la sesión *pudo* vencer (`quizasVencida`). Entonces la app no lo declara, pero ninguna pantalla conserva lo
 * confirmado: todas vuelven a verificar con la API. Sin red no se muestra nada protegido, y con red la API decide.
 *
 * **DL-229 · la sesión renovable** (la APK que declara `session-renewal-1`) no vence en el teléfono: se renueva sola
 * (`renovacion-de-sesion.ts`) y la termina solo una respuesta definitiva de la API (vencida a los 7 días sin uso o al
 * tope, revocada o no válida). Por eso `restanteMs` no le pone fin y `quizasVencida` nunca la sospecha vencida: el token
 * con el que la app pide cada cosa es el vigente, aunque el de la sesión en memoria sea el primero.
 */
import type { Ruta } from './navegacion';

export interface Sesion {
  readonly token: string;
  readonly identidadId: string;
  /** Cuánto dura esta sesión según la API (`expiresAt` menos la hora del servidor al iniciarla); `null` si no se supo. */
  readonly vigenciaMs: number | null;
  /** `performance.now()` al iniciar la sesión. */
  readonly inicioMonotono: number;
  /** `Date.now()` al iniciar la sesión: solo para sospechar un vencimiento mientras el teléfono dormía. */
  readonly inicioReloj: number;
  /** `expiresAt` en el reloj del teléfono: solo para cuando no se conoce la vigencia. */
  readonly expiraEnReloj: number;
  /** DL-229: la sesión se renueva sola y no vence en el teléfono. Ausente: la de siempre, que vence a las 12 h. */
  readonly renovable?: boolean;
}

/** Más de esto no es una sesión de BE (DL-012 fija ≤ 24 h): una cuenta así viene de una cabecera rota. */
const VIGENCIA_MAXIMA_CREIBLE_MS = 48 * 3_600_000;

/** La sesión que devolvió el inicio de sesión, con su vigencia medida contra el reloj del servidor. */
export function crearSesion(datos: { token: string; identidadId: string; expiresAt: string; fechaDelServidor?: string | null; renovable?: boolean }, ahoraMonotono: number, ahoraReloj: number): Sesion {
  const expira = Date.parse(datos.expiresAt);
  const servidor = datos.fechaDelServidor ? Date.parse(datos.fechaDelServidor) : Number.NaN;
  const vigencia = expira - servidor;
  const vigenciaMs = Number.isFinite(vigencia) && vigencia > 0 && vigencia <= VIGENCIA_MAXIMA_CREIBLE_MS ? vigencia : null;
  return { token: datos.token, identidadId: datos.identidadId, vigenciaMs, inicioMonotono: ahoraMonotono, inicioReloj: ahoraReloj, expiraEnReloj: expira, ...(datos.renovable ? { renovable: true } : {}) };
}

/**
 * Si el reloj de pared dice que ya pasó la vigencia. No alcanza para declarar el vencimiento, porque ese reloj se puede
 * mover. Alcanza para no mostrar nada sin volver a preguntarle a la API. Una sesión renovable no vence así (DL-229).
 */
export function quizasVencida(sesion: Sesion, ahoraReloj: number): boolean {
  if (sesion.renovable) return false;
  return sesion.vigenciaMs === null ? sesion.expiraEnReloj <= ahoraReloj : ahoraReloj - sesion.inicioReloj >= sesion.vigenciaMs;
}

/** Lo que le queda a la sesión, en ms (≤ 0: venció). Una sesión renovable no vence en el teléfono: infinito (DL-229). */
export function restanteMs(sesion: Sesion, ahoraMonotono: number, ahoraReloj: number): number {
  if (sesion.renovable) return Number.POSITIVE_INFINITY;
  return sesion.vigenciaMs === null ? sesion.expiraEnReloj - ahoraReloj : sesion.vigenciaMs - (ahoraMonotono - sesion.inicioMonotono);
}

/**
 * El aviso de una sesión vencida: dice cuánto duraba solo si lo dijo la API. La renovable (DL-229) no dura un plazo fijo:
 * vence por no usar la app, o al tope, y el aviso no inventa cuál.
 */
export function avisoDeVencimiento(sesion: Pick<Sesion, 'vigenciaMs' | 'renovable'> | null): string {
  if (!sesion || sesion.vigenciaMs === null || sesion.renovable) return 'Tu sesión venció. Iniciá sesión para continuar.';
  const horas = Math.round(sesion.vigenciaMs / 3_600_000);
  const duracion = horas >= 1 ? `${horas} ${horas === 1 ? 'hora' : 'horas'}` : `${Math.max(1, Math.round(sesion.vigenciaMs / 60_000))} minutos`;
  return `Tu sesión venció: duraba ${duracion}. Iniciá sesión para continuar.`;
}

let recordada: { readonly sesion: Sesion; readonly ruta: Ruta } | null = null;

export type SesionAlMontar = { readonly estado: 'vigente'; readonly sesion: Sesion; readonly ruta: Ruta } | { readonly estado: 'vencida'; readonly sesion: Sesion } | { readonly estado: 'ninguna' };

/**
 * Lo que encuentra la raíz al montarse:
 * - la sesión que seguía viva en el proceso;
 * - una que venció mientras tanto, comprobado con su propia vigencia;
 * - o nada, si el proceso es nuevo.
 */
export function sesionAlMontar(ahoraMonotono: number, ahoraReloj: number): SesionAlMontar {
  if (!recordada) return { estado: 'ninguna' };
  if (restanteMs(recordada.sesion, ahoraMonotono, ahoraReloj) <= 0) return { estado: 'vencida', sesion: recordada.sesion };
  return { estado: 'vigente', sesion: recordada.sesion, ruta: recordada.ruta };
}

export function recordarSesion(sesion: Sesion, ruta: Ruta): void {
  recordada = { sesion, ruta };
}

export function olvidarSesion(): void {
  recordada = null;
}

/** DL-226: si hay una sesión en el proceso (la pantalla «Algo salió mal» ofrece volver a Inicio o al principio). */
export const hayUnaSesionRecordada = (): boolean => recordada !== null;

/**
 * DL-226: «Volver a Inicio» desde «Algo salió mal». La raíz se vuelve a montar con la sesión del proceso, pero en Inicio
 * y no en la pantalla que falló al dibujarse. Sin sesión, no hay nada que cambiar.
 */
export function volverAlInicioAlMontar(): void {
  if (recordada) recordada = { sesion: recordada.sesion, ruta: { nombre: 'inicio' } };
}
