/**
 * Lo que arma el conector, contra las reglas de verdad: los contratos con los que la API lo recibe, la normalización con la
 * que lo guarda y las dos cuentas que se repiten acá (series por músculo y duración). Necesita el dominio compilado:
 * `npm run build:domain` en la raíz.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { CAPACIDADES } from '../src/be.mjs';
import { paraGuardarComidas, resolverComidas } from '../src/comidas.mjs';
import { minutosDe, paraGuardar, problemasDe, resolver, seriesPorMusculo } from '../src/rutina.mjs';
import { ficha, RUTINA } from './rutina-de-prueba.mjs';

const dominio = createRequire(import.meta.url)('../../../packages/domain/dist/index.js');
const nuevoId = (() => {
  let n = 0;
  return () => `nodo-${++n}`;
})();
const lista = resolver(RUTINA, ficha);

test('la rutina entra por el contrato del borrador y se normaliza sin problemas', () => {
  assert.deepEqual(problemasDe(lista), []);
  const { structure, planning } = paraGuardar(lista);
  const r = dominio.GuardarPreparacionDePlantillaRequestSchema.safeParse({ expectedVersion: 'v1', structure, planning, name: RUTINA.nombre, description: null });
  assert.deepEqual(r.error?.issues, undefined);
  const n = dominio.normalizarEstructuraDeEntrenamiento(r.data.structure, nuevoId);
  assert.equal(n.ok, true);
  assert.deepEqual(dominio.problemasDeCompletitud({ ...n.contenido, planning: r.data.planning }), []);
  // La planificación nombra las fases y los ejercicios de esta estructura: al podarla no se cae nada.
  assert.deepEqual(dominio.planificacionDeLaPlantillaPodada(r.data.planning, n.contenido), r.data.planning);
});

test('el conector avisa que entiende todo lo de Entrenamiento: si BE suma algo nuevo, esta prueba lo pide', () => {
  assert.deepEqual([...CAPACIDADES].sort(), dominio.CAPACIDADES_CONOCIDAS.filter((c) => c.startsWith('training-')).sort());
});

test('BE reconoce el cardio y lo lee con sus palabras', () => {
  const cardio = paraGuardar(lista).structure.blocks[0].sessions[1].prescriptions.at(-1);
  assert.equal(dominio.esCardio(cardio), true);
  assert.equal(dominio.cardioEnPalabras(dominio.cardioDe(cardio)), '25 min · zona 2');
});

test('las series por músculo y los minutos dan lo mismo que en el editor', () => {
  for (const [n, fase] of lista.fases.entries()) {
    const guardadas = paraGuardar(lista).structure.blocks[n].sessions;
    const delDominio = dominio.distribucionPorMusculo(
      fase.sesiones.map((s, k) => ({ dias: [], ejercicios: s.ejercicios.map((e, j) => ({ zonas: e.ficha.zonas, seriesEfectivas: dominio.seriesEfectivasDe(guardadas[k].prescriptions[j]) })) })),
    );
    assert.deepEqual(Object.fromEntries(seriesPorMusculo(fase.sesiones).series), Object.fromEntries(delDominio.zonas.map((z) => [z.zoneId, z.series])));
    fase.sesiones.forEach((s, k) => {
      const d = dominio.duracionEstimadaDeLaSesion(guardadas[k]);
      assert.deepEqual(minutosDe(s), { total: d.totalMinutos, sinContar: d.seriesSinRepeticiones });
    });
  }
});

test('el plan de comidas entra por su contrato y no deja nada sin completar', () => {
  const alimento = (id, nombre, unidad = 'g') => [id, { id, nombre, unidad, versionId: `v-${id}` }];
  const alimentos = new Map([alimento('pollo', 'Pechuga de pollo, cruda'), alimento('arroz', 'Arroz blanco, cocido'), alimento('leche', 'Leche', 'ml')]);
  const recetas = new Map([['bowl', { id: 'bowl', nombre: 'Bowl', porciones: 2, ingredientes: [{ id: 'pollo', nombre: 'Pechuga', cantidad: 300, estado: 'RAW' }, { id: 'arroz', nombre: 'Arroz', cantidad: 200, estado: 'COOKED' }] }]]);
  const plan = { nombre: 'Plan', dias: [{ nombre: 'Todos los días', comidas: [{ nombre: 'Almuerzo', opciones: [{ nombre: 'Bowl con extra de pollo', recetas: [{ id: 'bowl', porciones: 1 }], alimentos: [{ id: 'pollo', cantidad: 50 }] }, { nombre: 'Leche', alimentos: [{ id: 'leche', cantidad: 200 }] }] }] }] };
  const structure = paraGuardarComidas(resolverComidas(plan, alimentos, recetas));
  assert.deepEqual(structure.dayTypes[0].meals[0].options[0].items, [
    { catalogItemId: 'pollo', quantity: { value: 200, unit: 'g' }, preparationState: 'RAW' },
    { catalogItemId: 'arroz', quantity: { value: 100, unit: 'g' }, preparationState: 'COOKED' },
  ]);
  const r = dominio.CrearPlantillaNutricionalRequestSchema.safeParse({ name: plan.nombre, description: null, structure, copyQuantities: true });
  assert.deepEqual(r.error?.issues, undefined);
  assert.deepEqual(dominio.problemasParaActivar(dominio.normalizarEstructura(r.data.structure, nuevoId), new Set(alimentos.keys())), []);
});
