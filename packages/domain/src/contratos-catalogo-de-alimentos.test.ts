/**
 * DL-210 · el catálogo de alimentos de BE en Administración (familia ALI, 10 a 14), en el dominio: TEST-ABA-D01 a D06.
 * Cada prueba dice la mutación que la tiene que hacer fallar. Las de la API, con la base, son TEST-ABA-01 a 09
 * (test/integration/catalogo-de-alimentos-de-be.int-spec.ts) y el bloque ALI-10 a 14 de test/integration/contrato.int-spec.ts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AlimentoDeBeAdministradoSchema,
  CambiarAlimentoDeBeRequestSchema,
  cambioDelAlimentoEnPalabras,
  composicionNormalizada,
  ConsultarCatalogoDeAlimentosRequestSchema,
  COPY_CATALOGO_DE_ALIMENTOS_EN_ADMINISTRACION as C,
  CrearAlimentoDeBeRequestSchema,
  DisponibilidadDeAlimentoDeBeRequestSchema,
  editableSegunElOrigen,
  energiaCoherente,
  energiaEsperada,
  LIMITES_DE_LA_COMPOSICION,
  mismaComposicion,
  nombreDeAlimentoComparable,
  problemasDeComposicion,
} from './contratos-catalogo-de-alimentos';
import { OPERACIONES } from './openapi';
import { terminosProhibidosDeAdministracionEn } from './terminos-de-administracion';

const AVENA = { referenceAmount: '100g', energyKcal: 379, proteinG: 13.2, carbohydrateG: 67.7, fatG: 6.5, fiberG: 10.1 } as const;

test('TEST-ABA-D01: las cinco operaciones nuevas de la familia ALI, en /admin/food-catalog, con el segundo factor y DL-210 (mutación: sacar una o cambiar su ruta)', () => {
  const nuevas = OPERACIONES.filter((o) => ['API-ALI-10', 'API-ALI-11', 'API-ALI-12', 'API-ALI-13', 'API-ALI-14'].includes(o.id));
  assert.deepEqual(
    nuevas.map((o) => [o.id, o.metodo, o.ruta, o.autenticacion, o.idempotencia]),
    [
      ['API-ALI-10', 'post', '/admin/food-catalog/query', 'SESSION_MFA', false],
      ['API-ALI-11', 'get', '/admin/food-catalog/{catalogItemId}', 'SESSION_MFA', false],
      ['API-ALI-12', 'post', '/admin/food-catalog', 'SESSION_MFA', true],
      ['API-ALI-13', 'post', '/admin/food-catalog/{catalogItemId}/changes', 'SESSION_MFA', true],
      ['API-ALI-14', 'post', '/admin/food-catalog/{catalogItemId}/availability', 'SESSION_MFA', true],
    ],
  );
  for (const o of nuevas) assert.ok(o.fuente.includes('DL-210'), `${o.id} no cita DL-210`);
  // Ninguna choca con la revisión de las cargas a mano (/admin/foods/{catalogItemId}/decisions, API-ALI-06).
  assert.ok(nuevas.every((o) => !o.ruta.startsWith('/admin/foods/')));
});

test('TEST-ABA-D02: los pedidos son estrictos; el alta pide la fuente; la baja lleva un motivo opcional (mutación: aflojar un esquema)', () => {
  const alta = { name: 'Avena instantánea', composition: AVENA, source: 'Rótulo del envase, lote 2026' };
  assert.equal(CrearAlimentoDeBeRequestSchema.safeParse(alta).success, true);
  assert.equal(CrearAlimentoDeBeRequestSchema.safeParse({ ...alta, source: '   ' }).success, false, 'la fuente en blanco no vale');
  assert.equal(CrearAlimentoDeBeRequestSchema.safeParse({ name: alta.name, composition: AVENA }).success, false, 'sin fuente no hay alta');
  assert.equal(CrearAlimentoDeBeRequestSchema.safeParse({ ...alta, extra: 1 }).success, false);
  assert.equal(CrearAlimentoDeBeRequestSchema.safeParse({ ...alta, composition: { ...AVENA, proteinG: -1 } }).success, false, 'ningún valor negativo');
  assert.equal(CrearAlimentoDeBeRequestSchema.safeParse({ ...alta, householdMeasures: [{ kind: 'CUP', amount: 90 }, { kind: 'CUP', amount: 80 }] }).success, false, 'una medida de cada tipo');
  assert.equal(CambiarAlimentoDeBeRequestSchema.safeParse({ expectedVersion: 'v3' }).success, true, 'un cambio vacío es válido (no agrega nada)');
  assert.equal(CambiarAlimentoDeBeRequestSchema.safeParse({ expectedVersion: '3', name: 'x' }).success, false);
  assert.equal(DisponibilidadDeAlimentoDeBeRequestSchema.safeParse({ expectedVersion: 'v2', decision: 'RETIRE', reason: 'Duplicado' }).success, true);
  assert.equal(DisponibilidadDeAlimentoDeBeRequestSchema.safeParse({ expectedVersion: 'v2', decision: 'DELETE' }).success, false, 'no hay borrar');
  assert.equal(ConsultarCatalogoDeAlimentosRequestSchema.safeParse({ state: 'ALL', origin: 'CANON', group: 'GRAINS' }).success, true);
  assert.equal(ConsultarCatalogoDeAlimentosRequestSchema.safeParse({ state: 'WITHDRAWN' }).success, false);
});

test('TEST-ABA-D03: los límites de los valores, cada 100 g y cada 100 ml (mutación: cambiar un límite o una ruta)', () => {
  assert.deepEqual(problemasDeComposicion(AVENA), []);
  // Un macronutriente que pasa los 100 g cada 100 g, y la suma que pasa los 101.
  assert.deepEqual(problemasDeComposicion({ ...AVENA, proteinG: 101 }), [
    { code: 'VALUE_OUT_OF_RANGE', path: 'composition.proteinG' },
    { code: 'MACROS_OVER_TOTAL', path: 'composition' },
  ]);
  assert.deepEqual(problemasDeComposicion({ ...AVENA, proteinG: 30, carbohydrateG: 60, fatG: 11.5 }), [{ code: 'MACROS_OVER_TOTAL', path: 'composition' }]);
  assert.deepEqual(problemasDeComposicion({ ...AVENA, proteinG: 30, carbohydrateG: 60, fatG: 11 }), [], 'hasta 101 por el redondeo');
  // Cada 100 ml: la miel pesa más que su volumen (115 g de carbohidratos en 100 ml es un dato posible).
  assert.deepEqual(problemasDeComposicion({ referenceAmount: '100ml', energyKcal: 430, proteinG: 0.4, carbohydrateG: 115, fatG: 0 }), []);
  assert.deepEqual(problemasDeComposicion({ referenceAmount: '100ml', energyKcal: 430, proteinG: 0.4, carbohydrateG: 151, fatG: 0 }).map((p) => p.code), ['VALUE_OUT_OF_RANGE', 'MACROS_OVER_TOTAL']);
  // La fibra no puede pasar los carbohidratos totales (los incluyen), y la energía no pasa las 900 kcal.
  assert.deepEqual(problemasDeComposicion({ ...AVENA, fiberG: 70 }), [{ code: 'FIBER_OVER_CARBOHYDRATE', path: 'composition.fiberG' }]);
  assert.deepEqual(problemasDeComposicion({ ...AVENA, energyKcal: LIMITES_DE_LA_COMPOSICION.energia + 1 }, 'x'), [{ code: 'ENERGY_OUT_OF_RANGE', path: 'x.energyKcal' }]);
});

test('TEST-ABA-D04: la energía esperada (Atwater, como la curaduría del catálogo base) y la base que no cambia (mutación: usar 4 para la grasa)', () => {
  // 4 × 13,2 + 4 × 67,7 − 2 × 10,1 + 9 × 6,5 = 361,9 ≈ 362.
  assert.equal(energiaEsperada(AVENA), 362);
  assert.equal(energiaCoherente(AVENA), true);
  assert.equal(energiaCoherente({ ...AVENA, energyKcal: 600 }), false, 'muy por encima de lo esperado');
  assert.equal(energiaCoherente({ ...AVENA, energyKcal: 180 }), false, 'muy por debajo');
  assert.equal(energiaCoherente({ ...AVENA, fiberG: null }), true, 'sin fibra, la cuenta sigue');
  // La fibra ausente y la nula son lo mismo («sin dato»); se guarda sin la clave.
  assert.deepEqual(composicionNormalizada({ ...AVENA, fiberG: null }), { referenceAmount: '100g', energyKcal: 379, proteinG: 13.2, carbohydrateG: 67.7, fatG: 6.5 });
  assert.equal(mismaComposicion({ ...AVENA, fiberG: null }, { referenceAmount: '100g', energyKcal: 379, proteinG: 13.2, carbohydrateG: 67.7, fatG: 6.5 }), true);
  assert.equal(mismaComposicion(AVENA, { ...AVENA, referenceAmount: '100ml' }), false);
  assert.equal(nombreDeAlimentoComparable('  Avena   ARROLLADA '), nombreDeAlimentoComparable('avena arrollada'));
  assert.equal(nombreDeAlimentoComparable('Azúcar'), 'azucar');
});

test('TEST-ABA-D05: qué se cambia según el origen (mutación: dejar cambiar los valores de la tabla oficial)', () => {
  assert.deepEqual(editableSegunElOrigen('CANON'), { name: true, composition: true, source: true, details: true });
  assert.deepEqual(editableSegunElOrigen('OFFICIAL_TABLE'), { name: true, composition: false, source: false, details: true });
  assert.deepEqual(editableSegunElOrigen('OPEN_FOOD_FACTS'), { name: true, composition: false, source: false, details: true });
  assert.deepEqual(editableSegunElOrigen('DEMO'), { name: false, composition: false, source: false, details: false });
  // La fila que responde la API: historia, equivalencias y usos solo en el detalle.
  const fila = {
    catalogItemId: '00000000-0000-4000-8000-000000000001',
    versionId: '00000000-0000-4000-8000-000000000002',
    version: 'v3',
    name: 'Avena instantánea',
    composition: AVENA,
    foodGroup: 'GRAINS',
    householdMeasures: [{ kind: 'CUP', amount: 90 }],
    alternativeNames: [],
    available: true,
    origin: 'CANON',
    source: { citation: 'Rótulo', external: null },
    editable: editableSegunElOrigen('CANON'),
    createdAt: '2026-12-02T10:00:00.000Z',
    updatedAt: '2026-12-02T10:00:00.000Z',
  };
  assert.equal(AlimentoDeBeAdministradoSchema.safeParse(fila).success, true);
  assert.equal(AlimentoDeBeAdministradoSchema.safeParse({ ...fila, history: [], equivalentOf: 0, recipeBookUses: [] }).success, true);
  assert.equal(AlimentoDeBeAdministradoSchema.safeParse({ ...fila, origin: 'PROFESSIONAL' }).success, false, 'una carga a mano no es del catálogo de BE');
});

test('TEST-ABA-D06: los textos en voseo, sin «eliminar» ni «borrar» como acción, y la historia en palabras (mutación: un texto de baja con «Eliminar»)', () => {
  const textos: string[] = [];
  const juntar = (v: unknown): void => {
    if (typeof v === 'string') textos.push(v);
    else if (typeof v === 'function') {
      const r = (v as (...a: unknown[]) => unknown)('X', true, true);
      if (typeof r === 'string') textos.push(r);
    } else if (v && typeof v === 'object') Object.values(v).forEach(juntar);
  };
  juntar(C);
  assert.ok(textos.length > 80);
  for (const t of textos) {
    assert.doesNotMatch(t, /\b[Ee]liminar|\bBorrar\b/, t);
    assert.deepEqual(terminosProhibidosDeAdministracionEn(t), [], t);
  }
  assert.equal(C.baja.dar, 'Dar de baja');
  assert.match(C.baja.explicacion, /siguen mostrando como estaba/);
  assert.match(C.formulario.convencion, /por diferencia y con la fibra incluida/);
  assert.equal(C.validacion.macroFueraDeRango(100, false), 'No puede pasar de 100 g cada 100 g.');
  assert.equal(cambioDelAlimentoEnPalabras({ kind: 'GROUP', detail: 'GRAINS', reason: null }), 'Grupo: Cereales, harinas y panificados.');
  assert.equal(cambioDelAlimentoEnPalabras({ kind: 'RETIRED', detail: null, reason: 'Duplicado' }), 'Lo dio de baja. Motivo: Duplicado');
  assert.equal(cambioDelAlimentoEnPalabras({ kind: 'NAME', detail: 'Avena', reason: null }), 'Cambió el nombre a «Avena».');
});
