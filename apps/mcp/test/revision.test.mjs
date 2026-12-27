import assert from 'node:assert/strict';
import test from 'node:test';
import { datosDeEntrenamiento, datosDeMedidas, datosDeNutricion, numerosDe, revisarHallazgos } from '../src/revision.mjs';
import { conConector } from './con-conector.mjs';

const HOY = '2026-12-26';
const uuid = (n) => `0000000${n}-0000-4000-8000-000000000000`;
const punto = (date, value, quality = 'COMPLETE') => ({ date, value, quality });
const serieDe = (...points) => ({ recorded: { points } });
const NUTRI = {
  dias_con_algun_registro: 20,
  dias_del_periodo: 42,
  comidas: { Almuerzo: { con_una_opcion_del_plan: 12, con_otra_cosa: 3 } },
  otras_comidas_fuera_del_plan: 1,
  cantidades_distintas_a_las_indicadas: [{ alimento: 'Arroz blanco, cocido', de_mas: 1, de_menos: 4 }],
  objetivo_por_dia: { kcal: 2300, proteinas: 120, carbohidratos: null, grasas: 70 },
};
const DIAS = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-12-20', '2026-12-21', '2026-12-22'];
const KCAL = serieDe(...DIAS.map((d, n) => punto(d, n < 3 ? 2000 : 2200, n === 0 ? 'PARTIAL' : 'COMPLETE')), punto(HOY, 300), punto('2026-12-01', null));
const nutricion = () => datosDeNutricion(NUTRI, { kcal: KCAL, proteinas: serieDe(...DIAS.map((d) => punto(d, 112))), carbohidratos: null, grasas: serieDe(punto(DIAS[0], 60)) }, '2026-11-15', HOY);
const ENTRENO = {
  sesiones_hechas_por_semana: [2, 2, 1, 0, 2, 3],
  ejercicios: [
    { id: uuid(3), nombre: 'Sentadilla con barra', veces: 4, ultimas_series: [[1, 0, 8, 1.5], [3, 0, 8, null], [5, 0, 9, 2], [6, 12.5, 8, 1]].map(([semana, carga, repeticiones, rir]) => ({ semana, carga, repeticiones, segundos: null, rir })), indicado: { repeticiones: { min: 8, max: 10 }, rir: 2 } },
    { id: uuid(4), nombre: 'Plancha', veces: 2, series_la_ultima_vez: 3 },
  ],
};
const prevista = (date, sessionCondition) => ({ date, resolvedBy: sessionCondition && { sessionCondition } });
const entrenamiento = () => datosDeEntrenamiento(ENTRENO, { plannedDates: [prevista('2026-12-01', 'COMPLETED'), prevista('2026-12-03', 'NOT_COMPLETED'), prevista('2026-12-05', null), prevista(HOY, null)] }, HOY);

test('los datos dicen lo que hay, con las calorías junto a sus macros, y lo que falta como faltante', () => {
  const n = nutricion().map((d) => d.texto);
  assert.match(n[1], /^Promedio de los 6 días con cantidades: 2\.100 kcal, proteínas 110 g, carbohidratos sin dato, grasas sin dato\. En 1 de esos días/, 'sin el día de hoy ni el que no tiene valor');
  assert.match(n[2], /Semanas 1 a 3: 2\.000 kcal.*Semanas 4 a 6: 2\.200 kcal/);
  const [sesiones, agenda, sentadilla, ...resto] = entrenamiento();
  assert.match(sesiones.texto, /2, 2, 1, 0, 2, 3\. En total, 10\./);
  assert.match(agenda.texto, /preveía 3 sesiones hasta ayer: 1 con la sesión hecha, 1 que avisó que no hacía y 1 sin registro/, 'la de hoy todavía no cuenta');
  assert.match(sentadilla.texto, /última serie de cada una de las 4 veces, de la semana 1 a la 6\. Carga frente a la primera vez: igual 3 veces, después 12,5 % más 1 vez\. Repeticiones: 8, 8, 9, 8\. RIR: 1,5, sin dato, 2, 1\. El plan pedía 8 a 10 repeticiones y RIR 2 la última vez\./);
  assert.equal(resto.length, 0, 'dos veces no alcanzan para decir nada');
  assert.match(datosDeEntrenamiento(ENTRENO, { plannedDates: [] }, HOY)[1].texto, /no tiene días fijados/);
  assert.equal(datosDeEntrenamiento(ENTRENO, null, HOY).length, 2, 'si no se pudo leer la agenda, no se dice nada de ella');
  assert.match(datosDeMedidas({ peso: { cambio_en_porcentaje: 0.2, en_semanas: 5 } })[0].texto, /casi no cambió \(subió 0,2 %\)/);
  assert.deepEqual(datosDeMedidas({ peso: { cambio_en_porcentaje: -2.1, en_semanas: 8 } }).map((d) => `${d.codigo} ${d.texto}`), ['M1 Peso: bajó 2,1 % en 8 semanas.']);
});

test('los números se leen como se escriben acá', () => {
  assert.deepEqual(numerosDe('De 2.050 a 2.100,5 kcal, 12,5 %, 1.5 y tres veces').map((x) => x.v), [2050, 2100.5, 12.5, 1.5, 3]);
});

const h = (explicacion, datos, titulo = 'La sentadilla viene subiendo') => ({ titulo, explicacion, datos });
const revisar = (...l) => revisarHallazgos(l, [...entrenamiento(), ...datosDeMedidas({ peso: { cambio_en_porcentaje: -2.1, en_semanas: 8 } })], HOY);
test('un número que no está en los datos que cita no pasa, aunque esté en otro dato', () => {
  assert.deepEqual(revisar(h('Subiste 12,5 % la carga, con RIR 1,5.', ['E3'])).problemas, []);
  assert.match(revisar(h('Subiste 15 % la carga.', ['E3'])).problemas[0], /Hallazgo 1: dice «15 %»/);
  assert.match(revisar(h('Hiciste once sesiones.', ['E3'])).problemas[0], /«once»/);
  assert.deepEqual(revisar(h('Hiciste diez sesiones.', ['E1', 'E3'])).problemas, []);
  assert.match(revisar(h('Hiciste diez sesiones.', ['E1'])).problemas[0], /no tiene ningún gráfico/);
  assert.match(revisar(h('Fue 7 veces.', ['E3'])).problemas[0], /«7 veces»/);
  assert.match(revisar(h('Fue 2 veces.', ['E1', 'M1'])).problemas[0], /«2 veces»/, 'el 2 está, pero son sesiones');
  assert.match(revisar(h('Subió 6 %.', ['E3'])).problemas[0], /«6 %»/);
  assert.deepEqual(revisar(h('En los dos se ve algo parejo.', ['E1', 'E3'])).problemas, []);
  assert.match(revisar(h('Bien.', ['E9'])).problemas[0], /cita E9/);
});
test('tampoco una causa, un diagnóstico ni una cuenta propia', () => {
  for (const t of ['Subiste gracias a que dormís más.', 'Eso causó la baja.', 'Es la mitad de lo previsto.', 'Tu adherencia mejoró.', 'Es un diagnóstico claro.']) assert.equal(revisar(h(t, ['E3'])).problemas.length, 1, t);
  assert.deepEqual(revisar(h('Es un caso para mirar juntos: anotá el RIR porque así vemos cuánto te queda.', ['E3'])).problemas, []);
});
test('los gráficos salen de los datos citados, con el período más largo', () => {
  const { findings } = revisar(h('La carga subió.', ['E3', 'M1', 'E3']));
  assert.deepEqual(findings[0].evidence.charts.map((g) => g.chartId ?? g.title), ['entrenamiento.carga-repeticiones-y-rir', 'Peso']);
  assert.deepEqual(findings[0].evidence.period, { start: '2026-09-28', end: HOY });
});

const quien = { identityId: uuid(1), displayName: 'Zulema Quiroga' };
/** Una API de mentira con el borrador adentro. */
const atender = (estado, falla) => ({ ruta, method, cuerpo }) => {
  const json = (data, page) => new Response(JSON.stringify({ data, ...(page ? { page } : {}) }), { status: 200 });
  if (ruta === '/health') return json({ ambiente: 'test' });
  if (ruta === '/me/follow-ups') return json({ today: HOY, items: ['training', 'nutrition'].map((domain) => ({ advisee: quien, domain })) }, { hasMore: false, nextCursor: null });
  if (ruta === '/review-reports/availability') return json({ enabled: estado.prendido ?? true });
  if (ruta.endsWith('/review-context')) return json({ objective: null, period: { start: '2026-11-15', end: HOY }, registeredExecutions: [], descriptiveContrast: { days: [{ dataState: 'HAS_DATA', meals: [] }] } });
  if (ruta.includes('/projections/')) return json({ result: null });
  if (ruta.includes('/review-report-drafts/')) {
    if (method === 'GET') return json(estado.version ? { version: estado.version, report: { findings: [{ title: 'Lo escribió Zulema Quiroga' }] } } : null);
    if (falla) return new Response(JSON.stringify({ error: { code: falla } }), { status: 409 });
    estado.guardado = cuerpo;
    estado.version = estado.guardado.expectedVersion + 1;
    return json({ version: estado.version });
  }
  return null;
};
const PROPUESTA = { area: 'nutricion', hallazgos: [{ titulo: 'Los días que anotaste', explicacion: 'Anotaste algo en 1 día.', datos: ['N1'] }] };
const abrir = async (usar) => (await usar('elegir_caso')).texto.match(/caso (\w{4})/)[1];
test('de punta a punta: se confirma con el nombre a la vista del profesional, queda en borrador y sin decisión', async () => {
  const estado = {};
  await conConector({ guardar: true, casos: true, responder: atender(estado) }, async ({ usar, preguntas, contestar }) => {
    const caso = await abrir(usar);
    assert.match((await usar('dejar_revision_en_borrador', { caso, ...PROPUESTA })).texto, /Primero pedí los datos/);
    assert.match((await usar('preparar_revision', { caso, area: 'nutricion' })).texto, /N1 · Registró algo en 1 de los 1 días/);
    contestar(() => ({ action: 'decline' }));
    assert.match((await usar('dejar_revision_en_borrador', { caso, ...PROPUESTA })).texto, /no quiso/);
    contestar(() => ({ action: 'accept', content: { dejar: false } }));
    assert.match((await usar('dejar_revision_en_borrador', { caso, ...PROPUESTA })).texto, /no quiso/);
    assert.equal(estado.guardado, undefined);
    contestar(() => ({ action: 'accept', content: { dejar: true } }));
    const dejado = await usar('dejar_revision_en_borrador', { caso, ...PROPUESTA });
    assert.equal(dejado.mal, false, dejado.texto);
    assert.match(preguntas.at(-1).message, /Zulema Quiroga.*\n1\. Los días que anotaste/);
    assert.doesNotMatch(dejado.texto, /zulema|quiroga|2026/i);
    assert.equal(estado.guardado.decision, null);
    assert.equal(estado.guardado.expectedVersion, 0);
    assert.equal(estado.guardado.report.findings[0].evidence.kind, 'CHARTS');
    // El suyo lo puede corregir; si el profesional lo tocó, ya no.
    assert.equal((await usar('dejar_revision_en_borrador', { caso, ...PROPUESTA })).mal, false);
    assert.equal(estado.guardado.expectedVersion, 1);
    estado.version = 7;
    const ajeno = await usar('dejar_revision_en_borrador', { caso, ...PROPUESTA });
    assert.match(ajeno.texto, /ya hay un borrador/);
    assert.doesNotMatch(ajeno.texto, /zulema/i);
    assert.equal(estado.version, 7);
  });
});
test('no pisa el borrador del profesional, ni si aparece mientras confirma; apagado, se dice', async () => {
  for (const [estado, falla, dice] of [[{ version: 3 }, null, /ya hay un borrador/], [{}, 'VERSION_CONFLICT', /ya hay un borrador/], [{ prendido: false }, null, /no tiene prendida/]]) {
    await conConector({ guardar: true, casos: true, responder: atender(estado, falla) }, async ({ usar, contestar }) => {
      contestar((p) => ({ action: 'accept', content: p.requestedSchema.properties.persona ? { persona: p.requestedSchema.properties.persona.enum[0] } : { dejar: true } }));
      const caso = await abrir(usar);
      await usar('preparar_revision', { caso, area: 'nutricion' });
      const r = await usar('dejar_revision_en_borrador', { caso, ...PROPUESTA });
      assert.equal(r.mal, true);
      assert.match(r.texto, dice);
      assert.equal(estado.guardado, undefined);
    });
  }
});
test('sin permiso para guardar, las herramientas de la revisión no aparecen', async () => {
  await conConector({ casos: true, responder: atender({}) }, async ({ cliente }) => {
    const { tools } = await cliente.listTools();
    assert.ok(!tools.some((t) => /revision$|revision_en/.test(t.name)));
  });
});
