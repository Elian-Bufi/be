/**
 * La mesa de comidas: el guardado del borrador (`app/nuevo/mesa/comidas/guardado.ts`) y lo que da el día (`lectura.ts`).
 * Del guardado se prueba lo que no se puede ver mirando la pantalla: que con un corte nada se pierde ni se duplica, y que un choque de
 * verdad no se confunde con el guardado propio que llegó sin que se supiera.
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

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

const G = await import('../src/app/nuevo/mesa/comidas/guardado.ts');
const B = await import('../src/app/nuevo/mesa/comidas/borrador.ts');
const E = await import('../src/app/nuevo/mesa/comidas/estructura.ts');
const L = await import('../src/app/nuevo/mesa/comidas/lectura.ts');
const D = await import('../../../packages/domain/dist/index.js');

// ─── Un BE de mentira que guarda como el de verdad ────────────────────────────────────────────

const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const [POLLO, ARROZ, HUEVO] = [901, 902, 903].map(id);
const NOMBRES = { [POLLO]: 'Pollo', [ARROZ]: 'Arroz', [HUEVO]: 'Huevo' };
const item = (catalogItemId, value = 100, unit = 'g') => ({ catalogItemId, quantity: value === null ? null : { value, unit }, preparationState: 'AS_PURCHASED' });
const OBJETIVO = id(77);

/** Conserva los identificadores que vienen y crea los que faltan, como `normalizarEstructura`. */
function crearServidor(dayTypes) {
  let proximo = 1000;
  const nuevo = () => id((proximo += 1));
  const armar = (dias) =>
    dias.map((d, i) => ({
      dayTypeId: d.dayTypeId ?? nuevo(),
      label: d.label,
      order: i + 1,
      meals: d.meals.map((m, j) => ({
        mealId: m.mealId ?? nuevo(),
        label: m.label,
        order: j + 1,
        prescriptionMode: m.prescriptionMode,
        options: m.options.map((o, k) => ({
          optionId: o.optionId ?? nuevo(),
          label: o.label,
          order: k + 1,
          ...(o.recipeVersionId ? { recipe: { recipeId: id(50), recipeVersionId: o.recipeVersionId, name: 'Guiso', origin: 'OWN', adapted: o.items.length > 0 } } : {}),
          items: (o.recipeVersionId && o.items.length === 0 ? [item(ARROZ, 80)] : o.items).map((it) => ({ itemId: it.itemId ?? nuevo(), catalogItemId: it.catalogItemId, catalogItemVersionId: null, name: NOMBRES[it.catalogItemId], quantity: it.quantity, preparationState: it.preparationState, note: it.note ?? null })),
        })),
      })),
    }));
  const s = {
    pedidos: [],
    plan: { planId: id(5), nutritionPlanId: id(6), version: 'v1', state: 'DRAFT', objectiveVersionId: OBJETIVO, nextReviewAt: null, dayTypes: armar(dayTypes) },
    /** Qué le pasa al próximo pedido: nada, se pierde antes de llegar o se pierde la respuesta. */
    proximo: [],
    guardar: async (pedido) => {
      s.pedidos.push(pedido);
      const que = s.proximo.shift();
      if (que === 'no-llega') return { ok: false, tipo: 'RED' };
      if (que && typeof que === 'object') return que;
      if (pedido.expectedVersion !== s.plan.version) return error(409, 'VERSION_CONFLICT');
      s.plan = { ...s.plan, version: `v${Number(s.plan.version.slice(1)) + 1}`, nextReviewAt: pedido.nextReviewAt ?? null, objectiveVersionId: pedido.objectiveVersionId ?? s.plan.objectiveVersionId, dayTypes: armar(pedido.changes.dayTypes) };
      return que === 'sin-respuesta' ? { ok: false, tipo: 'RED' } : { ok: true, datos: { data: s.plan } };
    },
    releer: async () => ({ ok: true, datos: { data: s.plan } }),
    sesionPerdida: () => false,
    hora: () => '21:43',
  };
  return s;
}
const error = (status, codigo, issues = []) => ({ ok: false, tipo: 'API', status, codigo, issues, mensaje: '' });
const DIA = [{ label: 'Todos los días', meals: [{ label: 'Almuerzo', prescriptionMode: 'DISH_OPTIONS', options: [{ label: 'Arroz con pollo', items: [item(POLLO, 150), item(ARROZ, 80)] }] }] }];
const guardar = (s, base, estructura, sinRespuesta = [], objetivoVigente = OBJETIVO) => G.guardarElBorrador({ base, estructura, proximaRevision: base.nextReviewAt, objetivoVigente }, sinRespuesta, s);
const conComida = (e, nombre) => E.sumarUnaComida(e, 0, nombre).estructura;
const comidasDe = (dias) => dias[0].meals.map((m) => m.label);

// ─── El pedido ────────────────────────────────────────────────────────────────────────────────

test('manda la versión que se tenía y la estructura entera; el objetivo, solo si rige otro', async () => {
  const s = crearServidor(DIA);
  const base = s.plan;
  const e = conComida(B.aEntrada(base), 'Cena');
  await guardar(s, base, e);
  assert.deepEqual(s.pedidos[0], { expectedVersion: 'v1', changes: { dayTypes: e }, nextReviewAt: null });
  D.EditarBorradorRequestSchema.parse(s.pedidos[0]);
  await guardar(s, s.plan, B.aEntrada(s.plan), [], id(78));
  assert.equal(s.pedidos[1].objectiveVersionId, id(78));
});

test('una receta vuelve con su versión y con sus alimentos', () => {
  const s = crearServidor([{ label: 'Día', meals: [{ label: 'Almuerzo', prescriptionMode: 'DISH_OPTIONS', options: [{ label: 'Guiso', items: [], recipeVersionId: id(51) }] }] }]);
  const [o] = B.aEntrada(s.plan)[0].meals[0].options;
  assert.equal(o.recipeVersionId, id(51));
  assert.equal(o.items.length, 1);
  assert.equal(B.estaAdaptada(o, s.plan), false);
  assert.equal(B.estaAdaptada({ ...o, items: [item(ARROZ, 200)] }, s.plan), true);
});

// ─── Un corte ─────────────────────────────────────────────────────────────────────────────────

test('la respuesta se pierde y no se tocó nada más: se reconoce que ya había quedado', async () => {
  const s = crearServidor(DIA);
  const base = s.plan;
  const e = conComida(B.aEntrada(base), 'Cena');
  s.proximo = ['sin-respuesta'];
  const uno = await guardar(s, base, e);
  assert.equal(uno.desenlace.tipo, 'fallo');
  assert.equal(uno.desenlace.detalle.motivo, 'SIN_RESPUESTA');
  assert.equal(uno.sinRespuesta.length, 1);
  const dos = await guardar(s, base, e, uno.sinRespuesta);
  assert.equal(dos.desenlace.tipo, 'guardado');
  assert.deepEqual(dos.sinRespuesta, []);
  assert.deepEqual(comidasDe(s.plan.dayTypes), ['Almuerzo', 'Cena'], 'una sola vez');
  const seVe = G.conSusIdentificadores(e, dos.acuses);
  assert.equal(seVe[0].meals[1].mealId, s.plan.dayTypes[0].meals[1].mealId, 'lo nuevo ya tiene el identificador que le puso BE');
});

test('la respuesta se pierde y se siguió trabajando: se manda lo nuevo encima, sin duplicar lo anterior', async () => {
  const s = crearServidor(DIA);
  const base = s.plan;
  const e = conComida(B.aEntrada(base), 'Merienda');
  s.proximo = ['sin-respuesta'];
  const uno = await guardar(s, base, e);
  const merienda = s.plan.dayTypes[0].meals[1].mealId;
  const despues = conComida(e, 'Cena');
  const dos = await guardar(s, base, despues, uno.sinRespuesta);
  assert.equal(dos.desenlace.tipo, 'guardado');
  assert.deepEqual(comidasDe(s.plan.dayTypes), ['Almuerzo', 'Merienda', 'Cena']);
  assert.equal(s.plan.dayTypes[0].meals[1].mealId, merienda, 'la merienda es la misma, no otra');
  assert.equal(dos.acuses.length, 2);
  const seVe = G.conSusIdentificadores(despues, dos.acuses);
  assert.deepEqual(seVe[0].meals.map((m) => m.mealId), s.plan.dayTypes[0].meals.map((m) => m.mealId));
});

test('el pedido no llegó nunca: se manda de nuevo y queda', async () => {
  const s = crearServidor(DIA);
  const base = s.plan;
  const e = conComida(B.aEntrada(base), 'Cena');
  s.proximo = ['no-llega', 'no-llega'];
  const uno = await guardar(s, base, e);
  const dos = await guardar(s, base, e, uno.sinRespuesta);
  assert.equal(dos.sinRespuesta.length, 2);
  const tres = await guardar(s, base, e, dos.sinRespuesta);
  assert.equal(tres.desenlace.tipo, 'guardado');
  assert.deepEqual(comidasDe(s.plan.dayTypes), ['Almuerzo', 'Cena']);
});

test('sin respuesta y sin poder releer no se afirma que cambió en otro lado', async () => {
  const s = crearServidor(DIA);
  const base = s.plan;
  const e = conComida(B.aEntrada(base), 'Cena');
  s.proximo = ['sin-respuesta'];
  const uno = await guardar(s, base, e);
  const dos = await guardar({ ...s, releer: async () => ({ ok: false, tipo: 'RED' }) }, base, e, uno.sinRespuesta);
  assert.equal(dos.desenlace.tipo, 'fallo');
  assert.equal(dos.desenlace.detalle.motivo, 'SIN_RESPUESTA');
  assert.equal(dos.sinRespuesta.length, 1, 'sigue anotado para el próximo intento');
});

// ─── Un choque ────────────────────────────────────────────────────────────────────────────────

test('otra pestaña guardó otra cosa: es un choque, trae cómo quedó y no pisa nada', async () => {
  const s = crearServidor(DIA);
  const base = s.plan;
  await guardar(s, base, conComida(B.aEntrada(base), 'Colación'));
  const r = await guardar(s, base, conComida(B.aEntrada(base), 'Cena'));
  assert.equal(r.desenlace.tipo, 'cambio-en-otro-lado');
  assert.deepEqual(comidasDe(r.desenlace.alla.dayTypes), ['Almuerzo', 'Colación']);
  assert.deepEqual(comidasDe(s.plan.dayTypes), ['Almuerzo', 'Colación']);
});

test('un corte de acá y un cambio de otra pestaña a la vez: también es un choque', async () => {
  const s = crearServidor(DIA);
  const base = s.plan;
  s.proximo = ['no-llega'];
  const uno = await guardar(s, base, conComida(B.aEntrada(base), 'Cena'));
  await guardar(s, base, conComida(B.aEntrada(base), 'Colación'));
  const dos = await guardar(s, base, conComida(B.aEntrada(base), 'Cena'), uno.sinRespuesta);
  assert.equal(dos.desenlace.tipo, 'cambio-en-otro-lado');
});

test('en la otra pestaña se hizo lo mismo: no hay nada que elegir', async () => {
  const s = crearServidor(DIA);
  const base = s.plan;
  await guardar(s, base, conComida(B.aEntrada(base), 'Cena'));
  const r = await guardar(s, base, conComida(B.aEntrada(base), 'Cena'));
  assert.equal(r.desenlace.tipo, 'guardado');
});

test('si se descartó o se activó, se dice cuál de las dos', async () => {
  const s = crearServidor(DIA);
  const e = conComida(B.aEntrada(s.plan), 'Cena');
  s.proximo = [error(404, 'RESOURCE_NOT_FOUND')];
  assert.equal((await guardar(s, s.plan, e)).desenlace.tipo, 'ya-no-esta');
  s.proximo = [error(409, 'PLAN_NOT_EDITABLE')];
  assert.equal((await guardar(s, s.plan, e)).desenlace.tipo, 'ya-se-activo');
  const viejo = s.plan;
  s.plan = { ...s.plan, version: 'v9', state: 'ACTIVATED' };
  assert.equal((await guardar(s, viejo, e)).desenlace.tipo, 'ya-se-activo');
});

test('un rechazo dice qué y dónde, por los nombres de lo que se ve', async () => {
  const s = crearServidor(DIA);
  const e = B.aEntrada(s.plan);
  s.proximo = [error(422, 'NUTRITION_PLAN_STRUCTURE_INVALID', [{ code: 'CATALOG_REFERENCE_INVALID', path: 'changes.dayTypes[0].meals[0].options[0].items[1]' }])];
  const r = await guardar(s, s.plan, e);
  assert.equal(r.desenlace.tipo, 'fallo');
  assert.deepEqual(r.sinRespuesta, [], 'un rechazo sí es una respuesta');
  const [p] = r.desenlace.problemas;
  assert.deepEqual(B.decirElProblema(p, e, B.conLoCitadoPor(B.NADA_CITADO, s.plan).nombres), { clave: 'changes.dayTypes[0].meals[0].options[0].items[1]|CATALOG_REFERENCE_INVALID', donde: 'Todos los días, Almuerzo, Arroz con pollo, Arroz', que: 'ya no está disponible en el catálogo', dia: 0, opcion: { i: 0, j: 0, k: 0 } });
});

// ─── Lo que da el día ─────────────────────────────────────────────────────────────────────────

const composicion = (energyKcal, proteinG, carbohydrateG, fatG, fiberG = '1') => ({ referenceAmount: '100g', energyKcal, proteinG, carbohydrateG, fatG, fiberG });
const CATALOGO = { [POLLO]: { composition: composicion('200', '30', '0', '8', '0'), foodGroup: 'MEAT', retired: false }, [ARROZ]: { composition: composicion('100', '2', '22', '0'), foodGroup: 'GRAINS', retired: false }, [HUEVO]: { composition: composicion('150', '12', '1', '11'), foodGroup: 'EGGS', retired: false } };
const enUnaComida = (label, ...opciones) => ({ label, prescriptionMode: 'DISH_OPTIONS', options: opciones.map((items, k) => ({ label: `Opción ${k + 1}`, items })) });
const leer = (meals, delCatalogo = (x) => CATALOGO[x]) => {
  const d = { label: 'Día', meals };
  const ids = L.alimentosDelBorrador([d], null);
  return L.leerElDia(d, 0, { nombres: NOMBRES, recetas: {} }, L.composicionesDe(ids, delCatalogo), delCatalogo, null);
};
const KCAL = 'energyKcal';

test('el día suma lo menos y lo más de cada comida, y la línea pasa por la elegida', () => {
  const dia = leer([enUnaComida('Almuerzo', [item(POLLO), item(ARROZ)], [item(ARROZ, 200)]), enUnaComida('Cena', [item(HUEVO)])]);
  const da = L.loQueDa(dia, 0, {}, KCAL);
  assert.deepEqual([da.menos, da.mas, da.linea, da.entero], [[0, 200, 350], [0, 300, 450], [0, 300, 450], true]);
  assert.deepEqual(L.loQueDa(dia, 0, { '0-0': 1 }, KCAL).linea, [0, 200, 350]);
  const dicho = L.elDiaDicho(dia, 'kcal', [da], false);
  assert.deepEqual(dicho, { antes: 'Elija lo que elija,', cuanto: 'de\u00a0350\u00a0a\u00a0450', despues: '\u00a0kcal. La línea, con la primera de cada comida.', falta: null });
  assert.equal(dia.comidas[0].opciones[0].peso, '200\u00a0g');
  assert.ok(dia.comidas[0].opciones[0].lleva.some((a) => a.group === 'MEAT'));
  assert.equal(L.fibraDelDia(dia), '2\u00a0a\u00a03');
});

test('a medio armar suma lo que hay y dice qué falta: lo que falta no es cero', () => {
  const dia = leer([enUnaComida('Almuerzo', [item(POLLO)]), enUnaComida('Merienda', []), enUnaComida('Cena', [item(HUEVO)], [item(ARROZ, null)])]);
  const da = L.loQueDa(dia, 0, {}, KCAL);
  assert.equal(da.entero, false);
  assert.equal(da.tramos[1], null);
  assert.deepEqual(da.mas, [0, 200, 200, 350]);
  const dicho = L.elDiaDicho(dia, 'kcal', [da], false);
  assert.equal(dicho.antes, 'Con lo que hay,');
  assert.equal(dicho.falta, 'Falta cargar merienda. «Arroz» va sin cantidad.');
  assert.equal(L.fibraDelDia(dia), null);
});

test('sin nada cargado no muestra ceros; mientras se lee, lo dice', () => {
  const vacio = leer([enUnaComida('Almuerzo', []), enUnaComida('Cena', [])]);
  const da = L.loQueDa(vacio, 0, {}, KCAL);
  assert.equal(da.algo, false);
  assert.deepEqual(L.elDiaDicho(vacio, 'kcal', [da], false), { antes: 'Todavía no hay nada que sumar.', cuanto: null, despues: '', falta: 'Falta cargar almuerzo y cena.' });
  const leyendo = leer([enUnaComida('Almuerzo', [item(POLLO)])], () => undefined);
  assert.match(L.elDiaDicho(leyendo, 'kcal', [L.loQueDa(leyendo, 0, {}, KCAL)], false).antes, /^Leyendo/);
});

test('las reglas ponen el objetivo de los cuatro en el mismo lugar, y se achican si algo lo pasa por mucho', () => {
  const dia = leer([enUnaComida('Almuerzo', [item(POLLO)], [item(POLLO, 200)])]);
  const da = ['energyKcal', 'proteinG'].map((n) => L.loQueDa(dia, 0, {}, n));
  const justas = L.enSuRegla(da, { energyKcal: 400, proteinG: 60 });
  assert.ok(justas.every((r) => Math.abs(r.objetivo - 0.7) < 1e-9 && Math.abs(r.hasta - 0.7) < 1e-9 && Math.abs(r.desde - 0.35) < 1e-9));
  const pasadas = L.enSuRegla(da, { energyKcal: 100, proteinG: 60 });
  assert.ok(pasadas.every((r) => r.hasta <= 1));
  assert.equal(pasadas[0].objetivo, pasadas[1].objetivo);
  assert.equal(L.enSuRegla(da, null)[0].objetivo, null);
});
