import assert from 'node:assert/strict';
import test from 'node:test';
import { crearBe, ErrorDeBe } from '../src/be.mjs';
import { crearCatalogo } from '../src/catalogo.mjs';
import { estadoDe, rangoDelDia } from '../src/comidas.mjs';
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

test('lo que el profesional cargó en BE y acá no tiene lugar se nota: kilos, aproximaciones, series distintas, reglas propias', () => {
  const cambios = {
    kilos: (g) => (g.structure.blocks[0].sessions[0].prescriptions[0].suggestedLoad = { value: 60, unit: 'kg' }),
    'kilos en una serie': (g) => (g.structure.blocks[0].sessions[0].prescriptions[0].sets[1].suggestedLoad = { value: 60, unit: 'kg' }),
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
  b.structure.blocks[0].sessions[0].prescriptions[0].suggestedLoad = { value: 20, unit: 'kg' };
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
