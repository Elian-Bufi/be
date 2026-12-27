/**
 * La línea de tiempo entera y un día entero, en la ficha nueva (`app/nuevo/personas/ficha/general/linea.ts` y `dia.ts`): qué se pide según
 * lo que se eligió, cómo se recorre para atrás, a dónde lleva cada hecho y qué se lee de un día.
 */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const DOMINIO = pathToFileURL(resolve(aqui, '../../../packages/domain/dist/index.js')).href;
register(
  'data:text/javascript,' +
    encodeURIComponent(`
      const DOMINIO = ${JSON.stringify(DOMINIO)};
      export async function resolve(s, c, n) {
        if (s === '@be/domain') return { url: DOMINIO, shortCircuit: true };
        try {
          return await n(s, c);
        } catch (e) {
          if (s.startsWith('.') && !s.endsWith('.ts')) return n(s + '.ts', c);
          throw e;
        }
      }`),
);
const G = '../src/app/nuevo/personas/ficha/general';
const l = await import(`${G}/linea.ts`);
const d = await import(`${G}/dia.ts`);
const { BusquedaEnLineaDeTiempoRequestSchema, TIPOS_DE_EVENTO, TIPOS_DE_HITO, diasEntreFechas } = await import(DOMINIO);

const HOY = '2026-12-26';
const ID = '11111111-1111-4111-8111-111111111111';
const CORTES = { nutricion: '2026-12-01T15:00:00.000Z', entrenamiento: '2026-12-05T15:00:00.000Z' };
const hecho = (mas = {}) => ({
  timelineEntryId: 'e1',
  domain: 'NUTRITION',
  eventType: 'MEAL_RECORDED',
  source: { type: 'INTAKE', id: 's1' },
  occurredAt: '2026-12-09T15:00:00.000Z',
  occurredDate: '2026-12-09',
  recordedAt: '2026-12-09T15:05:00.000Z',
  recordedLate: false,
  timeZone: 'America/Argentina/Buenos_Aires',
  author: null,
  title: 'Comida registrada · Almuerzo',
  details: [],
  state: 'EFFECTIVE',
  quality: [],
  planVersionId: null,
  exerciseKeys: [],
  relations: [],
  ...mas,
});

describe('La línea de tiempo: qué se pide', () => {
  it('sin elegir nada, todo: sin un solo filtro', () => assert.deepEqual(l.loQueSePide(l.TODO, CORTES), {}));
  it('una vista con nombre pide lo que su nombre dice', () => {
    assert.deepEqual(l.loQueSePide(l.conVista(l.TODO, 'hitos', CORTES), CORTES).type.split(',').sort(), [...TIPOS_DE_HITO].sort());
    assert.deepEqual(l.loQueSePide(l.conVista(l.TODO, 'distinto', CORTES), CORTES).quality.split(',').sort(), ['QUANTITIES_DIFFER_FROM_PLAN', 'SESSION_WITH_DEVIATION']);
    assert.equal(l.loQueSePide(l.conVista(l.TODO, 'sin-confirmar', CORTES), CORTES).quality, 'QUANTITIES_UNCONFIRMED');
  });
  it('lo nuevo es desde la última revisión de un área, y solo de esa área', () => {
    const f = l.conVista({ ...l.TODO, areas: ['antropometria'] }, 'nuevo', CORTES);
    assert.deepEqual(l.loQueSePide(f, CORTES), { domain: 'NUTRITION', since: CORTES.nutricion });
    assert.deepEqual(l.loQueSePide({ ...f, nuevoDe: 'entrenamiento' }, CORTES), { domain: 'TRAINING', since: CORTES.entrenamiento });
  });
  it('elegir una vista limpia lo elegido a mano y deja las áreas', () => {
    const f = l.conVista({ ...l.TODO, areas: ['nutricion'], estados: ['ANNULLED'], otroDia: true }, 'hitos', CORTES);
    assert.deepEqual([f.areas, f.estados, f.otroDia, f.vista], [['nutricion'], [], false, 'hitos']);
  });
  it('elegir a mano un tipo suelta la vista que ya decía otro, y sacarlo vuelve a todo', () => {
    const f = l.conFiltro(l.conVista(l.TODO, 'hitos', CORTES), { tipo: 'MEAL_RECORDED' });
    assert.equal(f.vista, null);
    assert.equal(l.loQueSePide(f, CORTES).type, 'MEAL_RECORDED');
    assert.equal(l.conFiltro(f, { tipo: null }).vista, 'todo');
    assert.equal(l.conFiltro(l.conVista(l.TODO, 'hitos', CORTES), { otroDia: true }).vista, 'hitos');
  });
  it('lo que se pide con un texto es lo que acepta la búsqueda de la API', () => {
    const f = { ...l.TODO, areas: ['nutricion', 'entrenamiento'], estados: ['RECTIFIED'], calidades: ['DIFFERENT_MEAL'], otroDia: true, ejercicio: `e:${ID}`, version: { id: ID, nombre: 'x' } };
    const cuerpo = { ...l.loQueSePide(f, CORTES), q: 'arroz', periodStart: '2026-01-01', periodEnd: HOY, limit: 50 };
    assert.deepEqual(BusquedaEnLineaDeTiempoRequestSchema.parse(cuerpo), cuerpo);
    assert.equal(cuerpo.domain, 'NUTRITION,TRAINING');
  });
  it('las comidas del día van juntas solo si se pidieron todas; los huecos se dicen solo mirando todo', () => {
    assert.equal(l.vanJuntas({}, ''), true);
    assert.equal(l.vanJuntas({ domain: 'NUTRITION' }, ''), true);
    assert.equal(l.vanJuntas({ quality: 'DIFFERENT_MEAL' }, ''), false);
    assert.equal(l.vanJuntas({}, 'arroz'), false);
    assert.equal(l.conHuecos({}, ''), true);
    assert.equal(l.conHuecos({ domain: 'NUTRITION' }, ''), false);
  });
  it('lo elegido se quita de a uno', () => {
    const f = { ...l.TODO, tipo: 'MEAL_RECORDED', vista: null, estados: ['ANNULLED'], ejercicio: `e:${ID}` };
    const suyas = l.lasElegidas(f, () => 'Sentadilla');
    assert.deepEqual(suyas.map((x) => x.texto), ['Registro de comida', 'Anulado', 'Sentadilla']);
    assert.deepEqual(suyas[1].sin.estados, []);
    assert.equal(l.cuantosAMano(f), 3);
    assert.equal(l.cuantosAMano(l.sinLosDeMano(f)), 0);
  });
});

describe('La línea de tiempo: para atrás', () => {
  it('va de a un año, sin pisarse, sin saltear un día y sin pasarse de lo que da la API', () => {
    const anios = l.aniosDe(HOY);
    assert.equal(anios.length, 5);
    assert.equal(anios[0].hasta, HOY);
    for (const [i, a] of anios.entries()) {
      assert.ok(diasEntreFechas(a.desde, a.hasta) + 1 <= 366);
      if (i > 0) assert.equal(diasEntreFechas(a.hasta, anios[i - 1].desde), 1);
    }
  });
  it('lo que llega dos veces está una', () => assert.deepEqual(l.sumarEntradas([hecho()], [hecho(), hecho({ timelineEntryId: 'e2' })]).map((e) => e.timelineEntryId), ['e1', 'e2']));
  it('dice cuántos se ven y de cuánto tiempo', () => {
    assert.equal(l.cuantosSeVen(50, 312, 1), 'Se ven 50 de 312 hechos del último año.');
    assert.equal(l.cuantosSeVen(1, 1, 1), 'Un hecho del último año.');
    assert.equal(l.cuantosSeVen(20, 20, 3), '20 hechos de los últimos 3 años.');
  });
  it('por mes, con el año solo si no es este', () => {
    const dia = (fecha) => ({ fecha, hechos: [], grupo: null, conNovedades: false, incompleto: false });
    assert.deepEqual(l.porMes([dia('2026-12-09'), dia('2026-12-01'), dia('2025-11-30')], HOY).map((m) => [m.nombre, m.dias.length]), [['Diciembre', 2], ['Noviembre de 2025', 1]]);
  });
  it('sin nada, nunca dice que no comió ni que no entrenó', () => {
    const [TODAS, UNA] = [['nutricion', 'entrenamiento', 'antropometria'], ['antropometria']];
    assert.match(l.porQueNoHay({}, '', 'todo', TODAS), /no haya comido o entrenado: no lo anotó/);
    assert.match(l.porQueNoHay({ quality: 'x' }, '', null, TODAS), /con lo que elegiste/);
    assert.match(l.porQueNoHay({}, 'arroz', 'todo', TODAS), /«arroz»/);
    // De lo que no comparte no se habla.
    assert.equal(l.porQueNoHay({}, '', 'todo', UNA), 'Todavía no hay nada registrado.');
    assert.equal(d.noQuiereDecir(['entrenamiento']), ' No quiere decir que no haya entrenado: no lo anotó.');
    assert.doesNotMatch(l.porQueNoHay({}, '', 'hitos', ['nutricion']), /tomas/);
  });
});

describe('La línea de tiempo: cada hecho', () => {
  it('cada clase se puede elegir una sola vez, y las de un área que no se ve no están', () => {
    const todas = l.tiposQueSeEligen(['nutricion', 'entrenamiento', 'antropometria']).map((t) => t.valor);
    assert.deepEqual([...todas].sort(), [...TIPOS_DE_EVENTO].sort());
    assert.ok(!l.tiposQueSeEligen(['nutricion']).some((t) => t.valor === 'TRAINING_SESSION_RECORDED'));
  });
  it('lleva a su página o a la parte del contexto donde está', () => {
    assert.match(l.destinoDe(ID, hecho()).href, /nutricion\?.*dia=2026-12-09/);
    assert.match(l.destinoDe(ID, hecho({ domain: 'TRAINING', eventType: 'TRAINING_REVIEW_RECORDED' })).href, /revisiones\?.*revision=s1/);
    assert.equal(l.destinoDe(ID, hecho({ eventType: 'COORDINATION_NOTE_RECORDED' })).abre, 'equipo');
    assert.equal(l.destinoDe(ID, hecho({ eventType: 'FORM_REQUESTED' })).abre, 'pedidos');
    assert.equal(l.destinoDe(ID, hecho({ eventType: 'NUTRITION_OBJECTIVE_SET' })), null);
  });
  it('de un plan que empezó se puede ver solo lo registrado con él', () => {
    const plan = hecho({ domain: 'TRAINING', eventType: 'TRAINING_PLAN_ACTIVATED', planVersionId: ID, details: [{ label: 'Versión', value: '3' }] });
    assert.deepEqual(l.versionDe(plan), { id: ID, nombre: 'Plan de Entrenamiento, versión 3' });
    assert.equal(l.versionDe(hecho({ planVersionId: ID })), null);
  });
});

describe('Un día entero', () => {
  it('se llama como se lo nombra; el año, si no es este', () => {
    assert.equal(d.tituloDelDia('2026-12-09', HOY), 'Miércoles 9 de diciembre');
    assert.equal(d.tituloDelDia('2025-12-09', HOY), 'Martes 9 de diciembre de 2025');
  });
  it('las comidas van por hora, con lo que dice la API de cada una; la que no tiene hora, al final', () => {
    const cena = hecho({ timelineEntryId: 'c', title: 'Comida registrada · Cena', occurredAt: '2026-12-09T23:00:00.000Z', details: [{ label: 'Calorías registradas', value: '1512 kcal' }] });
    const suelta = hecho({ timelineEntryId: 'z', title: 'Comida registrada · Colación', occurredAt: null });
    const lo = d.comidasDelDia([suelta, cena, hecho()]);
    assert.deepEqual(lo.map((c) => [c.nombre, c.kcal]), [['Almuerzo', null], ['Cena', '1.512 kcal'], ['Colación', null]]);
  });
  it('lo demás no repite comidas ni sesiones, y una sesión sin series no se pierde', () => {
    const sesion = hecho({ timelineEntryId: 's', domain: 'TRAINING', eventType: 'TRAINING_SESSION_RECORDED', source: { type: 'X', id: 'x9' }, details: [{ label: 'Motivo', value: 'Me dolía' }] });
    const toma = hecho({ timelineEntryId: 't', domain: 'ANTHROPOMETRY', eventType: 'ANTHROPOMETRIC_EVALUATION_RECORDED' });
    const dia = [hecho(), sesion, toma];
    assert.deepEqual(d.loDemasDelDia(dia).map((e) => e.timelineEntryId), ['t']);
    assert.deepEqual(d.sesionesSueltas(dia, []).map((e) => e.timelineEntryId), ['s']);
    assert.deepEqual(d.sesionesSueltas(dia, ['x9']), []);
    assert.equal(d.motivoDe(dia, 'x9'), 'Me dolía');
  });
  it('los de al lado son los más cercanos con algo anotado', () => {
    assert.deepEqual(d.vecinosDe(['2026-12-01', '2026-12-07', '2026-12-09', '2026-12-20', '2026-12-12'], '2026-12-09'), { antes: '2026-12-07', despues: '2026-12-12' });
    assert.deepEqual(d.vecinosDe([], '2026-12-09'), { antes: null, despues: null });
  });
  it('una serie se lee con lo que tiene, y lo indicado va al lado', () => {
    const s = (carga, reps, unidad = 'kg', segundos = null) => d.laSerie({ carga, reps, unidad, segundos }).replaceAll('\u00a0', ' ');
    assert.deepEqual([s(null, null, 'kg', 35), s(10, null, 'kg', 35)].map((x) => /35/.test(x)), [true, true], 'una serie por tiempo dice cuánto duró');
    assert.deepEqual([s(67.5, 8), s(20, null), s(null, 1), s(null, 12), s(null, null)], ['67,5 kg × 8', '20 kg', '1 repetición', '12 repeticiones', 'Sin datos']);
    const franja = { min: 8, max: 10 };
    const indicado = (mas) => d.loIndicado({ series: 0, reps: null, segundos: null, rir: null, parametros: [], esCardio: false, ...mas });
    assert.equal(indicado({ series: 4, reps: franja, rir: 2 }), 'Indicado: 4 series de 8 a 10, RIR 2.');
    assert.equal(indicado({ series: 3 }), 'Indicado: 3 series.');
    assert.equal(indicado({ series: 3, segundos: 40 }), 'Indicado: 3 series de 40 s.');
    assert.equal(s(null, null, null, 90), '1:30 min');
    assert.equal(s(10, null, 'kg', 40), '10 kg, 40 s');
    assert.equal(indicado({ series: 1, parametros: ['Duración: 15 min'], esCardio: true }), 'Indicado: duración 15 min.', 'del cardio no se dicen series');
    assert.equal(indicado({}), null);
  });
  it('un día solo se dice una vez, y las calorías llevan el punto de los miles', () => {
    assert.doesNotMatch(d.lasFechas({ desde: HOY, hasta: HOY }), /–|al /);
    assert.match(d.lasFechas({ desde: '2026-12-09', hasta: '2026-12-14' }), /9.*14/);
    assert.deepEqual(['1018 kcal', '512 kcal', '1018 g'].map(d.conMiles), ['1.018 kcal', '512 kcal', '1018 g']);
  });
});
