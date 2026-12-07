/**
 * DL-229 (decisión de Dirección del 2026-12-07): la sesión de la APK se renueva sola mientras se usa y pide entrar de nuevo
 * recién después de 7 días sin abrir la app, con un tope absoluto desde el inicio de sesión (90 días, a ratificar). Acá,
 * la cuenta del dominio: qué da cada renovación, cuándo vence y hasta cuándo autentica una sesión renovada.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IniciarSesionResponseSchema, RenovarSesionRequestSchema, RenovarSesionResponseSchema } from './contratos';
import { OPERACIONES } from './openapi';
import {
  DURACION_DE_SESION_MS,
  estadoDeLaRenovacion,
  TOPE_ABSOLUTO_DE_LA_SESION_RENOVABLE_MS,
  topeAbsolutoDeLaSesion,
  vencimientoEfectivo,
  VENTANA_DE_INACTIVIDAD_DE_LA_APK_MS,
  vigenciaDeLaRenovacion,
} from './sesion';

const HORA = 3_600_000;
const DIA = 24 * HORA;
const INICIO = new Date('2026-12-07T10:00:00.000Z');
const en = (ms: number) => new Date(INICIO.getTime() + ms);

test('DL-229 · los plazos: 12 h cada token, 7 días sin usar la app y el tope absoluto de 90 días (a ratificar)', () => {
  assert.equal(DURACION_DE_SESION_MS, 12 * HORA);
  assert.equal(VENTANA_DE_INACTIVIDAD_DE_LA_APK_MS, 7 * DIA);
  assert.equal(TOPE_ABSOLUTO_DE_LA_SESION_RENOVABLE_MS, 90 * DIA);
  assert.equal(topeAbsolutoDeLaSesion(INICIO).toISOString(), en(90 * DIA).toISOString());
});

test('DL-229 · cada renovación da un token de 12 h y corre la ventana de inactividad a 7 días desde ese momento', () => {
  const alIniciar = vigenciaDeLaRenovacion(INICIO, INICIO);
  assert.deepEqual(alIniciar, { accesoHasta: en(12 * HORA), renovableHasta: en(7 * DIA) });
  // Seis días después, la ventana se corre: vale 7 días desde la renovación, no desde el inicio.
  const despues = vigenciaDeLaRenovacion(INICIO, en(6 * DIA));
  assert.deepEqual(despues, { accesoHasta: en(6 * DIA + 12 * HORA), renovableHasta: en(13 * DIA) });
});

test('DL-229 · cerca del tope absoluto, la ventana no lo pasa; el último token dura sus 12 h (no se corta un entrenamiento)', () => {
  const casiAlTope = vigenciaDeLaRenovacion(INICIO, en(90 * DIA - 3 * HORA));
  assert.deepEqual(casiAlTope, { accesoHasta: en(90 * DIA + 9 * HORA), renovableHasta: en(90 * DIA) });
  const unaSemanaAntes = vigenciaDeLaRenovacion(INICIO, en(85 * DIA));
  assert.equal(unaSemanaAntes.accesoHasta.toISOString(), en(85 * DIA + 12 * HORA).toISOString());
  assert.equal(unaSemanaAntes.renovableHasta.toISOString(), en(90 * DIA).toISOString());
});

test('DL-229 · la ventana de inactividad: el secreto vale hasta 7 días sin uso; al llegar, vence', () => {
  const { renovableHasta } = vigenciaDeLaRenovacion(INICIO, en(2 * DIA));
  assert.equal(estadoDeLaRenovacion({ inicioDeLaSesion: INICIO, renovableHasta, ahora: en(9 * DIA - 1) }), 'vigente');
  assert.equal(estadoDeLaRenovacion({ inicioDeLaSesion: INICIO, renovableHasta, ahora: en(9 * DIA) }), 'vencida-por-inactividad');
});

test('DL-229 · el tope absoluto: aunque la app se use todos los días, a los 90 días hay que volver a entrar', () => {
  // La última renovación fue ayer: la ventana de inactividad está abierta, pero el tope manda.
  const { renovableHasta } = vigenciaDeLaRenovacion(INICIO, en(89 * DIA));
  assert.equal(estadoDeLaRenovacion({ inicioDeLaSesion: INICIO, renovableHasta, ahora: en(90 * DIA - 1) }), 'vigente');
  assert.equal(estadoDeLaRenovacion({ inicioDeLaSesion: INICIO, renovableHasta: en(100 * DIA), ahora: en(90 * DIA) }), 'vencida-por-tope');
});

test('DL-229 · una sesión renovada autentica hasta el último acceso que dio su cadena; sin renovar, hasta su vencimiento', () => {
  const expiraEn = en(12 * HORA);
  assert.equal(vencimientoEfectivo(expiraEn, null), expiraEn);
  assert.equal(vencimientoEfectivo(expiraEn, undefined), expiraEn);
  const cadena = (accesoHasta: Date, renovableHasta = en(9 * DIA)) => ({ accesoHasta, renovableHasta });
  assert.equal(vencimientoEfectivo(expiraEn, cadena(en(3 * DIA))).toISOString(), en(3 * DIA).toISOString());
  // Un acceso anterior nunca acorta la sesión.
  assert.equal(vencimientoEfectivo(expiraEn, cadena(en(HORA))), expiraEn);
  // Revisión del PR 378: el token que se volvió a firmar en un reintento vale hasta su vencimiento, si no pasa de 12 horas
  // después de lo que la cadena podía renovar; uno anterior, o sin cadena, no cambia nada.
  assert.equal(vencimientoEfectivo(expiraEn, cadena(en(13 * HORA), en(7 * DIA)), en(30 * HORA)).toISOString(), en(30 * HORA).toISOString());
  assert.equal(vencimientoEfectivo(expiraEn, cadena(en(13 * HORA), en(7 * DIA)), en(7 * DIA + 12 * HORA)).toISOString(), en(7 * DIA + 12 * HORA).toISOString());
  assert.equal(vencimientoEfectivo(expiraEn, cadena(en(13 * HORA), en(7 * DIA)), en(7 * DIA + 12 * HORA + 1000)).toISOString(), en(13 * HORA).toISOString());
  assert.equal(vencimientoEfectivo(expiraEn, cadena(en(13 * HORA)), en(HORA)).toISOString(), en(13 * HORA).toISOString());
  assert.equal(vencimientoEfectivo(expiraEn, null, en(30 * HORA)), expiraEn);
});

test('DL-229 · el contrato: el primer secreto llega solo en `renewal`, y la renovación pide el par de secretos', () => {
  const sesion = { id: '6f1c1a4e-0000-4000-8000-0000000000a1', expiresAt: en(12 * HORA).toISOString(), renewable: false, accessToken: 'token-sintetico', tokenType: 'Bearer' as const };
  const actor = { identityId: '6f1c1a4e-0000-4000-8000-0000000000a2', accountOperationalState: 'OPERATIVA' as const };
  // Sin el campo, como la recibe la APK anterior y el website.
  assert.ok(IniciarSesionResponseSchema.safeParse({ data: { session: sesion, actor } }).success);
  const secreto = 'a'.repeat(43);
  assert.ok(IniciarSesionResponseSchema.safeParse({ data: { session: { ...sesion, renewable: true, renewal: { secret: secreto, renewableUntil: en(7 * DIA).toISOString() } }, actor } }).success);
  // Un secreto con otra forma no es un secreto.
  assert.equal(RenovarSesionRequestSchema.safeParse({ secret: 'corto', nextSecret: secreto }).success, false);
  assert.equal(RenovarSesionRequestSchema.safeParse({ secret: secreto, nextSecret: `${'b'.repeat(42)}=` }).success, false);
  assert.ok(RenovarSesionRequestSchema.safeParse({ secret: secreto, nextSecret: 'b'.repeat(43) }).success);
  assert.equal(RenovarSesionRequestSchema.safeParse({ secret: secreto, nextSecret: 'b'.repeat(43), otro: 1 }).success, false);
  const renovada = { ...sesion, renewable: true, renewableUntil: en(7 * DIA).toISOString() };
  assert.ok(RenovarSesionResponseSchema.safeParse({ data: { session: renovada, actor } }).success);
  assert.equal(RenovarSesionResponseSchema.safeParse({ data: { session: { ...renovada, renewable: false }, actor } }).success, false);
  // La operación está declarada, pública (el token puede haber vencido) y con su fuente.
  const op = OPERACIONES.find((o) => o.id === 'API-ACC-02-RENOVACION');
  assert.ok(op);
  assert.equal(op.metodo, 'post');
  assert.equal(op.ruta, '/auth/sessions/renew');
  assert.equal(op.autenticacion, 'PUBLIC');
  assert.ok(op.fuente.includes('DL-229'));
});
