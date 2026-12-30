import assert from 'node:assert/strict';
import test from 'node:test';
import { crearBe, LECTURAS_DE_CASOS } from '../src/be.mjs';
import { crearCasos } from '../src/casos.mjs';
import { entrenamientoDe, loQueNoDebeSalir, medidasDe, nutricionDe, planDeComidas, planDeEntrenamiento, rotulo } from '../src/filtro.mjs';
import { beDeMentira, CLAVE } from './be-de-mentira.mjs';
import { conConector } from './con-conector.mjs';

/** Una persona inventada con su identidad metida en todos los rincones donde BE la puede traer. */
const uuid = (n) => `0000000${n}-0000-4000-8000-000000000000`;
const quien = { identityId: uuid(1), displayName: 'Zulema Quiroga' };
const profesional = { identityId: uuid(2), displayName: 'Lic. Ofelia Prado' };
const [SENTADILLA, PROPIO, ARROZ, GUISO] = [uuid(3), uuid(4), uuid(5), uuid(6)];
const ejercicios = new Map([
  [SENTADILLA, { id: SENTADILLA, versionId: 'v-s', nombre: 'Sentadilla con barra', propio: false, zonas: [] }],
  [PROPIO, { id: PROPIO, versionId: 'v-p', nombre: 'Estiramiento de Zulema', propio: true, zonas: [] }],
]);
const alimentos = new Map([
  [ARROZ, { id: ARROZ, nombre: 'Arroz blanco, cocido', nivel: 'VERIFIED', unidad: 'g' }],
  [GUISO, { id: GUISO, nombre: 'Guiso de la tía de Zulema', nivel: 'YOURS', unidad: 'g' }],
]);
const serie = (kg, reps, rir, mas = {}) => ({ load: { value: kg, unit: 'kg' }, completedRepetitions: reps, rir, ...mas });
const sesion = (date, sets, mas = {}) => ({
  executionId: uuid(7),
  adviseeId: quien.identityId,
  date,
  plannedSession: { label: 'La de Zulema', prescriptions: [{ exerciseId: SENTADILLA, exerciseVersionId: 'v-s-vieja' }] },
  original: { sessionCondition: 'COMPLETED', reason: 'Me dolía la rodilla', exercises: [{ prescribedExerciseVersionId: 'v-s-vieja', performedExerciseVersionId: 'v-s-vieja', substituted: false, sets }], ...mas },
  corrections: [],
  effectiveView: { kind: 'ORIGINAL' },
});
const CONTEXTO = {
  period: { start: '2026-11-15', end: '2026-12-26' },
  activePlanVersions: [{ professional: profesional }],
  registeredExecutions: [
    sesion('2026-11-16', [serie(20, 5, null, { setKind: 'WARM_UP' }), serie(50, 8, 2), serie(48, 8, 2)]),
    sesion('2026-12-22', [serie(55, 6, 1), serie(52, 8, 2)]),
    { ...sesion('2026-12-23', []), original: { sessionCondition: 'NOT_COMPLETED', reason: 'Viajé a Mar del Plata' } },
  ],
};
const cantidad = (prescribed, difference, name = 'Arroz blanco, cocido') => ({ name, prescribed: { value: prescribed, unit: 'g' }, difference });
const comida = (label, quantityDifferences, differentMealExecutionIds = []) => ({ label, state: 'REGISTERED', quantityDifferences, differentMealExecutionIds });
const COMIDAS = {
  objective: { estimatedEnergyRequirement: { unit: 'kcal/day', value: 2313 }, macronutrientDistribution: { protein: { unit: 'g/day', value: 121 }, fat: { unit: 'g/day', value: 68 } }, rationale: 'Zulema es celíaca' },
  descriptiveContrast: {
    days: [1, 2, 3].map((n) => ({
      date: `2026-12-0${n}`,
      dataState: 'HAS_DATA',
      meals: [comida('Almuerzo', [cantidad(100, -40), cantidad(100, 4), cantidad(100, 50, 'Guiso de la tía de Zulema')]), comida('Cena con Zulema', [], n === 1 ? ['x'] : [])],
      outsidePrescription: n === 1 ? [{ executionId: 'x', description: 'Asado en lo de Zulema' }, { executionId: 'y', description: 'Torta de cumpleaños' }] : [],
    })),
  },
};
const PLAN = {
  professional: profesional,
  blocks: [
    {
      blockId: 'b',
      label: 'Fase de Zulema',
      purpose: 'Por la rodilla',
      sessions: [
        { sessionId: 's', label: 'Superior A', instructions: 'Zulema: cuidá la rodilla', prescriptions: [{ prescriptionId: 'p', exerciseId: PROPIO, exerciseVersionId: 'v-p', sets: [{ repetitions: { value: 8 } }], intensity: null, suggestedLoad: { value: 60, unit: 'kg' }, note: 'Como la hacías en 2019', professionalParameters: [] }] },
      ],
    },
  ],
};
const PLAN_DE_COMIDAS = { dayTypes: [{ label: 'Día de entrenamiento', meals: [{ label: 'Almuerzo', options: [{ label: 'El arroz de Zulema', items: [{ catalogItemId: GUISO, quantity: { value: 200, unit: 'g' }, preparationState: 'COOKED', note: 'Sin sal, por la presión' }] }] }] }] };
const toma = (codigo, v, group = 'g1') => ({ metricCode: codigo, series: v.map(([occurredAt, value]) => ({ occurredAt, value, unit: 'kg', comparabilityGroup: group, correctionState: 'EFFECTIVE' })) });

const TODO = [entrenamientoDe(CONTEXTO, ejercicios), nutricionDe(COMIDAS, alimentos), planDeEntrenamiento(PLAN, ejercicios), planDeComidas(PLAN_DE_COMIDAS, alimentos, new Map())];
const catalogo = new Set([...ejercicios.keys(), ...alimentos.keys()]);

test('nada de lo que identifica a la persona llega al otro lado, esté donde esté', () => {
  const texto = JSON.stringify(TODO);
  assert.doesNotMatch(texto, /zulema|quiroga|ofelia|prado|rodilla|celíaca|presión|asado|torta|mar del plata|2019|2026|kg|60/i);
  assert.ok(!texto.includes(quien.identityId) && !texto.includes(uuid(7)));
  assert.deepEqual(loQueNoDebeSalir(texto, [quien.displayName, profesional.displayName], catalogo), []);
});

test('los kilos del plan de una persona no salen, aunque el conector ya sepa leerlos (DL-271)', () => {
  const plan = structuredClone(PLAN);
  const todas = plan.blocks.flatMap((b) => [...(b.microcycles ?? []).flatMap((m) => m.sessions), ...(b.sessions ?? [])]).flatMap((s) => s.prescriptions);
  for (const p of todas) Object.assign(p, { suggestedLoad: { value: 77.5, unit: 'kg' }, loadBasis: 'TOTAL_EXTERNAL' });
  assert.doesNotMatch(JSON.stringify(planDeEntrenamiento(plan, ejercicios)), /77[.,]5|kilos/);
});

test('lo que sí llega está bien contado', () => {
  const [entreno, nutri, rutina, comidas] = TODO;
  assert.deepEqual(entreno.sesiones_hechas_por_semana, [1, 0, 0, 0, 0, 1]);
  assert.equal(entreno.sesiones_registradas_como_no_realizadas, 1);
  // De 50 a 55: la aproximación no cuenta, y la versión anterior del ejercicio se reconoce.
  assert.deepEqual(entreno.ejercicios, [{ id: SENTADILLA, nombre: 'Sentadilla con barra', veces: 2, cambio_de_carga_en_porcentaje: 10, entre_semanas: [1, 6], repeticiones: [8, 6], rir_de_las_ultimas_veces: 1.8, series_la_ultima_vez: 2 }]);
  assert.deepEqual(nutri.comidas, { Almuerzo: { con_una_opcion_del_plan: 3, con_otra_cosa: 0 }, 'Comida 2': { con_una_opcion_del_plan: 3, con_otra_cosa: 1 } });
  assert.equal(nutri.otras_comidas_fuera_del_plan, 1);
  assert.deepEqual(nutri.cantidades_distintas_a_las_indicadas, [{ alimento: 'Arroz blanco, cocido', de_mas: 0, de_menos: 3 }]);
  assert.deepEqual(nutri.objetivo_por_dia, { kcal: 2300, proteinas: 120, carbohidratos: null, grasas: 70 });
  assert.ok(!('objetivo_desde_la_semana' in nutri));
  const hasta = { ...COMIDAS, period: { start: '2026-11-16', end: '2026-12-27' } };
  const desde = (effectiveFrom) => nutricionDe({ ...hasta, objective: { ...COMIDAS.objective, effectiveFrom } }, alimentos).objetivo_desde_la_semana;
  assert.equal(desde('2026-12-21T13:00:00.000Z'), 6, 'la semana, no la fecha');
  assert.equal(desde('2026-08-20T13:00:00.000Z'), undefined);
  assert.equal(rutina.fases[0].nombre, 'Fase 1');
  assert.deepEqual(rutina.fases[0].sesiones[0], { nombre: 'Superior A', ejercicios: [{ id: PROPIO, nombre: 'Un ejercicio propio', series: 1, repeticiones: { desde: 8, hasta: 8 } }] });
  assert.equal(comidas.dias[0].comidas[0].opciones[0].alimentos[0].nombre, 'Un alimento propio');
  assert.deepEqual(medidasDe({ metrics: [toma('peso', [['2026-10-01T10:00:00Z', 80], ['2026-12-10T10:00:00Z', 78]]), toma('edad', [['2026-10-01T10:00:00Z', 40], ['2026-12-10T10:00:00Z', 41]])] }), { peso: { cambio_en_porcentaje: -2.5, en_semanas: 10 } });
});

test('un rótulo pasa solo si es de los de siempre', () => {
  assert.equal(rotulo('Superior A', '—'), 'Superior A');
  assert.equal(rotulo('Colación de media mañana', '—'), 'Colación de media mañana');
  for (const t of ['Superior de Ana', 'Posparto', 'Día 12345', '', null, 'Rehabilitación LCA']) assert.equal(rotulo(t, '—'), '—');
});

test('la red frena lo que el filtro no vio, y dice qué clase de dato es sin repetirlo', () => {
  const red = (t) => loQueNoDebeSalir(t, ['Zulema Quiroga'], catalogo);
  assert.deepEqual(red('todo bien con el caso K7QF, 2000 kcal, 1.5 y 12/15 repeticiones'), []);
  assert.deepEqual(red('hola ZULEMA'), ['un nombre']);
  assert.deepEqual(red('quiróga'), ['un nombre']);
  assert.deepEqual(red(`x ${uuid(9)}`), ['un identificador']);
  assert.deepEqual(red(`x ${SENTADILLA}`), []);
  assert.deepEqual(red('el 2026-12-01'), ['una fecha']);
  assert.deepEqual(red('el 1/12/26'), ['una fecha']);
  assert.deepEqual(red('a@b.invalid'), ['un correo']);
  assert.deepEqual(red('DNI 30123456'), ['un número largo']);
});

const con = (mas = {}, ambiente = 'test') => {
  const falsa = beDeMentira({ responder: ({ ruta }) => (ruta === '/health' ? new Response(JSON.stringify({ data: { ambiente } }), { status: 200 }) : null) });
  return { ...falsa, be: crearBe({ api: 'https://api.example.invalid/api/v1', correo: 'pro@example.invalid', clave: CLAVE, casos: true, pedir: falsa.pedir, ...mas }) };
};
test('el candado: hace falta abrir la puerta, un entorno de prueba y una cuenta que no puede ser de nadie', async () => {
  const cerrado = async ({ be, pedidos }) => {
    for (const nombre of Object.keys(LECTURAS_DE_CASOS)) await assert.rejects(be.leer(nombre, { id: uuid(1) }));
    assert.ok(!pedidos.some((p) => /advisees|follow-ups|\/plans\//.test(p.ruta)), 'no llegó a pedir nada de una persona');
  };
  await cerrado(con({ casos: false }));
  await cerrado(con({}, 'production'));
  await cerrado(con({}, undefined));
  for (const correo of ['alguien@example.com', 'pro@invalid.com', 'pro@example.invalid.com', undefined]) await cerrado(con({ correo }));
});

test('los códigos son al azar, no salen del nombre y no se escriben en ningún lado', () => {
  const uno = crearCasos(null, null).codigoPara({ id: 'a', nombre: 'Zulema', areas: [] }, '2026-12-26');
  assert.match(uno, /^[A-Z0-9]{4}$/);
  const varios = new Set(Array.from({ length: 30 }, () => crearCasos(null, null).codigoPara({ id: 'a', nombre: 'Zulema', areas: [] }, '2026-12-26')));
  assert.ok(varios.size > 25);
  const casos = crearCasos(null, null);
  const persona = { id: 'a', nombre: 'Zulema', areas: [] };
  assert.equal(casos.codigoPara(persona, 'x'), casos.codigoPara(persona, 'x'));
  assert.throws(() => casos.elCaso('ZZZZ'), /elegir_caso/);
});

const respuesta = (fieldCode, answer) => ({ fieldCode, label: '¿Zulema?', order: 1, dataType: 'TEXT', answer, text: 'Zulema' });
const FORMULARIO = (...answers) => ({ scopes: ['NUTRICION'], forms: [{ scope: 'NUTRICION', templateKey: 'x', answeredAt: '2026-12-01T12:00:00.000Z', sections: [{ answers }] }] });
const ALERGIA = FORMULARIO(
  respuesta('nut_alergias', { type: 'BOOLEAN', yes: true }),
  respuesta('nut_alergias_cuales', { type: 'TEXT', text: 'queso y pechuga, me lo dijo Zulema Quiroga el 2026-12-01' }),
  respuesta('nut_intolerancias', { type: 'MULTI_CHOICE', options: ['otra'], otherText: 'cosmonauta' }),
);
const atender = (rechazar = false, formularios = null) => ({ ruta }) => {
  const json = (data, page) => new Response(JSON.stringify({ data, ...(page ? { page } : {}) }), { status: 200 });
  if (ruta === '/health') return json({ ambiente: 'test' });
  if (ruta === '/me/follow-ups') return json({ today: '2026-12-26', items: ['training', 'nutrition'].map((domain) => ({ advisee: quien, domain })) }, { hasMore: false, nextCursor: null });
  if (ruta.endsWith('/training/review-context')) return rechazar ? new Response('{}', { status: 403 }) : json(CONTEXTO);
  if (ruta.endsWith('/nutrition/review-context')) return json(COMIDAS);
  if (ruta.endsWith('/person-context/answers')) return formularios ? json(formularios) : new Response('{}', { status: 500 });
  return null;
};
test('de punta a punta: el nombre lo ve el profesional en su ventana y el asistente recibe un código', async () => {
  await conConector({ guardar: true, casos: true, responder: atender() }, async ({ cliente, usar, preguntas }) => {
    assert.equal((await cliente.listTools()).tools.length, 16);
    const elegido = await usar('elegir_caso');
    assert.match(preguntas[0].message, /solo un código/);
    assert.deepEqual(preguntas[0].requestedSchema.properties.persona.enum, ['Zulema Quiroga · Entrenamiento, Nutrición']);
    const caso = elegido.texto.match(/caso (\w{4})/)[1];
    const visto = await usar('ver_caso', { caso });
    assert.equal(visto.mal, false, visto.texto);
    assert.match(visto.texto, /"sesiones_hechas_por_semana":\[1,0,0,0,0,1\]/);
    const recordado = await usar('recordar_quien_es', { caso });
    assert.match(preguntas.at(-1).message, /Zulema Quiroga/);
    for (const { texto } of [elegido, visto, recordado]) assert.doesNotMatch(texto, /zulema|quiroga|2026/i);
    assert.equal((await usar('ver_caso', { caso: 'ZZZZ' })).mal, true);
  });
});
const PROPUESTO = { nombre: 'De prueba', dias: [{ nombre: 'Todos los días', comidas: [{ nombre: 'Almuerzo', opciones: [{ nombre: 'Con queso', alimentos: [{ id: 'queso', cantidad: 50 }, { id: 'pollo', cantidad: 100 }] }, { nombre: 'Arroz', alimentos: [{ id: 'arroz', cantidad: 100 }] }] }] }] };
test('lo que tiene que evitar: sale el grupo, nunca lo que escribió, y el plan de comidas avisa', async () => {
  await conConector({ guardar: true, casos: true, responder: atender(false, ALERGIA) }, async ({ usar }) => {
    assert.doesNotMatch((await usar('revisar_plan_de_comidas', PROPUESTO)).texto, /evitar/, 'sin un caso abierto no se habla de casos');
    const caso = (await usar('elegir_caso')).texto.match(/caso (\w{4})/)[1];
    const { texto } = await usar('ver_caso', { caso });
    const { para_evitar } = JSON.parse(texto.split('\n').at(-1));
    assert.deepEqual(para_evitar.por_alergia, ['leche']);
    assert.match(para_evitar.atencion, /mire en BE/);
    assert.match((await usar('revisar_plan_de_comidas', PROPUESTO)).texto, /No se miró si alguien tiene que evitar/);
    const revisado = await usar('revisar_plan_de_comidas', { ...PROPUESTO, caso });
    assert.match(revisado.texto, /^Atención: este caso tiene que evitar algo de este plan/);
    assert.match(revisado.texto, /- Queso cremoso: tiene leche \(Almuerzo\)/);
    // «Pechuga» la escribió la persona: se avisa el alimento, sin decir que es por esa palabra.
    assert.match(revisado.texto, /- Pechuga de pollo, cruda: tiene algo que anotó la persona \(Almuerzo\)/);
    assert.doesNotMatch(revisado.texto, /- Arroz blanco, cocido: (tiene|puede)/);
    const guardado = await usar('guardar_plan_de_comidas', { ...PROPUESTO, caso });
    assert.match(guardado.texto, /Queso cremoso: tiene leche/);
    for (const t of [texto, revisado.texto, guardado.texto]) assert.doesNotMatch(t, /zulema|quiroga|2026|cosmonauta|me lo dijo/i);
    assert.equal((await usar('guardar_plan_de_comidas', { ...PROPUESTO, caso: 'ZZZZ' })).mal, true);
  });
});
test('si no respondió o no se pudo leer, se dice: nunca pasa por «no tiene alergias»', async () => {
  for (const [formularios, dice] of [[null, /No se pudo leer/], [{ scopes: [], forms: [] }, /Todavía no respondió/]]) {
    await conConector({ guardar: true, casos: true, responder: atender(false, formularios) }, async ({ usar }) => {
      const caso = (await usar('elegir_caso')).texto.match(/caso (\w{4})/)[1];
      assert.match((await usar('ver_caso', { caso })).texto, dice);
      assert.match((await usar('revisar_plan_de_comidas', { ...PROPUESTO, caso })).texto, dice);
    });
  }
});
test('si contestó una sola de las dos preguntas, se dice cuál falta; con las dos en «no», no hay nada que avisar', async () => {
  const sinAlergias = respuesta('nut_alergias', { type: 'BOOLEAN', yes: false });
  const conAlergia = [respuesta('nut_alergias', { type: 'BOOLEAN', yes: true }), respuesta('nut_alergias_cuales', { type: 'TEXT', text: 'queso' })];
  const sinCondicion = respuesta('nut_intolerancias', { type: 'MULTI_CHOICE', options: ['ninguna'], otherText: null });
  const FALTA = /Por intolerancias o condiciones todavía no respondió/;
  for (const [respuestas, falta] of [[[sinAlergias], FALTA], [conAlergia, FALTA], [[sinCondicion], /Por alergias todavía no respondió/], [[sinAlergias, sinCondicion], null]]) {
    await conConector({ guardar: true, casos: true, responder: atender(false, FORMULARIO(...respuestas)) }, async ({ usar }) => {
      const caso = (await usar('elegir_caso')).texto.match(/caso (\w{4})/)[1];
      const textos = [(await usar('ver_caso', { caso })).texto, (await usar('revisar_plan_de_comidas', { ...PROPUESTO, caso })).texto];
      for (const t of textos) falta ? assert.match(t, falta) : assert.doesNotMatch(t, /todavía no respondió/i);
    });
  }
});
test('si la persona dejó de compartir un área, esa parte no está y lo demás sí; si el profesional cancela, no hay caso', async () => {
  await conConector({ casos: true, responder: atender(true) }, async ({ usar, contestar }) => {
    const caso = (await usar('elegir_caso')).texto.match(/caso (\w{4})/)[1];
    const { texto } = await usar('ver_caso', { caso });
    const datos = JSON.parse(texto.split('\n').at(-1));
    assert.ok(!('entrenamiento' in datos) && 'nutricion' in datos);
    contestar(() => ({ action: 'decline' }));
    assert.match((await usar('elegir_caso')).texto, /no eligió/);
  });
});
test('para la revisión, la última serie de cada vez y lo que pedía el plan: la carga, solo como cambio', () => {
  const con = structuredClone(CONTEXTO);
  con.registeredExecutions[1].plannedSession.prescriptions[0].sets = [{ setKind: 'WARM_UP', target: { rir: 5 } }, { target: { repetitions: { min: 6, max: 8 }, rir: 2 } }];
  const [sentadilla] = entrenamientoDe(con, ejercicios, { vezPorVez: true }).ejercicios;
  assert.deepEqual(sentadilla.ultimas_series.map((s) => [s.semana, s.carga, s.repeticiones, s.rir]), [[1, 0, 8, 2], [6, 8.3, 8, 2]]);
  assert.deepEqual(sentadilla.indicado, { repeticiones: { min: 6, max: 8 }, rir: 2 });
  Object.assign(con.registeredExecutions[1].plannedSession.prescriptions[0], { sets: [{ repetitions: { value: 5 } }], intensity: { criterion: 'RIR', target: { value: 3, reference: null } } });
  assert.deepEqual(entrenamientoDe(con, ejercicios, { vezPorVez: true }).ejercicios[0].indicado, { repeticiones: { value: 5 }, rir: 3 }, 'como llega sin objetivos por serie');
  assert.ok(!('ultimas_series' in entrenamientoDe(con, ejercicios).ejercicios[0]));
});
