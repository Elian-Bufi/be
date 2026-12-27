/**
 * DL-266 · la preparación de una plantilla de comidas, sin persona: lo que impide guardarla, lo que queda para completar al
 * adaptarla, los identificadores, cuándo no hay cambios y el contrato de sus ocho operaciones.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { EstructuraDePlanEntradaSchema, type EstructuraDePlanEntrada } from './contratos-nutricion';
import { GuardarPreparacionDePlantillaDeComidasRequestSchema, sinCantidades } from './contratos-plantillas';
import { normalizarEstructura } from './nutricion';
import { CodigoDeProblemaDeLaPlantillaDeComidas, COMIDAS_EN_BLANCO, comidasConIdentificadores, comidasParaCompletarAlAdaptar, comidasSinCambios, problemasParaGuardarLaPlantillaDeComidas } from './preparacion-de-plantilla-de-comidas';

const ALIMENTO = '4f1b2c6e-7a01-4c01-9e02-6a6d2b6a0e02';
const RECETA = '4f1b2c6e-7a01-4c01-9e02-6a6d2b6a0e99';
const con = (e: unknown): EstructuraDePlanEntrada => EstructuraDePlanEntradaSchema.parse(e);
const item = (extra: Record<string, unknown> = {}) => ({ catalogItemId: ALIMENTO, quantity: { value: 80, unit: 'g' }, preparationState: 'COOKED', ...extra });
const comida = (label: string, options: unknown[] = []) => ({ label, prescriptionMode: 'DISH_OPTIONS', options });
const dia = (...meals: unknown[]) => con({ dayTypes: [{ label: 'Día habitual', meals }] });
const completar = (e: EstructuraDePlanEntrada) => comidasParaCompletarAlAdaptar(normalizarEstructura(e, randomUUID)).map((x) => `${x.code} ${x.path}`);

test('DL-266 · lo que impide guardar: el nombre de una plantilla nueva y al menos una comida', () => {
  const vacia = con(COMIDAS_EN_BLANCO);
  assert.deepEqual(problemasParaGuardarLaPlantillaDeComidas({ nueva: true, nombre: ' ', estructura: vacia }), [
    { code: 'TEMPLATE_NAME_REQUIRED', path: 'name' },
    { code: 'TEMPLATE_MEAL_REQUIRED', path: 'dayTypes' },
  ]);
  assert.deepEqual(problemasParaGuardarLaPlantillaDeComidas({ nueva: false, nombre: '', estructura: vacia }), [{ code: 'TEMPLATE_MEAL_REQUIRED', path: 'dayTypes' }]);
  assert.deepEqual(problemasParaGuardarLaPlantillaDeComidas({ nueva: true, nombre: 'Semana tipo', estructura: dia(comida('Desayuno')) }), []);
  assert.deepEqual(Object.values(CodigoDeProblemaDeLaPlantillaDeComidas).sort(), ['TEMPLATE_ARCHIVED', 'TEMPLATE_MEAL_REQUIRED', 'TEMPLATE_NAME_REQUIRED', 'TEMPLATE_NAME_TAKEN', 'TEMPLATE_UNCHANGED']);
});

test('DL-266 · lo incompleto queda para completar al adaptarla, y sin comidas no se repite lo que impide', () => {
  const e = con({
    dayTypes: [
      { label: 'Con entrenamiento', meals: [comida('Desayuno'), comida('Almuerzo', [{ label: 'A', items: [] }, { label: 'B', items: [item({ preparationState: null })] }])] },
      { label: 'Descanso', meals: [] },
    ],
  });
  assert.deepEqual(completar(e), [
    'MEAL_OPTION_REQUIRED dayTypes[0].meals[0]',
    'OPTION_ITEM_REQUIRED dayTypes[0].meals[1].options[0]',
    'PREPARATION_STATE_REQUIRED dayTypes[0].meals[1].options[1].items[0].preparationState',
    'MEAL_REQUIRED dayTypes[1]',
  ]);
  assert.deepEqual(completar(con(COMIDAS_EN_BLANCO)), []);
  assert.deepEqual(completar(con({ dayTypes: [] })), []);
});

test('DL-266 · los identificadores que faltan se agregan, los que hay se conservan y la receta citada no se pierde', () => {
  const e = dia({ ...comida('Almuerzo', [{ label: 'Lentejas', items: [], recipeVersionId: RECETA }, { label: 'Otra', items: [item()] }]), mealId: 'la-mia' });
  const r = comidasConIdentificadores(e, randomUUID);
  const m = r.dayTypes[0]!.meals[0]!;
  assert.equal(m.mealId, 'la-mia');
  assert.deepEqual(m.options.map((o) => o.recipeVersionId ?? null), [RECETA, null]);
  for (const id of [r.dayTypes[0]!.dayTypeId, m.options[0]!.optionId, m.options[1]!.items[0]!.itemId]) assert.equal(typeof id, 'string');
  assert.deepEqual(comidasConIdentificadores(r, randomUUID), r, 'otra vez no cambia nada');
  assert.equal(EstructuraDePlanEntradaSchema.safeParse(r).success, true);
});

test('DL-266 · sin cambios: ni los identificadores ni lo que se omitió cuentan; una cantidad, una receta o el interruptor sí', () => {
  const base = dia(comida('Almuerzo', [{ label: 'A', items: [item()] }, { label: 'B', items: [], recipeVersionId: RECETA }]));
  const abierta = comidasConIdentificadores(base, randomUUID);
  const igual = (e: EstructuraDePlanEntrada, conCantidades = true) => comidasSinCambios({ estructura: base, conCantidades: true }, { estructuraQueIria: e, conCantidades });
  assert.equal(igual(abierta), true);
  assert.equal(igual(abierta, false), false);
  assert.equal(igual(sinCantidades(abierta)), false);
  const sinReceta = structuredClone(abierta);
  delete (sinReceta.dayTypes[0]!.meals[0]!.options[1] as { recipeVersionId?: string }).recipeVersionId;
  assert.equal(igual(sinReceta), false);
  // Con el interruptor apagado, una cantidad escrita no es un cambio: no va a la versión.
  const sinNada = sinCantidades(base);
  assert.equal(comidasSinCambios({ estructura: sinNada, conCantidades: false }, { estructuraQueIria: sinCantidades(abierta), conCantidades: false }), true);
});

test('DL-266 · el pedido de guardar no acepta nada de una persona', () => {
  const guardar = { expectedVersion: 'v1', structure: COMIDAS_EN_BLANCO };
  assert.equal(GuardarPreparacionDePlantillaDeComidasRequestSchema.safeParse({ ...guardar, name: '', copyQuantities: true }).success, true);
  for (const ajeno of ['objectiveVersionId', 'nextReviewAt', 'adviseeId', 'copySuggestedLoads']) assert.equal(GuardarPreparacionDePlantillaDeComidasRequestSchema.safeParse({ ...guardar, [ajeno]: null }).success, false, ajeno);
});

test('DL-266 · el OpenAPI declara las ocho operaciones, iguales a las de entrenamiento salvo lo propio', async () => {
  const { OPERACIONES } = await import('./openapi');
  const de = (id: string) => OPERACIONES.find((o) => o.id === id)!;
  for (const n of ['06', '07', '08', '09', '10', '11', '12', '13']) {
    const comidas = de(`API-TPN-${n}`);
    const entrenamiento = de(`API-TPL-${n}`);
    assert.deepEqual([comidas.metodo, comidas.ruta, comidas.idempotencia], [entrenamiento.metodo, entrenamiento.ruta.replace('/training/', '/nutrition/'), entrenamiento.idempotencia], n);
    assert.match(comidas.fuente, /DL-266/, n);
    if (n !== '10') assert.deepEqual(comidas.errores, entrenamiento.errores, n);
  }
});
