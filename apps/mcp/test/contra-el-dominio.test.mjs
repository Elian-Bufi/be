/**
 * Lo que arma el conector, contra las reglas de verdad: los contratos con los que la API lo recibe, la normalización con la
 * que lo guarda y las dos cuentas que se repiten acá (series por músculo y duración). Necesita el dominio compilado:
 * `npm run build:domain` en la raíz.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { DESTINO, laCopia } from '../herramientas/copia-lo-que-evita.mjs';
import { CAPACIDADES } from '../src/be.mjs';
import { comidasGuardadas, paraGuardarComidas, resolverComidas } from '../src/comidas.mjs';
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

test('los kilos dictados entran por el contrato y BE los ve en cada serie; sin copySuggestedLoads los sacaría (DL-271)', () => {
  const r = structuredClone(RUTINA);
  Object.assign(r.fases[0].sesiones[0].ejercicios[0], { kilos: [60, 60, 62.5, 65] });
  Object.assign(r.fases[0].sesiones[0].ejercicios[2], { kilos: 20, los_kilos_son: 'de cada mancuerna' });
  const armada = resolver(r, ficha);
  assert.deepEqual(problemasDe(armada), []);
  const cuerpo = dominio.GuardarPreparacionDePlantillaRequestSchema.parse({ expectedVersion: 'v1', ...paraGuardar(armada) });
  assert.equal(cuerpo.copySuggestedLoads, true);
  const kilos = (p) => dominio.objetivosEfectivos(p).map((o) => o.suggestedLoad?.value ?? null);
  const [sentadilla, press, remo] = cuerpo.structure.blocks[0].sessions[0].prescriptions;
  assert.deepEqual([kilos(sentadilla), kilos(press), kilos(remo)], [[60, 60, 62.5, 65], [null, null, null], [20, 20, 20]]);
  assert.equal(remo.loadBasis, 'PER_IMPLEMENT');
});

test('el conector avisa que entiende todo lo de Entrenamiento: si BE suma algo nuevo, esta prueba lo pide', () => {
  assert.deepEqual([...CAPACIDADES].sort(), dominio.CAPACIDADES_CONOCIDAS.filter((c) => /^(training|plan-template)-/.test(c)).sort());
});

test('la copia de lo que la persona evita es la del dominio: si falla, node apps/mcp/herramientas/copia-lo-que-evita.mjs', () => {
  assert.equal(readFileSync(DESTINO, 'utf8').replaceAll('\r\n', '\n'), laCopia());
});

test('BE reconoce el cardio y lo lee con sus palabras', () => {
  const cardio = paraGuardar(lista).structure.blocks[0].sessions[1].prescriptions.at(-1);
  assert.equal(dominio.esCardio(cardio), true);
  assert.equal(dominio.cardioEnPalabras(dominio.cardioDe(cardio)), '25 min · zona 2');
});

test('BE reconoce una serie por tiempo y no le pide intensidad (DL-263)', () => {
  const plancha = paraGuardar(lista).structure.blocks[0].sessions[0].prescriptions.at(-1);
  assert.equal(plancha.sets.length, 3);
  assert.equal(plancha.sets.every((s) => dominio.esPorTiempo(s.repetitions)), true);
  assert.equal(dominio.laIntensidadEstaCubierta(plancha, 'RIR'), true);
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
      assert.deepEqual([minutosDe(s), 0], [d.totalMinutos, d.seriesSinRepeticiones]);
    });
  }
});

test('el plan de comidas entra por su contrato y no deja nada sin completar', () => {
  const alimento = (id, nombre, unidad = 'g') => [id, { id, nombre, unidad, versionId: `v-${id}` }];
  const alimentos = new Map([alimento('pollo', 'Pechuga de pollo, cruda'), alimento('arroz', 'Arroz blanco, cocido'), alimento('leche', 'Leche', 'ml')]);
  const recetas = new Map([['bowl', { id: 'bowl', versionId: 'rv-bowl', nombre: 'Bowl', porciones: 2, ingredientes: [{ id: 'pollo', nombre: 'Pechuga', cantidad: 300, estado: 'RAW' }, { id: 'arroz', nombre: 'Arroz', cantidad: 200, estado: 'COOKED' }] }]]);
  const plan = { nombre: 'Plan', dias: [{ nombre: 'Todos los días', comidas: [{ nombre: 'Almuerzo', opciones: [{ nombre: 'Bowl con extra de pollo', recetas: [{ id: 'bowl', porciones: 1 }], alimentos: [{ id: 'pollo', cantidad: 50 }] }, { nombre: 'Leche', alimentos: [{ id: 'leche', cantidad: 200 }] }] }] }] };
  const structure = paraGuardarComidas(resolverComidas(plan, alimentos, recetas));
  assert.deepEqual(structure.dayTypes[0].meals[0].options[0].items, [
    { catalogItemId: 'pollo', quantity: { value: 200, unit: 'g' }, preparationState: 'RAW' },
    { catalogItemId: 'arroz', quantity: { value: 100, unit: 'g' }, preparationState: 'COOKED' },
  ]);
  // DL-258: con una sola receta, la opción la cita, y al leerla vuelve a decirse igual.
  assert.equal(structure.dayTypes[0].meals[0].options[0].recipeVersionId, 'rv-bowl');
  const conOpcion = (o) => ({ ...plan, dias: [{ nombre: 'Todos los días', comidas: [{ nombre: 'Almuerzo', opciones: [{ nombre: 'Bowl', ...o }] }] }] });
  const guardar = (o) => paraGuardarComidas(resolverComidas(conOpcion(o), alimentos, recetas));
  assert.deepEqual(guardar({ recetas: [{ id: 'bowl', porciones: 1 }] }).dayTypes[0].meals[0].options, [{ label: 'Bowl', recipeVersionId: 'rv-bowl', items: [] }]);
  assert.equal('recipeVersionId' in guardar({ recetas: [{ id: 'bowl', porciones: 1 }, { id: 'bowl', porciones: 1 }] }).dayTypes[0].meals[0].options[0], false);
  const leer = (s) => comidasGuardadas({ name: 'Plan', description: null, structure: s, items: {} }, alimentos, recetas);
  const adaptada = guardar({ recetas: [{ id: 'bowl', porciones: 2 }] });
  const leida = leer(adaptada);
  assert.equal(leida.plan.dias[0].comidas[0].opciones[0].adapta_receta, 'bowl');
  assert.deepEqual(paraGuardarComidas(resolverComidas(leida.plan, alimentos, recetas)), adaptada);
  // BE la devuelve con los alimentos de la porción: se reconoce como la receta sin cambios.
  const comoVuelve = structuredClone(guardar({ recetas: [{ id: 'bowl', porciones: 1 }] }));
  comoVuelve.dayTypes[0].meals[0].options[0].items = [{ catalogItemId: 'pollo', quantity: { value: 150, unit: 'g' }, preparationState: 'RAW', note: null }, { catalogItemId: 'arroz', quantity: { value: 100, unit: 'g' }, preparationState: 'COOKED', note: null }];
  assert.deepEqual(leer(comoVuelve).plan.dias[0].comidas[0].opciones[0], { nombre: 'Bowl', recetas: [{ id: 'bowl', nombre: 'Bowl', porciones: 1 }] });
  comoVuelve.dayTypes[0].meals[0].options[0].recipeVersionId = 'rv-otra';
  assert.equal(leer(comoVuelve).completa, false);
  const r = dominio.CrearPlantillaNutricionalRequestSchema.safeParse({ name: plan.nombre, description: null, structure, copyQuantities: true });
  assert.deepEqual(r.error?.issues, undefined);
  assert.deepEqual(dominio.problemasParaActivar(dominio.normalizarEstructura(r.data.structure, nuevoId), new Set(alimentos.keys())), []);
});
