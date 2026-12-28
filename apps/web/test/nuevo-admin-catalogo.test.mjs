/** El catálogo en Administración: qué se abre después de decidir, cuánto se separan los parecidos y la historia de una receta. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { register } from 'node:module';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', ${JSON.stringify(import.meta.url)}).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const { elAbierto, elQueSigue, entreCuanto, historiaDe, historiaDeLaPlantilla, loQueLeFalta } = await import('../src/app/nuevo/administracion/catalogo.ts');
const { EN_ALIMENTOS, EN_EJERCICIOS, EN_PLANTILLAS, EN_RECETAS } = await import('../src/app/nuevo/administracion/direccion.ts');

const filas = ['a', 'b', 'c'].map((id) => ({ id, espera: id !== 'b' }));
const sigue = (id, lista = filas) => elQueSigue(lista, (f) => f.id === id, (f) => f.espera)?.id ?? null;

test('Al decidir se abre el que sigue sin decidir, y al final se vuelve al principio', () => {
  assert.equal(sigue('a'), 'c');
  assert.equal(sigue('c'), 'a');
  assert.equal(sigue('a', [filas[0], filas[1]]), null);
  // El que se decidió ya no está en la lista: se sigue por el primero.
  assert.equal(sigue('otro'), 'a');
});

test('Lo abierto dice de qué lista es', () => {
  assert.equal(elAbierto('cargado', 'cargado.123'), '123');
  assert.equal(elAbierto('cargado', 'de-be.123'), null);
  assert.equal(elAbierto('parecidos', 'parecidos.pan. integral'), 'pan. integral');
  assert.equal(elAbierto('cargado', null), null);
});

const cargado = (energyKcal) => ({ composition: { referenceAmount: '100g', energyKcal, proteinG: 1, carbohydrateG: 1, fatG: 1 } });
test('Dice cuánto se separan solo si se separan', () => {
  assert.match(entreCuanto({ loads: [cargado(240), cargado(120)] }), /^Van de 120.kcal a 240.kcal cada 100\.$/);
  assert.equal(entreCuanto({ loads: [cargado(120), cargado(120.2)] }), null);
  assert.equal(entreCuanto({ loads: [cargado(120)] }), null);
});

test('La historia de una receta junta versiones, fotos y bajas, de lo último a lo primero, con quién', () => {
  const h = historiaDe({
    versions: [
      { recipeVersionId: '1', versionNumber: 1, name: 'x', recordedAt: '2026-12-01T10:00:00.000Z', author: 'BE', authorName: null },
      { recipeVersionId: '2', versionNumber: 2, name: 'x', recordedAt: '2026-12-04T10:00:00.000Z', author: 'ADMINISTRATION', authorName: 'Ana' },
    ],
    imageHistory: [{ change: 'ADDED', recordedAt: '2026-12-02T10:00:00.000Z', author: 'ADMINISTRATION', authorName: null }],
    availabilityHistory: [{ availability: 'WITHDRAWN', decidedAt: '2026-12-05T10:00:00.000Z', reason: 'Repetida', administratorName: 'Ana' }],
  });
  assert.deepEqual(h.map((x) => `${x.que}, ${x.quien}`), ['Se dio de baja, Ana', 'Se guardó la versión 2, Ana', 'Se cargó la foto, Administración', 'Se creó, BE']);
  assert.equal(h[0].motivo, 'Repetida');
});

test('La dirección guarda cómo se mira, y nada de lo que se mira siempre', () => {
  const de = (texto) => new URLSearchParams(texto);
  const alimentos = EN_ALIMENTOS.leer(de(''));
  assert.equal(EN_ALIMENTOS.href(alimentos, null), '/nuevo/administracion/alimentos');
  const deBe = EN_ALIMENTOS.leer(de('ver=de-be&cuales=de-baja&grupo=MEAT&origen=inventado'));
  assert.deepEqual([deBe.ver, deBe.cuales, deBe.grupo, deBe.origen], ['de-be', 'de-baja', 'MEAT', null]);
  assert.equal(EN_ALIMENTOS.href(deBe, 'de-be.1'), '/nuevo/administracion/alimentos?ver=de-be&cuales=de-baja&grupo=MEAT&abierto=de-be.1');
  assert.equal(EN_RECETAS.href(EN_RECETAS.leer(de('estado=sumadas')), null), '/nuevo/administracion/recetas?estado=sumadas');
});

test('De un ejercicio se dice lo que falta cargar, y nada si está completo', () => {
  const sinNada = { movementPattern: null, equipment: [], joints: null, muscleGroup: null };
  assert.deepEqual(loQueLeFalta({ image: null, muscleZones: [], classification: sinNada }), ['foto', 'musculos', 'clasificacion']);
  const completo = { image: {}, muscleZones: [{ zoneId: 'x', role: 'PRIMARY' }], classification: { ...sinNada, equipment: ['BARBELL'], joints: 'COMPOUND', movementPattern: 'SQUAT', muscleGroup: 'LEGS' } };
  assert.deepEqual(loQueLeFalta(completo), []);
  assert.deepEqual(loQueLeFalta({ ...completo, image: null }), ['foto']);
  // Clasificado a medias: el filtro de lo que no tiene no lo encuentra.
  assert.deepEqual(loQueLeFalta({ ...completo, classification: { ...completo.classification, equipment: [] } }), ['clasificacion']);
});

test('La historia de una plantilla junta sus versiones con lo que se decidió, de lo último a lo primero', () => {
  const h = historiaDeLaPlantilla({
    versions: [
      { version: 1, author: 'BE', administratorName: null, recordedAt: '2026-01-01T10:00:00.000Z' },
      { version: 2, author: 'ADMINISTRATION', administratorName: 'Ana', recordedAt: '2026-01-02T10:00:00.000Z' },
    ],
    history: [
      { state: 'WITHDRAWN', administratorName: 'Ana', reason: 'Repetida', decidedAt: '2026-01-03T10:00:00.000Z' },
      { state: 'PUBLISHED', administratorName: 'Ana', reason: null, decidedAt: '2026-01-04T10:00:00.000Z' },
    ],
  });
  assert.deepEqual(h.map((x) => x.que), ['Se volvió a ofrecer', 'Se retiró', 'Se guardó la versión 2', 'Se creó']);
  assert.equal(h[1].motivo, 'Repetida');
  assert.ok(h[3].quien, 'la primera dice de quién es aunque no la haya hecho una persona');
});

test('La dirección de ejercicios y plantillas también guarda cómo se mira', () => {
  const de = (texto) => new URLSearchParams(texto);
  assert.equal(EN_EJERCICIOS.href(EN_EJERCICIOS.leer(de('falta=inventado')), null), '/nuevo/administracion/ejercicios');
  assert.equal(EN_EJERCICIOS.href(EN_EJERCICIOS.leer(de('cuales=todos&falta=foto')), 'ejercicio.1'), '/nuevo/administracion/ejercicios?cuales=todos&falta=foto&abierto=ejercicio.1');
  assert.equal(EN_PLANTILLAS.href(EN_PLANTILLAS.leer(de('cuales=retiradas')), null), '/nuevo/administracion/plantillas?cuales=retiradas');
});
