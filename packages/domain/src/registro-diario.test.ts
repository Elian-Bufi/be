/**
 * DL-209 · El registro diario de la persona (pasos, peso y horas de sueño): la parte pura que comparten la API, la APK y
 * el website.
 * - Los límites: los de la base, la API y el teclado son los mismos; el peso con hasta dos decimales y el sueño en cuartos.
 * - El teclado: coma o punto decimal, los puntos de miles en los pasos, «7:30» en el sueño; vacío es «sin dato».
 * - Cómo se muestra: «8.432», «72,4 kg», «7 h 30 min»; un faltante no es un cero.
 * - Los días: los 14 de la tabla, el que se puede cargar (ni el futuro ni más de 30 atrás) y el cuerpo que cambia un dato.
 * - Los contratos estrictos y el vocabulario: nada que califique.
 *
 * Mutaciones verificadas, cada una pone su prueba en rojo: aceptar 7,3 h de sueño; leer «8.432» como 8,432 pasos; contar
 * un día sin pasos como 0; dejar cargar mañana; pisar el peso al guardar los pasos.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COPY_REGISTRO_DIARIO,
  cuerpoParaGuardarElDato,
  cuerpoParaGuardarLaNota,
  diaCargable,
  diaVacio,
  filasDelRegistroDiario,
  GuardarDiaDelRegistroRequestSchema,
  LARGO_MAXIMO_DE_LA_NOTA_DEL_DIA,
  leerHorasDeSueno,
  leerPasos,
  leerPeso,
  MiRegistroDiarioResponseSchema,
  normalizarNotaDelDia,
  NotaDelDiaSchema,
  notaDelDiaValida,
  pesoValido,
  puntosDelDato,
  RegistroDiarioDeLaPersonaResponseSchema,
  suenoValido,
  terminosProhibidosEn,
  textoDePasos,
  textoDePeso,
  textoDeSueno,
  textoParaEditar,
  ultimosDiasCiviles,
} from './index';

test('TEST-DIA-D01 · el teclado: coma o punto, miles en los pasos, «7:30» en el sueño; vacío es sin dato; lo que no entra, con su motivo', () => {
  assert.deepEqual(leerPasos('8432'), { ok: true, valor: 8432 });
  assert.deepEqual(leerPasos('8.432'), { ok: true, valor: 8432 });
  assert.deepEqual(leerPasos(' 0 '), { ok: true, valor: 0 });
  assert.deepEqual(leerPasos(''), { ok: true, valor: null });
  for (const malo of ['8,4', '100001', '-3', '8.43', 'muchos']) assert.equal(leerPasos(malo).ok, false, malo);
  assert.deepEqual(leerPeso('72,4'), { ok: true, valor: 72.4 });
  assert.deepEqual(leerPeso('72.45'), { ok: true, valor: 72.45 });
  for (const malo of ['72,456', '19,9', '401', '72,4 kg']) assert.equal(leerPeso(malo).ok, false, malo);
  assert.deepEqual(leerHorasDeSueno('7,5'), { ok: true, valor: 7.5 });
  assert.deepEqual(leerHorasDeSueno('7:30'), { ok: true, valor: 7.5 });
  assert.deepEqual(leerHorasDeSueno('0'), { ok: true, valor: 0 });
  for (const malo of ['7,3', '7:20', '24,25', '7:75']) assert.equal(leerHorasDeSueno(malo).ok, false, malo);
  const r = leerHorasDeSueno('7,3');
  assert.equal(r.ok === false && r.motivo, COPY_REGISTRO_DIARIO.motivoSueno);
});

test('TEST-DIA-D02 · los límites son los mismos en el dominio y en el contrato', () => {
  assert.equal(pesoValido(20), true);
  assert.equal(pesoValido(400), true);
  assert.equal(pesoValido(72.45), true);
  assert.equal(pesoValido(72.456), false);
  assert.equal(suenoValido(24), true);
  assert.equal(suenoValido(7.25), true);
  assert.equal(suenoValido(7.3), false);
  const cuerpo = (extra: object) => GuardarDiaDelRegistroRequestSchema.safeParse({ expectedVersion: null, steps: null, weightKg: null, sleepHours: null, ...extra }).success;
  assert.equal(cuerpo({ steps: 100_000, weightKg: 72.45, sleepHours: 7.75 }), true);
  assert.equal(cuerpo({ steps: 100_001 }), false);
  assert.equal(cuerpo({ steps: 1.5 }), false);
  assert.equal(cuerpo({ weightKg: 72.456 }), false);
  assert.equal(cuerpo({ sleepHours: 7.3 }), false);
  assert.equal(cuerpo({ mood: 'bien' }), false);
});

test('TEST-DIA-D03 · cómo se muestra cada dato, y cómo vuelve al campo', () => {
  assert.equal(textoDePasos(8432), '8.432');
  assert.equal(textoDePasos(100000), '100.000');
  assert.equal(textoDePasos(0), '0');
  assert.equal(textoDePeso(72.4), '72,4 kg');
  assert.equal(textoDePeso(80), '80 kg');
  assert.equal(textoDePeso(72.45), '72,45 kg');
  assert.equal(textoDeSueno(7.5), '7 h 30 min');
  assert.equal(textoDeSueno(8), '8 h');
  assert.equal(textoDeSueno(0.75), '45 min');
  assert.equal(textoDeSueno(0), '0 min');
  assert.equal(textoParaEditar('peso', 72.4), '72,4');
  assert.equal(textoParaEditar('pasos', 8432), '8432');
  assert.equal(textoParaEditar('sueno', null), '');
});

test('TEST-DIA-D04 · los días: 14 hasta hoy, un hueco no es un cero, ni el futuro ni más de 30 atrás', () => {
  const dias = ultimosDiasCiviles('2026-12-02');
  assert.equal(dias.length, 14);
  assert.deepEqual([dias[0], dias[13]], ['2026-12-02', '2026-11-19']);
  const leidos = [
    { date: '2026-12-01', steps: 4000, weightKg: null, sleepHours: 7 },
    { date: '2026-11-30', steps: null, weightKg: null, sleepHours: null },
  ];
  const filas = filasDelRegistroDiario('2026-12-02', leidos);
  assert.equal(filas[0]!.dia, null);
  assert.equal(filas[1]!.dia?.steps, 4000);
  // Un día que la persona vació no es un día con ceros: es un día sin dato.
  assert.equal(filas[2]!.dia, null);
  assert.deepEqual(puntosDelDato(leidos, 'pasos'), [{ fecha: '2026-12-01', valor: 4000 }]);
  assert.deepEqual(puntosDelDato(leidos, 'peso'), []);
  assert.equal(diaCargable('2026-12-02', '2026-12-02'), true);
  assert.equal(diaCargable('2026-12-03', '2026-12-02'), false);
  assert.equal(diaCargable('2026-11-02', '2026-12-02'), true);
  assert.equal(diaCargable('2026-11-01', '2026-12-02'), false);
});

test('TEST-DIA-D05 · guardar un dato no toca los otros dos, y lleva la versión que se vio', () => {
  const vigente = { version: 'v2', steps: 8432, weightKg: 72.4, sleepHours: 7.5 };
  assert.deepEqual(cuerpoParaGuardarElDato(vigente, 'pasos', 9000), { expectedVersion: 'v2', steps: 9000, weightKg: 72.4, sleepHours: 7.5 });
  assert.deepEqual(cuerpoParaGuardarElDato(vigente, 'peso', null), { expectedVersion: 'v2', steps: 8432, weightKg: null, sleepHours: 7.5 });
  assert.deepEqual(cuerpoParaGuardarElDato(null, 'sueno', 6.25), { expectedVersion: null, steps: null, weightKg: null, sleepHours: 6.25 });
});

test('TEST-DIA-D06 · los contratos son estrictos y el registro va declarado por la persona', () => {
  const dia = { date: '2026-12-02', version: 'v1', steps: 8432, weightKg: null, sleepHours: 7.5, provenance: 'SELF_REPORTED', recordedAt: '2026-12-02T12:00:00.000Z' };
  const mio = { data: { today: '2026-12-02', days: [dia], sharing: { status: 'ACTIVE', receivingProfessionals: 1 } } };
  assert.equal(MiRegistroDiarioResponseSchema.safeParse(mio).success, true);
  assert.equal(MiRegistroDiarioResponseSchema.safeParse({ data: { ...mio.data, days: [{ ...dia, provenance: 'MEASURED' }] } }).success, false);
  const { version: _v, ...sinVersion } = dia;
  const delProfesional = { data: { sharedSince: '2026-12-01T10:00:00.000Z', visibleFrom: '2026-12-01', period: { start: '2026-11-19', end: '2026-12-02', timeZone: 'America/Argentina/Buenos_Aires' }, days: [{ ...sinVersion, note: null }] } };
  assert.equal(RegistroDiarioDeLaPersonaResponseSchema.safeParse(delProfesional).success, true);
  // DL-225: al profesional, la nota viene siempre (o null); a la persona, solo si su app la declara (puede faltar).
  assert.equal(RegistroDiarioDeLaPersonaResponseSchema.safeParse({ data: { ...delProfesional.data, days: [sinVersion] } }).success, false);
  assert.equal(MiRegistroDiarioResponseSchema.safeParse({ data: { ...mio.data, days: [{ ...dia, note: 'Hola' }] } }).success, true);
  assert.equal(MiRegistroDiarioResponseSchema.safeParse({ data: { ...mio.data, days: [{ ...dia, note: '' }] } }).success, false);
  // Desde cuándo ve es parte de la respuesta: la pantalla dice «desde el …» y no dibuja lo anterior como un faltante.
  const { visibleFrom: _d, ...sinDesde } = delProfesional.data;
  assert.equal(RegistroDiarioDeLaPersonaResponseSchema.safeParse({ data: sinDesde }).success, false);
  // El profesional no recibe la versión: las correcciones son de la persona.
  assert.equal(RegistroDiarioDeLaPersonaResponseSchema.safeParse({ data: { ...delProfesional.data, days: [dia] } }).success, false);
});

test('TEST-DIA-D08 · DL-225 · la nota: limpia, vacía o en blanco es null (nunca ""), hasta 500, y guardarla no toca los tres datos (mutación: guardar "" o perder los pasos)', () => {
  assert.equal(normalizarNotaDelDia(''), null);
  assert.equal(normalizarNotaDelDia('   \n\t  \r\n '), null);
  assert.equal(normalizarNotaDelDia(null), null);
  assert.equal(normalizarNotaDelDia(undefined), null);
  assert.equal(normalizarNotaDelDia('  Hoy dormí mal.  '), 'Hoy dormí mal.');
  // Los saltos de cualquier teléfono, un renglón en blanco como mucho, sin espacios colgando ni caracteres de control.
  assert.equal(normalizarNotaDelDia('Uno  \r\nDos\r\rTres\n\n\n\nCuatro\u0007'), 'Uno\nDos\n\nTres\n\nCuatro');
  assert.equal(normalizarNotaDelDia('a\tb'), 'a b');
  assert.equal(LARGO_MAXIMO_DE_LA_NOTA_DEL_DIA, 500);
  assert.equal(notaDelDiaValida('x'.repeat(500)), true);
  assert.equal(notaDelDiaValida(`  ${'x'.repeat(500)}  `), true, 'los blancos de los bordes no cuentan');
  assert.equal(notaDelDiaValida('x'.repeat(501)), false);
  assert.equal(notaDelDiaValida('   '), false);
  // El contrato: la petición acepta ausente (no tocar), null (borrar) y hasta 500; la respuesta nunca trae "".
  const base = { expectedVersion: null, steps: null, weightKg: null, sleepHours: null };
  assert.equal(GuardarDiaDelRegistroRequestSchema.safeParse(base).success, true);
  assert.equal(GuardarDiaDelRegistroRequestSchema.safeParse({ ...base, note: null }).success, true);
  assert.equal(GuardarDiaDelRegistroRequestSchema.safeParse({ ...base, note: 'x'.repeat(500) }).success, true);
  assert.equal(GuardarDiaDelRegistroRequestSchema.safeParse({ ...base, note: 'x'.repeat(501) }).success, false);
  assert.equal(GuardarDiaDelRegistroRequestSchema.safeParse({ ...base, note: 3 }).success, false);
  assert.equal(NotaDelDiaSchema.safeParse('').success, false);
  // Un día con solo la nota no está vacío: aparece en la tabla.
  assert.equal(diaVacio({ steps: null, weightKg: null, sleepHours: null, note: 'Hola' }), false);
  assert.equal(diaVacio({ steps: null, weightKg: null, sleepHours: null, note: null }), true);
  assert.equal(filasDelRegistroDiario('2026-12-02', [{ date: '2026-12-02', steps: null, weightKg: null, sleepHours: null, note: 'Hola' }])[0]!.dia?.note, 'Hola');
  // Guardar la nota lleva lo vigente de los tres datos y la versión vista; borrarla manda null.
  const vigente = { version: 'v2', steps: 8432, weightKg: 72.4, sleepHours: 7.5 };
  assert.deepEqual(cuerpoParaGuardarLaNota(vigente, ' Hoy, rodilla. '), { expectedVersion: 'v2', steps: 8432, weightKg: 72.4, sleepHours: 7.5, note: 'Hoy, rodilla.' });
  assert.deepEqual(cuerpoParaGuardarLaNota(vigente, '  '), { expectedVersion: 'v2', steps: 8432, weightKg: 72.4, sleepHours: 7.5, note: null });
  assert.deepEqual(cuerpoParaGuardarLaNota(null, 'Hola'), { expectedVersion: null, steps: null, weightKg: null, sleepHours: null, note: 'Hola' });
  // Guardar un dato no manda la nota: ausente, la API no la toca.
  assert.equal('note' in cuerpoParaGuardarElDato(vigente, 'pasos', 1), false);
});

test('TEST-DIA-D07 · los textos no califican: sin metas, rachas ni porcentajes', () => {
  const textos = Object.values(COPY_REGISTRO_DIARIO).map((v) => (typeof v === 'function' ? (v as (a: string, b: string | null) => string)('Pasos', '8.432') : v));
  const todo = textos.join(' ');
  assert.deepEqual(terminosProhibidosEn(todo), []);
  for (const palabra of ['meta', 'racha', 'objetivo', 'bien', 'poco', 'excelente', '%']) assert.equal(new RegExp(`(^|[^\\p{L}])${palabra}([^\\p{L}]|$)`, 'iu').test(todo), false, palabra);
});
