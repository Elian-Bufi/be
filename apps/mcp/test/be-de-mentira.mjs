/** Una API de BE de mentira, para probar el conector sin red. Anota cada pedido. */
export const CLAVE = 'clave-de-prueba-que-no-se-muestra';
const ejercicio = (id, name, muscleGroup, equipment, zonas = [], extra = {}) => ({
  exerciseId: id,
  versionId: `v-${id}`,
  name,
  provenance: 'CONTROLLED_IMPORT',
  available: true,
  muscleZones: zonas.map(([zoneId, role]) => ({ zoneId, role })),
  classification: { muscleGroup, equipment, movementPattern: null, joints: null },
  ...extra,
});
export const EJERCICIOS = [
  ejercicio('remo', 'Remo con mancuerna', 'BACK', ['DUMBBELL', 'BENCH'], [['dorsal', 'PRIMARY'], ['biceps', 'SECONDARY']]),
  ejercicio('jalon', 'Jalón al pecho', 'BACK', ['MACHINE'], [['dorsal', 'PRIMARY']]),
  ejercicio('curl', 'Curl con mancuernas', 'ARMS', ['DUMBBELL'], [['biceps', 'PRIMARY']]),
  ejercicio('flexiones', 'Flexiones de brazos', 'CHEST', ['BODYWEIGHT', 'MAT']),
  ejercicio('misterio', 'Ejercicio sin clasificar', null, []),
  ejercicio('demo', 'Ejercicio de demostración', 'BACK', ['DUMBBELL'], [], { provenance: 'BE_SYNTHETIC_SEED' }),
];
const alimento = (id, name, foodGroup, [energyKcal, proteinG, carbohydrateG, fatG, fiberG], extra = {}) => ({
  catalogItemId: id,
  versionId: `v-${id}`,
  name,
  itemType: 'FOOD',
  composition: { referenceAmount: '100g', energyKcal, proteinG, carbohydrateG, fatG, fiberG },
  provenance: 'CONTROLLED_IMPORT',
  available: true,
  foodGroup,
  originLevel: 'VERIFIED',
  householdMeasures: [],
  ...extra,
});
export const ALIMENTOS = [
  alimento('pollo', 'Pechuga de pollo, cruda', 'MEAT', [120, 22.5, 0, 2.6, 0]),
  alimento('arroz', 'Arroz blanco, cocido', 'GRAINS', [130, 2.7, 28, 0.3, null]),
  alimento('queso', 'Queso cremoso', 'DAIRY', [300, 20, 2, 24, 0]),
  alimento('leche', 'Leche', 'DAIRY', [60, 3.2, 4.8, 3.2, 0], { composition: { referenceAmount: '100ml', energyKcal: 60, proteinG: 3.2, carbohydrateG: 4.8, fatG: 3.2, fiberG: 0 }, householdMeasures: [{ kind: 'CUP', amount: 200 }] }),
  alimento('barrita', 'Barrita', null, [400, 30, 40, 10, 5], { originLevel: 'UNVERIFIED' }),
  alimento('fideos', 'Fideos de demostración', 'GRAINS', [158, 5, 31, 1, 2], { provenance: 'BE_SYNTHETIC_SEED', originLevel: 'UNVERIFIED' }),
];
const dato = (value, missing = []) => ({ value: value === null ? null : String(value), missing });
const receta = (id, name, tipos, ingredientes, [k, p, c, g, f], falta = []) => ({
  recipeId: id,
  recipeVersionId: `rv-${id}`,
  name,
  description: null,
  servings: 2,
  mealTypes: tipos,
  ingredients: ingredientes.map(([i, n], order) => ({ order, catalogItemId: i, catalogItemVersionId: `v-${i}`, name: n, quantity: { value: 100, unit: 'g' }, preparationState: 'RAW' })),
  steps: ['Mezclar.', 'Servir.'],
  calculation: { perServing: { energyKcal: dato(k), proteinG: dato(p), carbohydrateG: dato(c), fatG: dato(g), fiberG: dato(f, falta) } },
});
export const RECETAS = [
  receta('bowl', 'Bowl de pollo y arroz', ['LUNCH_OR_DINNER'], [['pollo', 'Pechuga de pollo, cruda'], ['arroz', 'Arroz blanco, cocido']], [250, 25.2, 28, 2.9, 0.4], [{ key: '1', reason: 'X' }]),
  receta('gratinado', 'Pollo gratinado', ['LUNCH_OR_DINNER'], [['pollo', 'Pechuga de pollo, cruda'], ['queso', 'Queso cremoso']], [420, 42.5, 2, 26.6, 0]),
  receta('rara', 'Ensalada rara', [], [['desconocido', 'Hojas de algo']], [80, 3, 5, 4, 2]),
];
export const PLANTILLAS = [
  {
    key: 'BE-CUERPO-COMPLETO',
    name: 'Cuerpo completo · 3 días',
    description: 'Para quien empieza.',
    split: 'FULL_BODY',
    daysPerWeek: 3,
    weeks: 8,
    validation: 'PROPOSAL',
    phases: [{ name: 'Base', purpose: 'Aprender.', weeks: 4, progression: null, sessions: [{ label: 'A', exercises: [{ exerciseId: 'remo', name: 'Remo con mancuerna', prescription: '3 × 10' }] }] }],
  },
];

/** Las plantillas propias y las rutinas en preparación, con sus versiones. `cosas` queda a la vista para cambiarlas desde la prueba. */
function plantillasDeMentira() {
  const cosas = new Map();
  let ultimo = 0;
  const nuevoId = () => `00000000-0000-4000-8000-${String(++ultimo).padStart(12, '0')}`;
  /** DL-258: BE guarda la cita sola y devuelve la opción con los alimentos de una porción. */
  const conPorciones = (s) => {
    const r = structuredClone(s);
    for (const o of (r.dayTypes ?? []).flatMap((d) => d.meals.flatMap((m) => m.options))) {
      const receta = RECETAS.find((x) => x.recipeVersionId === o.recipeVersionId);
      if (receta && o.items.length === 0) o.items = receta.ingredients.map((i) => ({ catalogItemId: i.catalogItemId, quantity: { value: i.quantity.value / receta.servings, unit: 'g' }, preparationState: i.preparationState, note: null }));
    }
    return r;
  };
  const salida = (c) => ({ ...c, structure: conPorciones(c.structure), tipo: undefined, exercises: Object.fromEntries(EJERCICIOS.map((e) => [e.versionId, { exerciseId: e.exerciseId, exerciseName: e.name, available: true }])) });
  const sube = (v) => `v${Number(v.slice(1)) + 1}`;
  const error = (json, status, code) => json(status, { error: { code, message: 'Ya tenés una plantilla con ese nombre.' } });
  const atender = ({ method, ruta, cuerpo }, json) => {
    const [, area, familia, id, accion] = ruta.split('/');
    const borrador = area === 'training' ? 'borrador' : 'comidas_a_medias';
    const tipo = familia === 'plan-template-drafts' ? borrador : familia !== 'plan-templates' ? null : area === 'training' ? 'rutina' : 'comidas';
    if (!tipo) return null;
    if (!id && method === 'GET') return json(200, { data: [...cosas.values()].filter((c) => c.tipo === tipo).map(salida), page: { hasMore: false, nextCursor: null } });
    if (!id && tipo === borrador) {
      const propio = area === 'training' ? { structure: { blocks: [] }, planning: null, sessionCount: 0 } : { structure: { dayTypes: [] }, items: {}, mealCount: 0 };
      const c = { tipo, draftId: nuevoId(), templateId: null, baseVersionNumber: null, version: 'v1', name: '', description: null, ...propio };
      cosas.set(c.draftId, c);
      return json(201, { data: salida(c) });
    }
    if (!id) {
      if ([...cosas.values()].some((c) => c.tipo === tipo && c.name === cuerpo.name)) return error(json, 409, 'TEMPLATE_NAME_TAKEN');
      const c = { tipo, templateId: nuevoId(), version: 'v1', versionNumber: 1, name: cuerpo.name, description: cuerpo.description, structure: cuerpo.structure, items: {}, mealCount: 1 };
      cosas.set(c.templateId, c);
      return json(201, { data: salida(c) });
    }
    const c = cosas.get(id);
    if (!c) return error(json, 404, 'RESOURCE_NOT_FOUND');
    if (method === 'GET') return json(200, { data: salida(c) });
    if (accion === 'draft') {
      const previo = [...cosas.values()].find((x) => x.tipo === borrador && x.templateId === id);
      const b = previo ?? { ...c, tipo: borrador, draftId: nuevoId(), version: 'v1', baseVersionNumber: c.versionNumber };
      cosas.set(b.draftId, b);
      return json(previo ? 200 : 201, { data: salida(b) });
    }
    if (cuerpo.expectedVersion !== c.version) return error(json, 409, 'VERSION_CONFLICT');
    if (accion === 'review') return json(200, { data: { valid: true, version: c.version, issues: [], toComplete: [] } });
    if (accion === 'discard') return cosas.delete(id) && json(200, { data: { draftId: id } });
    if (c.templateId && tipo === borrador && cuerpo.name !== undefined) return error(json, 422, 'VALIDATION_FAILED');
    const { expectedVersion: _v, copyQuantities: _c, ...cambios } = cuerpo;
    Object.assign(c, cambios, { version: sube(c.version), ...(tipo === 'comidas' ? { versionNumber: c.versionNumber + 1 } : {}) });
    return json(tipo === 'comidas' ? 201 : 200, { data: salida(c) });
  };
  return { cosas, atender, nuevoId };
}

export function beDeMentira({ porPagina = 2, responder } = {}) {
  const pedidos = [];
  const { cosas, atender: plantillas, nuevoId } = plantillasDeMentira();
  let sesiones = 0;
  const json = (status, cuerpo) => new Response(cuerpo === null ? null : JSON.stringify(cuerpo), { status });
  const pagina = (filas, cursor) => {
    const desde = Number(cursor ?? 0);
    const hasMore = desde + porPagina < filas.length;
    return json(200, { data: filas.slice(desde, desde + porPagina), page: { limit: porPagina, hasMore, nextCursor: hasMore ? String(desde + porPagina) : null } });
  };
  const conNombre = (filas, q) => filas.filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase()));
  const pedir = async (url, { method, headers, body }) => {
    const { pathname, searchParams, origin } = new URL(url);
    const ruta = pathname.replace('/api/v1', '');
    const cuerpo = body ? JSON.parse(body) : undefined;
    const pedido = { origin, method, ruta, cuerpo, consulta: Object.fromEntries(searchParams), token: headers.authorization ?? null, clave: headers['idempotency-key'] ?? null };
    pedidos.push(pedido);
    const propia = await responder?.(pedido, pedidos);
    if (propia) return propia;
    if (method === 'POST' && (ruta === '/auth/sessions' || ruta === '/auth/connection-sessions')) return json(201, { data: { session: { accessToken: `t${++sesiones}` } } });
    if (method === 'DELETE' && ruta === '/auth/sessions/current') return json(204, null);
    if (ruta === '/training/exercises/search') return pagina(conNombre(EJERCICIOS, cuerpo.q), cuerpo.cursor);
    if (ruta === '/nutrition/catalog-items/search') return pagina(conNombre(ALIMENTOS, cuerpo.q), cuerpo.cursor);
    if (ruta === '/nutrition/recipe-book') return pagina(conNombre(RECETAS, pedido.consulta.q), pedido.consulta.cursor);
    if (ruta === '/training/be-templates') return json(200, { data: PLANTILLAS });
    const dePlantillas = plantillas(pedido, json);
    if (dePlantillas) return dePlantillas;
    if (ruta === '/nutrition/recipe-calculations') {
      const total = {};
      for (const k of ['energyKcal', 'proteinG', 'carbohydrateG', 'fatG', 'fiberG']) {
        let suma = 0;
        const missing = [];
        cuerpo.ingredients.forEach((i, n) => {
          const v = ALIMENTOS.find((a) => a.catalogItemId === i.catalogItemId).composition[k];
          if (v === null) missing.push({ key: String(n), reason: 'X' });
          else suma += (v * i.quantity.value) / 100;
        });
        total[k] = dato(suma, missing);
      }
      return json(200, { data: { calculation: { total, perServing: total } } });
    }
    return json(404, {});
  };
  return { pedir, pedidos, cosas, nuevoId };
}
