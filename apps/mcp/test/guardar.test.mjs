import assert from 'node:assert/strict';
import test from 'node:test';
import { crearBe, ErrorDeBe } from '../src/be.mjs';
import { crearCatalogo } from '../src/catalogo.mjs';
import { estadoDe, loQueFalta, rangoDelDia } from '../src/comidas.mjs';
import { crearPlantillas } from '../src/plantillas.mjs';
import { ejerciciosDe, loGuardado, paraGuardar, problemasDe, resolver, seConservaEntera } from '../src/rutina.mjs';
import { conConector } from './con-conector.mjs';
import { beDeMentira, CLAVE } from './be-de-mentira.mjs';
import { ficha, fichaDe, RUTINA } from './rutina-de-prueba.mjs';

const guardada = () => ({ name: RUTINA.nombre, description: null, ...paraGuardar(resolver(RUTINA, ficha)) });
const sinNombres = (r) => {
  const copia = structuredClone(r);
  for (const e of ejerciciosDe(copia)) delete e.nombre;
  return copia;
};
const con = (opciones) => {
  const falsa = beDeMentira({ porPagina: 50, ...opciones });
  const be = crearBe({ api: 'https://api.example.invalid/api/v1', correo: 'pro@example.invalid', clave: CLAVE, guardar: true, pedir: falsa.pedir });
  return { ...falsa, plantillas: crearPlantillas(be, crearCatalogo(be)) };
};
const CORTA = { nombre: 'Espalda en casa', fases: [{ nombre: 'Única', semanas: 4, sesiones: [{ nombre: 'Día A', ejercicios: [{ id: 'remo', series: 3, repeticiones: { desde: 8, hasta: 10 }, rir: 2 }] }] }] };
const ejercicio = (cambios) => {
  const r = structuredClone(CORTA);
  Object.assign(r.fases[0].sesiones[0].ejercicios[0], cambios);
  return r;
};

test('lo que se guarda se vuelve a leer igual, y se puede volver a escribir entero', () => {
  assert.deepEqual(sinNombres(loGuardado(guardada(), fichaDe)), RUTINA);
  assert.equal(seConservaEntera(guardada(), ficha, fichaDe), true);
});

test('lo que el profesional cargó en BE y acá no tiene lugar se nota: libras, aproximaciones, series distintas, reglas propias', () => {
  const cambios = {
    libras: (g) => (g.structure.blocks[0].sessions[0].prescriptions[0].suggestedLoad = { value: 60, unit: 'lb' }),
    'kilos en una sola serie': (g) => (g.structure.blocks[0].sessions[0].prescriptions[0].sets[1].suggestedLoad = { value: 60, unit: 'kg' }),
    aproximaciones: (g) => g.structure.blocks[0].sessions[0].prescriptions[0].sets.unshift({ repetitions: { value: 5 }, setKind: 'WARM_UP' }),
    'series distintas': (g) => (g.structure.blocks[0].sessions[0].prescriptions[0].sets[3].repetitions = { value: 6 }),
    'regla de un ejercicio': (g) => (g.planning.progressions[0].prescriptionIds = [g.structure.blocks[0].sessions[0].prescriptions[0].prescriptionId]),
    'un dato propio': (g) => g.structure.blocks[0].sessions[0].prescriptions[0].professionalParameters.push({ label: 'Tempo', value: '3-1-1', unit: null }),
    redondeo: (g) => (g.planning.loadRounding = 5),
    'otra versión del ejercicio': (g) => (g.structure.blocks[0].sessions[0].prescriptions[0].exerciseVersionId = 'v-vieja'),
  };
  for (const [que, cambiar] of Object.entries(cambios)) {
    const g = guardada();
    cambiar(g);
    assert.equal(seConservaEntera(g, ficha, fichaDe), false, que);
  }
});

test('el RIR y el descanso repetidos en cada serie, como los guarda el editor, no impiden reescribirla; uno distinto, sí', () => {
  const g = guardada();
  const p = g.structure.blocks[0].sessions[0].prescriptions[0];
  p.sets.forEach((s) => Object.assign(s, { rir: 2, restSeconds: 120 }));
  delete p.restSeconds;
  assert.equal(seConservaEntera(g, ficha, fichaDe), true);
  assert.deepEqual(sinNombres(loGuardado(g, fichaDe)), RUTINA);
  p.sets[3].rir = 0;
  assert.equal(seConservaEntera(g, ficha, fichaDe), false);
  p.sets[3].rir = 2;
  p.sets[0].restSeconds = 60;
  assert.equal(seConservaEntera(g, ficha, fichaDe), false);
});

test('el tiempo va en cada serie; el que este conector anotaba antes como un dato suelto se lee igual y al guardar pasa a su lugar (DL-263)', () => {
  const plancha = (g) => g.structure.blocks[0].sessions[0].prescriptions.at(-1);
  const nueva = guardada();
  assert.deepEqual(plancha(nueva).sets, Array.from({ length: 3 }, () => ({ repetitions: { seconds: 30 } })));
  assert.deepEqual(plancha(nueva).professionalParameters, []);
  assert.equal(nueva.planning.withoutIntensity.includes(plancha(nueva).prescriptionId), false);

  const deAntes = guardada();
  Object.assign(plancha(deAntes), { sets: Array.from({ length: 3 }, () => ({ repetitions: null })), professionalParameters: [{ label: 'Tiempo', value: 30, unit: 's' }] });
  assert.deepEqual(sinNombres(loGuardado(deAntes, fichaDe)), RUTINA);
  assert.equal(seConservaEntera(deAntes, ficha, fichaDe), true);

  plancha(nueva).sets[2].repetitions = { seconds: 20 };
  assert.equal(seConservaEntera(nueva, ficha, fichaDe), false, 'tiempos distintos entre series');
});

test('lo que no cierra se dice con su lugar', () => {
  const casos = [
    [{ segundos: 30 }, /uno solo/],
    [{ repeticiones: undefined, minutos: 20 }, /minutos son para el cardio/],
    [{ series: undefined }, /faltan las series/],
    [{ porcentaje_rm: 80 }, /no los dos/],
    [{ repeticiones: undefined, segundos: 30 }, /por tiempo no lleva RIR/],
    [{ id: 'bici', series: undefined, repeticiones: undefined, rir: undefined, minutos: 20, vueltas: 'X' }, /dos ejercicios o más/],
    [{ id: 'bici' }, /es cardio y se indica en minutos/],
    [{ vueltas: 'Par' }, /dos ejercicios o más/],
  ];
  for (const [cambio, esperado] of casos) assert.match(problemasDe(resolver(ejercicio(cambio), ficha)).join('\n'), esperado, JSON.stringify(cambio));
  assert.match(problemasDe(resolver(ejercicio({ segundos: 30 }), ficha))[0], /^Remo con mancuerna, en «Día A» de «Única»/);
  const fase = (cambio) => problemasDe(resolver({ ...CORTA, fases: [{ ...CORTA.fases[0], ...cambio }] }, ficha)).join('\n');
  assert.match(fase({ descarga: { semana: 6 } }), /cae en la semana 6 y la fase dura 4/);
  assert.match(fase({ progresion: { modelo: 'Doble progresión' } }), /necesita el rango/);
  assert.match(fase({ progresion: { modelo: 'Lineal', ondas: [100, 80, 90] } }), /ahí no va ondas/);
  assert.throws(() => resolver(ejercicio({ id: 'inventado' }), ficha), /inventado/);
});

test('los kilos dictados se guardan y se vuelven a leer: uno para todas las series o uno por serie (DL-271)', async () => {
  for (const kilos of [60, [60, 62.5, 65]]) {
    const { plantillas, cosas, pedidos } = con();
    const { guardado } = await plantillas.guardarRutina(ejercicio({ kilos }));
    assert.equal(pedidos.find((p) => p.method === 'PATCH').cuerpo.copySuggestedLoads, true);
    const [p] = cosas.get(guardado.draftId).structure.blocks[0].sessions[0].prescriptions;
    assert.deepEqual(p.sets.map((s) => (s.suggestedLoad ?? p.suggestedLoad).value), Array.isArray(kilos) ? kilos : [60, 60, 60]);
    const { contenido, completa } = await plantillas.ver('borrador', guardado.draftId);
    assert.equal(completa, true);
    assert.deepEqual(contenido.fases[0].sesiones[0].ejercicios[0].kilos, kilos);
  }
});

test('sin kilos dictados no se toca lo que BE hace con las cargas; los que no se van a conservar no se pisan', async () => {
  const { plantillas, cosas, pedidos } = con();
  const { guardado } = await plantillas.guardarRutina(CORTA);
  assert.equal('copySuggestedLoads' in pedidos.find((p) => p.method === 'PATCH').cuerpo, false);
  const b = cosas.get(guardado.draftId);
  b.structure.blocks[0].sessions[0].prescriptions[0].suggestedLoad = { value: 20, unit: 'kg' };
  b.copySuggestedLoads = false;
  await assert.rejects(plantillas.guardarRutina(CORTA, { tipo: 'borrador', id: guardado.draftId, version: b.version }), /no la toqué/);
});

test('los kilos como los deja el editor, repetidos en cada serie, se leen una vez; una serie que dice que no lleva no toma los del ejercicio', () => {
  const g = guardada();
  const p = g.structure.blocks[0].sessions[0].prescriptions[0];
  Object.assign(p, { suggestedLoad: null });
  p.sets.forEach((s) => (s.suggestedLoad = { value: 80, unit: 'kg' }));
  assert.equal(loGuardado(g, fichaDe).fases[0].sesiones[0].ejercicios[0].kilos, 80);
  assert.equal(seConservaEntera(g, ficha, fichaDe), true);
  p.loadBasis = 'PER_IMPLEMENT';
  assert.equal(loGuardado(g, fichaDe).fases[0].sesiones[0].ejercicios[0].los_kilos_son, 'de cada mancuerna');
  assert.equal(seConservaEntera(g, ficha, fichaDe), true);
  p.suggestedLoad = { value: 80, unit: 'kg' };
  p.sets[0].suggestedLoad = null;
  assert.equal(loGuardado(g, fichaDe).fases[0].sesiones[0].ejercicios[0].kilos, undefined);
  assert.equal(seConservaEntera(g, ficha, fichaDe), false);
});

test('kilos que no cierran: con % RM, en el cardio o para otra cantidad de series', () => {
  const problemas = (c) => problemasDe(resolver(ejercicio(c), ficha)).join(' ');
  assert.match(problemas({ kilos: 60, rir: undefined, porcentaje_rm: 80 }), /kilos o % RM, no los dos/);
  assert.match(problemas({ kilos: [60, 65] }), /son 3 series y hay kilos para 2/);
  assert.match(problemas({ id: 'bici', series: undefined, repeticiones: undefined, rir: undefined, minutos: 20, kilos: 10 }), /cardio no lleva kilos/);
  assert.match(problemas({ los_kilos_son: 'en total' }), /va con los kilos/);
  assert.equal(problemas({ kilos: 60 }), '');
});

test('una rutina nueva queda en preparación, con todo adentro', async () => {
  const { plantillas, cosas, pedidos } = con();
  const { guardado } = await plantillas.guardarRutina(CORTA);
  const [b] = cosas.values();
  assert.equal(b.tipo, 'borrador');
  assert.equal(b.name, 'Espalda en casa');
  assert.equal(guardado.version, 'v2');
  assert.deepEqual(b.planning.phases, [{ blockId: b.structure.blocks[0].blockId, weeks: 4 }]);
  assert.ok(!pedidos.some((p) => p.ruta.endsWith('/publish')));
});

test('para cambiar una hay que haber leído la última versión', async () => {
  const { plantillas, cosas } = con();
  const { guardado } = await plantillas.guardarRutina(CORTA);
  const sobre = { tipo: 'borrador', id: guardado.draftId, version: guardado.version };
  const { contenido, completa, version } = await plantillas.ver('borrador', guardado.draftId);
  assert.equal(completa, true);
  assert.equal(version, sobre.version);
  contenido.fases[0].sesiones[0].ejercicios[0].series = 4;
  await plantillas.guardarRutina(contenido, sobre);
  assert.equal(cosas.get(guardado.draftId).structure.blocks[0].sessions[0].prescriptions[0].sets.length, 4);
  await assert.rejects(plantillas.guardarRutina(contenido, sobre), /Cambió en BE/);
});

test('no pisa lo que el profesional cargó en BE', async () => {
  const { plantillas, cosas } = con();
  const { guardado } = await plantillas.guardarRutina(CORTA);
  const b = cosas.get(guardado.draftId);
  b.structure.blocks[0].sessions[0].prescriptions[0].suggestedLoad = { value: 20, unit: 'lb' };
  await assert.rejects(plantillas.guardarRutina(CORTA, { tipo: 'borrador', id: guardado.draftId, version: b.version }), /no la toqué/);
  assert.equal(b.version, guardado.version);
});

test('los cambios de una plantilla que ya existe van a su preparación, sin tocar el nombre; si ya había una, no se pisa', async () => {
  const { plantillas, cosas, nuevoId } = con();
  const id = nuevoId();
  const original = paraGuardar(resolver(CORTA, new Map([...ficha])));
  cosas.set(id, { tipo: 'rutina', templateId: id, version: 'v3', name: 'La de siempre', description: null, ...original });
  const sobre = { tipo: 'rutina', id, version: 'v3' };
  const r = await plantillas.guardarRutina(ejercicio({ series: 5 }), sobre);
  assert.equal(r.deUnaExistente, true);
  assert.equal(r.guardado.name, 'La de siempre');
  assert.deepEqual(cosas.get(id).structure, original.structure);
  await assert.rejects(plantillas.guardarRutina(CORTA, sobre), /ya tiene cambios en preparación/);
});

test('si BE no acepta el contenido no queda un borrador vacío; si no contesta, no se toca y se dice', async () => {
  const mal = con({ responder: ({ method }) => (method === 'PATCH' ? new Response('{"error":{"code":"VALIDATION_FAILED"}}', { status: 422 }) : null) });
  await assert.rejects(mal.plantillas.guardarRutina(CORTA), ErrorDeBe);
  assert.equal(mal.cosas.size, 0);
  const caida = con({
    responder: ({ method }) => {
      if (method === 'PATCH') throw new Error('se cortó');
    },
  });
  await assert.rejects(caida.plantillas.guardarRutina(CORTA), /no sé si llegó a guardarse/);
  assert.equal(caida.cosas.size, 1);
  assert.ok(!caida.pedidos.some((p) => p.ruta.endsWith('/discard')));
});

test('comidas: el estado sale del nombre, y el día va de lo menos a lo más que se puede elegir', () => {
  assert.deepEqual(['Lentejas, cocidas', 'Pechuga de pollo, cruda', 'Pan lactal', 'Papa al horno'].map(estadoDe), ['COOKED', 'RAW', 'AS_PURCHASED', 'COOKED']);
  const c = (kcal, incompletos = []) => ({ kcal, proteinas: 10, carbohidratos: 5, grasas: null, incompletos });
  const r = rangoDelDia([[c(300), c(400)], [c(500, ['kcal'])]]);
  assert.deepEqual(r.kcal, { min: 800, max: 900, incompleto: true });
  assert.deepEqual(r.proteinas, { min: 20, max: 20, incompleto: false });
  assert.equal(r.grasas.incompleto, true);
});

test('a medias: lo que falta se dice por su nombre y no vale cero', () => {
  const dias = [
    { nombre: 'Entreno', comidas: [{ nombre: 'Desayuno', opciones: [] }, { nombre: 'Cena', opciones: [{ nombre: 'Wok' }, { nombre: 'Bowl', recetas: [{ id: 'bowl', porciones: 1 }] }] }] },
    { nombre: 'Descanso', comidas: [] },
  ];
  assert.deepEqual(loQueFalta({ dias }), ['«Desayuno» de «Entreno» no tiene opciones', '«Wok», en «Cena» de «Entreno», no tiene alimentos', '«Descanso» no tiene comidas']);
  assert.deepEqual(rangoDelDia([]).kcal, { min: null, max: null, incompleto: true });
  assert.equal(rangoDelDia([[{ kcal: 300, proteinas: 1, carbohidratos: 1, grasas: 1, incompletos: [] }], []]).kcal.incompleto, true);
});

const POLLO = [{ id: 'pollo', cantidad: 200 }];
const aMedias = (opciones = []) => ({ nombre: 'Volumen', dias: [{ nombre: 'Todos los días', comidas: [{ nombre: 'Almuerzo', opciones: [{ nombre: 'Pollo', alimentos: POLLO }] }, { nombre: 'Cena', opciones }] }] });
const deTipo = (cosas, tipo) => [...cosas.values()].filter((c) => c.tipo === tipo);

test('un plan de comidas a medias: se deja, se sigue y, cuando está, pasa a ser plantilla y no queda repetido', async () => {
  await conConector({ guardar: true }, async ({ usar, cosas }) => {
    const revisado = await usar('revisar_plan_de_comidas', aMedias());
    assert.match(revisado.texto, /^Está a medias\. Le falta:\n- «Cena» no tiene opciones/);
    assert.match(revisado.texto, /240 kcal \(incompleto\)/);
    const entero = await usar('guardar_plan_de_comidas', aMedias());
    assert.equal(entero.mal, true);
    assert.match(entero.texto, /«Cena» no tiene opciones[\s\S]*a_medias/);
    assert.equal(cosas.size, 0);

    const dejado = await usar('guardar_plan_de_comidas', { ...aMedias([{ nombre: 'Wok' }]), a_medias: true });
    assert.match(dejado.texto, /^Quedó a medias en BE: «Volumen»[\s\S]*- «Wok», en «Cena», no tiene alimentos/);
    const [, id, version] = dejado.texto.match(/\[comidas_a_medias (\S+), versión (v\d+)\]/);
    assert.match((await usar('ver_mis_plantillas')).texto, /Planes de comidas a medias:\n- Volumen · /);
    const visto = await usar('ver_mis_plantillas', { una: { tipo: 'comidas_a_medias', id } });
    assert.match(visto.texto, /Le falta:\n- «Wok»/);
    const contenido = JSON.parse(visto.texto.split('\n').at(-1));
    contenido.dias[0].comidas[1].opciones[0].alimentos = POLLO;

    const reemplaza = { tipo: 'comidas_a_medias', id, version };
    const seguido = await usar('guardar_plan_de_comidas', { ...contenido, a_medias: true, reemplaza });
    assert.match(seguido.texto, /No le falta nada/);
    // Con la versión que ya pasó no se toca nada.
    assert.equal((await usar('guardar_plan_de_comidas', { ...contenido, reemplaza })).mal, true);
    assert.equal(deTipo(cosas, 'comidas').length, 0);
    const [, , actual] = seguido.texto.match(/\[comidas_a_medias (\S+), versión (v\d+)\]/);
    assert.match((await usar('guardar_plan_de_comidas', { ...contenido, reemplaza: { ...reemplaza, version: actual } })).texto, /^Quedó guardada en BE: «Volumen», versión 1/);
    assert.deepEqual([deTipo(cosas, 'comidas').length, deTipo(cosas, 'comidas_a_medias').length], [1, 0]);
  });
});

test('a medias sobre una plantilla: la plantilla no cambia hasta terminar, y si cambió mientras tanto no se pisa', async () => {
  const { plantillas, cosas } = con({});
  const plan = aMedias([{ nombre: 'Pollo', alimentos: POLLO }]);
  const { guardado } = await plantillas.guardarComidas(plan);
  const plantilla = { tipo: 'comidas', id: guardado.templateId, version: guardado.version };
  const { guardado: borrador, deUnaExistente } = await plantillas.dejarComidasAMedias(aMedias(), plantilla);
  assert.equal(deUnaExistente, true);
  assert.equal(cosas.get(plantilla.id).versionNumber, 1);
  await assert.rejects(plantillas.dejarComidasAMedias(plan, plantilla), /ya tiene cambios a medias/);

  const deAMedias = { tipo: 'comidas_a_medias', id: borrador.draftId, version: borrador.version };
  cosas.get(plantilla.id).versionNumber = 2;
  await assert.rejects(plantillas.guardarComidas(plan, deAMedias), /cambió en BE después de empezar/);
  assert.ok(cosas.has(borrador.draftId));
  cosas.get(plantilla.id).versionNumber = 1;
  assert.equal((await plantillas.guardarComidas(plan, deAMedias)).guardado.versionNumber, 2);
  assert.ok(!cosas.has(borrador.draftId));

  // Algo sin cantidad, cargado en BE, no tiene lugar acá: no se pisa.
  const { guardado: otro } = await plantillas.dejarComidasAMedias({ ...plan, nombre: 'Otro' });
  cosas.get(otro.draftId).structure.dayTypes[0].meals[0].options[0].items[0].quantity = null;
  await assert.rejects(plantillas.dejarComidasAMedias(plan, { tipo: 'comidas_a_medias', id: otro.draftId, version: otro.version }), /no se pueden conservar/);
});

test('a medias: si BE no lo acepta no queda uno vacío, y si la plantilla ya se guardó no se pierde porque falle el cierre', async () => {
  const falla = (metodo, que) => ({ responder: ({ method, ruta }) => (method === metodo && que.test(ruta) ? new Response('{}', { status: 422 }) : null) });
  const rechazado = con(falla('PATCH', /plan-template-drafts/));
  await assert.rejects(rechazado.plantillas.dejarComidasAMedias(aMedias()), ErrorDeBe);
  assert.equal(rechazado.cosas.size, 0);

  const sinCierre = con(falla('POST', /discard$/));
  const { guardado } = await sinCierre.plantillas.dejarComidasAMedias(aMedias());
  const r = await sinCierre.plantillas.guardarComidas(aMedias([{ nombre: 'Pollo', alimentos: POLLO }]), { tipo: 'comidas_a_medias', id: guardado.draftId, version: guardado.version });
  assert.equal(r.quedoElDeAMedias, true);
  assert.equal(deTipo(sinCierre.cosas, 'comidas').length, 1);
});

test('con una BE que todavía no guarda comidas a medias, la lista anda igual y al dejarlo se dice', async () => {
  const { plantillas } = con({ responder: ({ ruta }) => (/^\/nutrition\/.*(plan-template-drafts|\/draft$)/.test(ruta) ? new Response('{"error":{"code":"RESOURCE_NOT_FOUND"}}', { status: 404 }) : null) });
  const { comidas, comidasAMedias } = await plantillas.listar();
  assert.deepEqual([comidas, comidasAMedias], [[], undefined]);
  await assert.rejects(plantillas.dejarComidasAMedias(aMedias()), /todavía no guarda planes de comidas a medias/);
  const { guardado } = await plantillas.guardarComidas(aMedias([{ nombre: 'Pollo', alimentos: POLLO }]));
  await assert.rejects(plantillas.dejarComidasAMedias(aMedias(), { tipo: 'comidas', id: guardado.templateId, version: guardado.version }), /todavía no guarda/);
});

test('de punta a punta: revisar no guarda, guardar deja la rutina y las comidas, y se ven en la lista', async () => {
  await conConector({ guardar: true }, async ({ cliente, usar, pedidos }) => {
    const { tools } = await cliente.listTools();
    assert.equal(tools.length, 11);
    const queGuardan = tools.filter((t) => !t.annotations.readOnlyHint).map((t) => t.name);
    assert.deepEqual(queGuardan.sort(), ['guardar_plan_de_comidas', 'guardar_rutina']);
    assert.match(cliente.getInstructions(), /Guardá solo cuando el profesional lo pida/);

    const revisada = await usar('revisar_rutina', CORTA);
    assert.match(revisada.texto, /Remo con mancuerna: 3 × 8–10 · RIR 2/);
    assert.match(revisada.texto, /Dorsal ancho 3 · Bíceps 1,5\./);
    const plan = { nombre: 'Simple', dias: [{ nombre: 'Todos los días', comidas: [{ nombre: 'Almuerzo', opciones: [{ nombre: 'Pollo con arroz', alimentos: [{ id: 'pollo', cantidad: 200 }, { id: 'arroz', cantidad: 100 }] }, { nombre: 'Bowl', recetas: [{ id: 'bowl', porciones: 1 }] }] }] }] };
    const comidas = await usar('revisar_plan_de_comidas', plan);
    // 200 g de pollo y 100 g de arroz: 240 + 130. El bowl, media receta de 100 g y 100 g: 60 + 65.
    assert.match(comidas.texto, /125 a 370 kcal/);
    assert.match(comidas.texto, /- Bowl: .* · receta «Bowl de pollo y arroz»/);
    assert.ok(!pedidos.some((p) => /plan-template/.test(p.ruta)));

    assert.match((await usar('guardar_rutina', CORTA)).texto, /^Quedó en preparación en BE: «Espalda en casa» \[borrador [0-9a-f-]+, versión v2\]/);
    const guardadas = await usar('guardar_plan_de_comidas', plan);
    assert.match(guardadas.texto, /^Quedó guardada en BE: «Simple», versión 1/);
    assert.match((await usar('guardar_plan_de_comidas', plan)).texto, /Ya tenés una plantilla con ese nombre/);
    const lista = (await usar('ver_mis_plantillas')).texto;
    assert.match(lista, /Espalda en casa/);
    const [, id, version] = guardadas.texto.match(/\[comidas (\S+), versión (v\d+)\]/);
    const una = await usar('ver_mis_plantillas', { una: { tipo: 'comidas', id } });
    const contenido = JSON.parse(una.texto.split('\n').at(-1));
    contenido.dias[0].comidas[0].opciones[0].alimentos[1].cantidad = 150;
    assert.deepEqual(contenido.dias[0].comidas[0].opciones[1], { nombre: 'Bowl', recetas: [{ id: 'bowl', nombre: 'Bowl de pollo y arroz', porciones: 1 }] });
    assert.match((await usar('guardar_plan_de_comidas', { ...contenido, reemplaza: { id, version } })).texto, /versión 2/);
    assert.equal((await usar('guardar_plan_de_comidas', { ...contenido, reemplaza: { id, version } })).mal, true);
  });
});
