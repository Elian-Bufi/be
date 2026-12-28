// Una plantilla en la mesa de Entrenamiento: lo que se manda, y lo que no lleva porque es de una persona.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESETS_DE_ESTRUCTURA } from '@be/domain';
import fs from 'node:fs';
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
const B = await import('../src/app/nuevo/mesa/entrenamiento/borrador.ts');
const Q = await import('../src/app/nuevo/mesa/entrenamiento/puntos.ts');

const preparacion = (mas = {}) => ({
  draftId: 'd', version: '1', templateId: null, baseVersionId: null, baseVersionNumber: null, name: 'Fuerza', description: null, copySuggestedLoads: false, exercises: {}, planning: { weeks: 4, phases: [{ blockId: 'f', weeks: 4 }] },
  structure: { blocks: [{ blockId: 'f', label: 'Base', sessions: [{ sessionId: 's', label: 'A', prescriptions: [{ prescriptionId: 'a', exerciseVersionId: 'v', intensity: null, sets: [{ repetitions: { value: 8 }, suggestedLoad: { value: 60, unit: 'kg' } }] }] }] }] },
  ...mas,
});
const manda = (e) => B.paraComparar(B.loQueViaja(e), null);

test('recién abierta no hay nada para guardar, y lo de una persona no viaja', () => {
  const e = B.estadoDeLaPreparacion(preparacion());
  const conLoAjeno = { ...e, agenda: { sessions: [] }, proximaRevision: '2027-01-10', planificacion: { ...e.planificacion, startDate: '2027-01-01', goal: 'Correr 10 km', privateNotes: { plan: 'suya', phases: [] } } };
  assert.deepEqual(manda(conLoAjeno), manda(e));
  assert.deepEqual([manda(e).agenda, manda(e).proximaRevision], [null, null]);
});

test('el nombre es un cambio solo en una nueva; las cargas, en las dos', () => {
  const otro = (e, d) => ({ ...e, plantilla: { ...e.plantilla, ...d } });
  const nueva = B.estadoDeLaPreparacion(preparacion());
  const version = B.estadoDeLaPreparacion(preparacion({ templateId: 't', baseVersionNumber: 2 }));
  assert.notDeepEqual(manda(otro(nueva, { nombre: 'Otra' })), manda(nueva));
  assert.deepEqual(manda(otro(nueva, { nombre: 'Fuerza ' })), manda(nueva), 'un espacio al final no es un cambio');
  assert.deepEqual(manda(otro(version, { nombre: 'Otra' })), manda(version));
  for (const e of [nueva, version]) assert.notDeepEqual(manda(otro(e, { conCargas: true })), manda(e));
});

test('una estructura en una plantilla trae las sesiones, sin días', () => {
  const preset = PRESETS_DE_ESTRUCTURA[0];
  const L = { fase: 0, micro: null, sesion: 0 };
  const deUna = Q.ponerLaEstructura(preset, L, '2027-01-04')(B.estadoDeLaPreparacion(preparacion())).estado;
  assert.equal(deUna.agenda, null);
  assert.equal(deUna.bloques[0].sessions.length, 1 + preset.sesiones.length);
  const { plantilla: _sin, ...plan } = B.estadoDeLaPreparacion(preparacion());
  assert.ok(Q.ponerLaEstructura(preset, L, '2027-01-04')(plan).estado.agenda, 'en un plan, los días van');
});

test('las plantillas se abren en la mesa nueva, y usarlas lleva a la mesa y a la ficha nuevas', () => {
  const de = (r) => fs.readFileSync(new URL('../src/app/nuevo/' + r, import.meta.url), 'utf8');
  for (const r of ['datos/las-tuyas.ts', 'plantillas/lista.tsx']) assert.match(de(r), /hrefDeLaMesaDePlantilla\('entrenamiento'/);
  assert.match(de('plantillas/usar.tsx'), /hrefDeLaMesa\('entrenamiento', id\)/);
  assert.match(de('plantillas/comidas/usar.tsx'), /hrefDeLaMesa\('comidas', id\)/);
  assert.match(de('mesa/entrenamiento/de-una-persona.tsx'), /<DeUnaPlantilla key=\{preparacion\}/);
});
