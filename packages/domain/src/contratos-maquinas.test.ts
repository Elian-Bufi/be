/** DL-272: el código de una máquina, su dirección y lo que se acepta al cargarla. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CambiarGimnasioRequestSchema, CambiarMaquinaRequestSchema, codigoALaVista, codigoDeMaquina, enlaceDeLaMaquina, LETRAS_DEL_CODIGO_DE_MAQUINA, MaquinaNuevaSchema, SumarMaquinasRequestSchema, TOPES_DE_LAS_MAQUINAS } from './contratos-maquinas';

const ID = '4f1b2c6e-7a01-4c01-9e01-6a6d2b6a0e01';

test('el código no lleva letras ni números que se confundan al leerlo', () => {
  for (const c of '01ILOU') assert.ok(!LETRAS_DEL_CODIGO_DE_MAQUINA.includes(c), c);
  assert.equal(new Set(LETRAS_DEL_CODIGO_DE_MAQUINA).size, LETRAS_DEL_CODIGO_DE_MAQUINA.length);
});

test('se lee como venga escrito: en minúsculas, con espacios o guiones; lo demás no es un código', () => {
  assert.equal(codigoDeMaquina('k7qm 2xwp'), 'K7QM2XWP');
  assert.equal(codigoDeMaquina(' K7QM-2XWP '), 'K7QM2XWP');
  assert.equal(codigoDeMaquina(codigoALaVista('K7QM2XWP')), 'K7QM2XWP');
  for (const no of [null, undefined, '', 'K7QM2XW', 'K7QM2XWPP', 'K7QM2XWO', '../../../x']) assert.equal(codigoDeMaquina(no), null);
});

test('el QR y la etiqueta NFC comparten la misma dirección', () => {
  assert.equal(enlaceDeLaMaquina('https://be.example/', 'K7QM2XWP'), 'https://be.example/abrir/maquina?c=K7QM2XWP');
});

test('una máquina: con nombre, de uno a doce ejercicios sin repetir, y nada de más', () => {
  const una = { name: ' Prensa ', spot: null, exerciseIds: [ID] };
  assert.equal(MaquinaNuevaSchema.parse(una).name, 'Prensa');
  for (const mal of [{ name: '  ' }, { name: '\u200b' }, { name: 'Pren\u0000sa' }, { name: 'Prensa \ud83c' }, { name: 'Prensa\u202e' }, { spot: '' }, { spot: '\u200b' }, { exerciseIds: [] }, { exerciseIds: [ID, ID.toUpperCase()] }, { exerciseIds: ['x'] }, { code: 'K7QM2XWP' }]) {
    assert.equal(MaquinaNuevaSchema.safeParse({ ...una, ...mal }).success, false, JSON.stringify(mal));
  }
  const n = TOPES_DE_LAS_MAQUINAS.deUnaVez;
  assert.ok(SumarMaquinasRequestSchema.safeParse({ machines: Array(n).fill(una) }).success);
  assert.ok(!SumarMaquinasRequestSchema.safeParse({ machines: Array(n + 1).fill(una) }).success);
});

test('de un gimnasio se cambia el nombre, si se ve el plano, o las dos cosas; nunca nada', () => {
  for (const bien of [{ name: ' Mitre ' }, { floorPlanForScanners: 'VISIBLE' }, { name: 'Mitre', floorPlanForScanners: 'HIDDEN' }]) assert.ok(CambiarGimnasioRequestSchema.safeParse(bien).success, JSON.stringify(bien));
  for (const mal of [{}, { name: undefined }, { name: '' }, { floorPlanForScanners: true }, { floorPlanForScanners: null }, { machines: 3 }]) assert.ok(!CambiarGimnasioRequestSchema.safeParse(mal).success, JSON.stringify(mal));
});

test('al corregirla va solo lo que cambia, al menos una cosa; «sin lugar» es un cambio', () => {
  for (const bien of [{ state: 'RETIRED' }, { spot: null }, { name: 'Camilla 🏋️‍♀️' }, { exerciseIds: [ID] }]) assert.ok(CambiarMaquinaRequestSchema.safeParse(bien).success, JSON.stringify(bien));
  for (const mal of [{}, { name: undefined }, { name: null }, { exerciseIds: [] }, { exerciseIds: [ID, ID.toUpperCase()] }, { code: 'K7QM2XWP' }]) assert.ok(!CambiarMaquinaRequestSchema.safeParse(mal).success, JSON.stringify(mal));
});
