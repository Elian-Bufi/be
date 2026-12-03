/**
 * DL-218 · la cuenta y sus roles (TEST-CTA-01 a 04): los entornos de una cuenta, en qué entorno está cada ruta, la sesión en
 * una frase y los textos nuevos.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAPACIDAD_DE_ADMINISTRACION,
  CAPACIDAD_DEL_ESPACIO_PROFESIONAL,
  cierreDeLaSesion,
  COPY_CUENTA,
  COPY_PARA_QUE_VENIS,
  ENTORNO,
  entornoDeLaRuta,
  entornosDeLaCuenta,
  RELEER_AL_VOLVER_DESPUES_DE_MS,
  RELEER_LOS_ROLES_CADA_MS,
} from './cuenta-y-roles';
import { COPY_ADMINISTRACION } from './copy-administracion';
import { COPY_PEDIDOS_PARA_SER_PROFESIONAL, COPY_SER_PROFESIONAL, pareceUnPdf, problemaDelCertificado } from './pedido-para-ser-profesional';
import { LIMITES_DE_MEDIO } from './contratos-medios';
import { terminosProhibidosDeAdministracionEn } from './terminos-de-administracion';

const BA = 'America/Argentina/Buenos_Aires';

test('TEST-CTA-01 · los entornos: la persona siempre; el espacio profesional y Administración, solo si la API los informa', () => {
  assert.deepEqual(entornosDeLaCuenta([]), ['PERSONA']);
  assert.deepEqual(entornosDeLaCuenta([CAPACIDAD_DEL_ESPACIO_PROFESIONAL]), ['PERSONA', 'PROFESIONAL']);
  assert.deepEqual(entornosDeLaCuenta([CAPACIDAD_DE_ADMINISTRACION, CAPACIDAD_DEL_ESPACIO_PROFESIONAL]), ['PERSONA', 'PROFESIONAL', 'ADMINISTRACION']);
  // Una capacidad que no se conoce no abre nada.
  assert.deepEqual(entornosDeLaCuenta(['OTRA_COSA']), ['PERSONA']);
  assert.equal(ENTORNO.PERSONA.nombre, 'Mi seguimiento');
  assert.equal(ENTORNO.PERSONA.href, '/account/home');
  assert.equal(ENTORNO.PROFESIONAL.nombre, 'Espacio profesional');
  assert.equal(ENTORNO.PROFESIONAL.href, '/pro');
  assert.equal(ENTORNO.ADMINISTRACION.nombre, 'Administración');
});

test('TEST-CTA-02 · cada ruta, en su entorno: /pro es el profesional, /admin Administración y lo demás, la persona', () => {
  for (const r of ['/pro', '/pro/', '/pro/templates', '/pro?vista=x', '/pro/advisees']) assert.equal(entornoDeLaRuta(r), 'PROFESIONAL', r);
  for (const r of ['/admin', '/admin/foods', '/admin?x=1']) assert.equal(entornoDeLaRuta(r), 'ADMINISTRACION', r);
  for (const r of ['/account', '/account/home', '/', '/login', '/profesionales', '/project', '/administrar']) assert.equal(entornoDeLaRuta(r), 'PERSONA', r);
  // Los roles se releen seguido mientras hay un pedido esperando, y no de más al volver a la pestaña.
  assert.ok(RELEER_LOS_ROLES_CADA_MS <= 5 * 60 * 1000 && RELEER_LOS_ROLES_CADA_MS >= 60 * 1000);
  assert.ok(RELEER_AL_VOLVER_DESPUES_DE_MS < RELEER_LOS_ROLES_CADA_MS);
});

test('TEST-CTA-03 · la sesión en una frase: «hoy», «mañana» o la fecha, con la hora en 24 horas', () => {
  const ahora = new Date('2026-12-03T15:00:00-03:00');
  assert.equal(cierreDeLaSesion('2026-12-03T21:57:00-03:00', ahora, BA), 'Tu sesión se cierra sola hoy a las 21:57; después volvés a entrar.');
  assert.equal(cierreDeLaSesion('2026-12-04T03:05:00-03:00', ahora, BA), 'Tu sesión se cierra sola mañana a las 03:05; después volvés a entrar.');
  assert.equal(cierreDeLaSesion('2026-12-06T09:00:00-03:00', ahora, BA), 'Tu sesión se cierra sola el 6 de diciembre a las 09:00; después volvés a entrar.');
  // El día es el de la zona de quien lee, no el de UTC: a las 23:30 de Buenos Aires ya es mañana en UTC.
  assert.equal(cierreDeLaSesion('2026-12-04T02:30:00Z', new Date('2026-12-03T20:00:00-03:00'), BA), 'Tu sesión se cierra sola hoy a las 23:30; después volvés a entrar.');
  // Fin de mes y de año.
  assert.equal(cierreDeLaSesion('2027-01-01T08:00:00-03:00', new Date('2026-12-31T22:00:00-03:00'), BA), 'Tu sesión se cierra sola mañana a las 08:00; después volvés a entrar.');
});

test('TEST-CTA-05 · el certificado: PDF o foto, hasta 10 MB, y un PDF que de verdad lo es', () => {
  assert.equal(problemaDelCertificado({ type: 'application/pdf', size: 1000 }), null);
  for (const t of ['image/jpeg', 'image/png', 'image/webp']) assert.equal(problemaDelCertificado({ type: t, size: 1000 }), null, t);
  assert.equal(problemaDelCertificado({ type: 'image/gif', size: 1000 }), 'TIPO');
  assert.equal(problemaDelCertificado({ type: 'application/msword', size: 1000 }), 'TIPO');
  assert.equal(problemaDelCertificado({ type: 'application/pdf', size: 0 }), 'VACIO');
  assert.equal(problemaDelCertificado({ type: 'application/pdf', size: LIMITES_DE_MEDIO.bytesMaximos }), null);
  assert.equal(problemaDelCertificado({ type: 'application/pdf', size: LIMITES_DE_MEDIO.bytesMaximos + 1 }), 'TAMANO');
  const pdf = (texto: string) => new TextEncoder().encode(texto);
  assert.equal(pareceUnPdf(pdf('%PDF-1.7\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n')), true);
  assert.equal(pareceUnPdf(pdf('%PDF-2.0\n' + 'x'.repeat(5000) + '\n%%EOF')), true);
  // Basura antes de la cabecera, dentro del primer kilobyte: la norma la admite.
  assert.equal(pareceUnPdf(pdf('﻿basura %PDF-1.4\n...\n%%EOF')), true);
  // Una imagen o un texto con el tipo cambiado no pasan.
  assert.equal(pareceUnPdf(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1])), false);
  assert.equal(pareceUnPdf(pdf('Hola, esto no es un PDF aunque diga %%EOF')), false);
  assert.equal(pareceUnPdf(pdf('%PDF-1.7 sin el final')), false);
  assert.equal(pareceUnPdf(pdf('%PDF-9.9\n%%EOF')), false);
  assert.equal(pareceUnPdf(pdf('x'.repeat(2000) + '%PDF-1.7\n%%EOF')), false, 'la cabecera, después del primer kilobyte');
  assert.equal(pareceUnPdf(new Uint8Array(0)), false);
});

test('TEST-CTA-04 · los textos: rioplatenses, sin calificar, y la diferencia entre suspender y retirar', () => {
  assert.equal(COPY_PARA_QUE_VENIS.pregunta, '¿Para qué venís a BE?');
  assert.equal(COPY_PARA_QUE_VENIS.SEGUIMIENTO, 'Llevar mi seguimiento con profesionales');
  assert.equal(COPY_PARA_QUE_VENIS.PROFESIONAL, 'Acompañar a personas como profesional');
  assert.equal(COPY_CUENTA.tuCuenta, 'Tu cuenta');
  assert.equal(COPY_CUENTA.comoPersona, 'Como persona');
  assert.equal(COPY_CUENTA.comoProfesional, 'Como profesional');
  assert.equal(COPY_CUENTA.noCertifica, 'Habilitar para operar en BE no es certificar una matrícula.');
  assert.equal(COPY_SER_PROFESIONAL.tarjeta, 'Tu pedido como profesional');
  const D = COPY_ADMINISTRACION.diferenciaDeLasDecisiones;
  assert.match(D.SUSPEND, /pausa la verificación/);
  assert.match(D.SUSPEND, /Rehabilitar/);
  assert.match(D.WITHDRAW_ENABLEMENT, /credencial sigue verificada/);
  assert.match(D.WITHDRAW_ENABLEMENT, /Conceder/);
  assert.equal(D.lasDos, 'Las dos cortan al instante y conservan la historia y los vínculos.');
  const textos = [
    ...Object.values(COPY_CUENTA),
    ...Object.values(COPY_PARA_QUE_VENIS),
    ...Object.values(D),
    ...Object.values(COPY_SER_PROFESIONAL).flatMap((v) => (typeof v === 'string' ? [v] : typeof v === 'function' ? [(v as (x: string) => string)('X')] : Object.values(v))),
    ...Object.values(COPY_PEDIDOS_PARA_SER_PROFESIONAL).flatMap((v) => (typeof v === 'string' ? [v] : [(v as (x: string) => string)('X')])),
  ];
  for (const t of textos) {
    assert.doesNotMatch(t, /\b(puedes|tienes|debes|quieres|aprobad[oa]|rechazad[oa]|excelente|perfecto)\b/i, t);
    assert.deepEqual(terminosProhibidosDeAdministracionEn(t), [], t);
  }
});
