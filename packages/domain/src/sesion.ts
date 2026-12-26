/**
 * Estado de sesión — artefacto de infraestructura, no término del 06 («B-01 no define … sesión física», 06:1839).
 * 08 §26.1: «Toda sesión es revocable server-side». 07 §43-bis: tabla de sesiones + tokenVersion por cuenta.
 * Estados como enum con lista blanca, nunca booleanos (regla de schema del proyecto). DEUDA_LEGAJO DL-012.
 * La expiración no es un estado: se deriva de `expiraEn` (una sesión ACTIVA vencida no autentica).
 */
import type { TransicionDeclarada } from './estado-operativo-de-cuenta';

export const EstadoDeSesion = {
  ACTIVA: 'ACTIVA',
  /** El titular finalizó la sesión (UC-P26, API-ACC-03). */
  FINALIZADA: 'FINALIZADA',
  /** Revocada por el servidor: revocar todas (API-ACC-04), cierre o suspensión de cuenta (08 §26.3). */
  REVOCADA: 'REVOCADA',
} as const;
export type EstadoDeSesion = (typeof EstadoDeSesion)[keyof typeof EstadoDeSesion];

export type TransicionDeSesion = 'FinalizarSesion' | 'RevocarSesion';

export const TRANSICIONES_DE_SESION: readonly TransicionDeclarada<EstadoDeSesion, TransicionDeSesion>[] = [
  { transicion: 'FinalizarSesion', origen: 'ACTIVA', destino: 'FINALIZADA', evento: 'SesionFinalizada' },
  { transicion: 'RevocarSesion', origen: 'ACTIVA', destino: 'REVOCADA', evento: 'SesionRevocada' },
];

/** Motivo de revocación registrado con la sesión (08 §26.3). */
export const MotivoDeRevocacionDeSesion = {
  REVOCACION_POR_TITULAR: 'REVOCACION_POR_TITULAR',
  CIERRE_DE_CUENTA: 'CIERRE_DE_CUENTA',
  SUSPENSION_DE_CUENTA: 'SUSPENSION_DE_CUENTA',
  /** WP-ADMINISTRACION (DL-155): cinco códigos fallidos del segundo factor en una sesión administrativa. */
  SEGUNDO_FACTOR_FALLIDO: 'SEGUNDO_FACTOR_FALLIDO',
  /** WP-ADMINISTRACION: al incorporarse como administradora, una identidad pierde sus sesiones comunes. */
  INCORPORACION_ADMINISTRATIVA: 'INCORPORACION_ADMINISTRATIVA',
  /** WP-ADMINISTRACION: el operador restableció el segundo factor. */
  SEGUNDO_FACTOR_RESTABLECIDO: 'SEGUNDO_FACTOR_RESTABLECIDO',
  /** WP-ADMINISTRACION: el operador retiró el rol administrativo. */
  ROL_ADMINISTRATIVO_RETIRADO: 'ROL_ADMINISTRATIVO_RETIRADO',
  /**
   * WP-ADMINISTRACION (revisión de seguridad del 2026-10-25): el administrador reemplazó su autenticador o generó códigos
   * de recuperación nuevos; sus otras sesiones administrativas dejan de valer.
   */
  CREDENCIALES_ADMINISTRATIVAS_RENOVADAS: 'CREDENCIALES_ADMINISTRATIVAS_RENOVADAS',
  /** UF-03 de WP-USO-FINAL (DL-169): la persona definió una contraseña nueva con un código de recuperación (08 §26.3). */
  RECUPERACION_DE_ACCESO: 'RECUPERACION_DE_ACCESO',
  /** UF-03 (UF-D9): Administración emitió un código de recuperación asistida; las sesiones de la cuenta terminan. */
  RECUPERACION_ASISTIDA: 'RECUPERACION_ASISTIDA',
  /**
   * DL-229: un secreto de renovación de la APK que ya se había reemplazado volvió a presentarse, sin el secreto que lo
   * reemplazó. Es una copia: la sesión entera (su familia de secretos y sus tokens) deja de valer.
   */
  RENOVACION_REUTILIZADA: 'RENOVACION_REUTILIZADA',
  /** DL-262: se quitó la clave de conexión con la que se había abierto. */
  CLAVE_DE_CONEXION_QUITADA: 'CLAVE_DE_CONEXION_QUITADA',
} as const;
export type MotivoDeRevocacionDeSesion = (typeof MotivoDeRevocacionDeSesion)[keyof typeof MotivoDeRevocacionDeSesion];

/**
 * Parámetros de sesión (decisiones técnicas T5/T6 de WP-02; 08 §26.2 tope ≤ 24 h). Desde DL-229 es también lo que vale
 * cada token de acceso de una sesión renovable de la APK: cada renovación da otro, de 12 h como mucho.
 */
export const DURACION_DE_SESION_MS = 12 * 60 * 60 * 1000;
export const VENTANA_DE_STEP_UP_MS = 10 * 60 * 1000;

// ─── DL-229: la sesión renovable de la APK ────────────────────────────────────────────────────────────────────────────

/**
 * DL-229 (decisión de Dirección del 2026-12-07): la sesión de la APK se renueva sola mientras se usa y pide entrar de
 * nuevo recién después de **7 días sin abrir la app**. Cada renovación corre la ventana: el secreto nuevo vale 7 días
 * desde ese momento.
 */
export const VENTANA_DE_INACTIVIDAD_DE_LA_APK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * DL-229, **a ratificar por Dirección**: el tope absoluto de una sesión renovable, contado desde que se inició sesión.
 * Pasado este plazo hay que volver a entrar aunque la app se use todos los días: renovar no es autenticarse de nuevo, y
 * una credencial copiada no puede vivir para siempre. 90 días es la propuesta técnica.
 */
export const TOPE_ABSOLUTO_DE_LA_SESION_RENOVABLE_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * DL-229 (revisión del PR 378): un secreto ya reemplazado que vuelve con OTRO siguiente dentro de este plazo desde la
 * rotación, sin que la cadena haya seguido, es un pedido simultáneo del mismo teléfono: la API responde un conflicto que
 * se reintenta (409) en lugar de revocar. Pasado el plazo, o con la cadena ya seguida, es una copia.
 */
export const VENTANA_DE_RENOVACIONES_SIMULTANEAS_MS = 10_000;

/** Lo que da una renovación hecha en `ahora`: hasta cuándo vale el token nuevo y hasta cuándo se puede volver a renovar. */
export interface VigenciaDeLaRenovacion {
  /**
   * El vencimiento del token de acceso nuevo: 12 h. El tope absoluto frena las renovaciones, no el último token: así una
   * sesión que llega al tope en medio de un entrenamiento no se corta ahí (el token de esa renovación dura sus 12 h).
   */
  readonly accesoHasta: Date;
  /** Hasta cuándo se puede presentar el secreto nuevo: 7 días, sin pasar el tope absoluto. */
  readonly renovableHasta: Date;
}

/** El instante en que una sesión renovable llega a su tope absoluto (DL-229). */
export const topeAbsolutoDeLaSesion = (inicioDeLaSesion: Date): Date => new Date(inicioDeLaSesion.getTime() + TOPE_ABSOLUTO_DE_LA_SESION_RENOVABLE_MS);

/** DL-229: la vigencia que da una renovación (o el alta de la renovación al iniciar sesión) hecha en `ahora`. */
export function vigenciaDeLaRenovacion(inicioDeLaSesion: Date, ahora: Date): VigenciaDeLaRenovacion {
  const tope = topeAbsolutoDeLaSesion(inicioDeLaSesion).getTime();
  return {
    accesoHasta: new Date(ahora.getTime() + DURACION_DE_SESION_MS),
    renovableHasta: new Date(Math.min(ahora.getTime() + VENTANA_DE_INACTIVIDAD_DE_LA_APK_MS, tope)),
  };
}

/**
 * DL-229: si un secreto de renovación todavía se puede presentar en `ahora`. Vence a los 7 días sin uso (`renovableHasta`
 * del secreto vigente) o al llegar al tope absoluto desde el inicio de la sesión, lo que pase primero.
 */
export function estadoDeLaRenovacion(o: { readonly inicioDeLaSesion: Date; readonly renovableHasta: Date; readonly ahora: Date }): 'vigente' | 'vencida-por-inactividad' | 'vencida-por-tope' {
  const ahora = o.ahora.getTime();
  if (ahora >= topeAbsolutoDeLaSesion(o.inicioDeLaSesion).getTime()) return 'vencida-por-tope';
  if (ahora >= o.renovableHasta.getTime()) return 'vencida-por-inactividad';
  return 'vigente';
}

/**
 * DL-229: hasta cuándo autentica una sesión. La fila de la sesión no cambia (sus datos de emisión son inmutables): una
 * sesión renovada vale hasta el último acceso que dio su cadena de renovación, si es posterior.
 */
export function vencimientoEfectivo(
  expiraEn: Date,
  ultimaRenovacion: { readonly accesoHasta: Date; readonly renovableHasta: Date } | null | undefined,
  vencimientoDelToken?: Date | null,
): Date {
  const registrado = ultimaRenovacion && ultimaRenovacion.accesoHasta.getTime() > expiraEn.getTime() ? ultimaRenovacion.accesoHasta : expiraEn;
  // Revisión del PR 378: el reintento de una renovación cuya respuesta se perdió vuelve a firmar el token desde ese momento,
  // sin una fila nueva en la cadena (el secreto siguiente ya está ahí). Ese token vale hasta su propio vencimiento, que
  // nunca pasa de 12 horas después de lo que la cadena todavía podía renovar.
  if (!ultimaRenovacion || !vencimientoDelToken || vencimientoDelToken.getTime() <= registrado.getTime()) return registrado;
  return vencimientoDelToken.getTime() <= ultimaRenovacion.renovableHasta.getTime() + DURACION_DE_SESION_MS ? vencimientoDelToken : registrado;
}
