/**
 * El plan de entrenamiento en la ficha nueva (`app/nuevo/personas/ficha/entrenamiento/plan/`): en qué fase está, qué días va, qué sigue,
 * lo que se indicó aparte y lo que la pantalla no puede hacer.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { kg, OTRO_PLAN, PLAN, REMO, SENTADILLA, serie, sesion } from './nuevo-entrenamiento-muestra.mjs';

const D = await import('../../../packages/domain/dist/index.js');
const P = await import('../src/app/nuevo/personas/ficha/entrenamiento/plan/plan.ts');
const F = await import('../src/app/nuevo/personas/ficha/entrenamiento/evaluacion/frecuentes.ts');
const A = await import('../src/app/nuevo/personas/ficha/nutricion/evaluacion/anotar.ts');
const aqui = dirname(fileURLToPath(import.meta.url));
const leer = (r) => readFileSync(resolve(aqui, '../src/app/nuevo/personas/ficha', r), 'utf8').replace(/\r\n/g, '\n');
const limpio = (x) => JSON.parse(JSON.stringify(x).replaceAll('\u00a0', ' '));

const HOY = '2026-12-16'; // miércoles
const ejercicio = (prescriptionId, exerciseName, unit = 'kg') => ({ prescriptionId, exerciseName, sets: [{ target: { suggestedLoad: { value: 60, unit } } }] });
const ses = (sessionId, label, prescriptions = []) => ({ sessionId, label, prescriptions });
const fase = (blockId, label, sessions, microcycles = []) => ({ blockId, label, sessions, microcycles });
const SEMANA = [ses('da1', 'Día 1', [ejercicio('p1', 'Sentadilla')]), ses('da2', 'Día 2'), ses('da3', 'Día 3')];
const plan = (mas = {}) => ({ planId: PLAN, blocks: [fase('f1', 'Fase 1', SEMANA)], ...mas });
const dosFases = (planning = {}) =>
  plan({ blocks: [fase('f1', 'Base', SEMANA), fase('f2', 'Fuerza', [ses('x1', 'Torso', [ejercicio('p9', 'Press de banca', 'lb')]), ses('x2', 'Piernas')])], planning: D.PlanificacionDelPlanSchema.parse({ startDate: '2026-12-01', weeks: 10, phases: [{ blockId: 'f1', weeks: 4 }, { blockId: 'f2', weeks: 6 }], ...planning }) });
const hizo = (fecha, sessionId, mas = {}) => ({ fecha, sessionId, nombre: { da1: 'Día 1', da2: 'Día 2', da3: 'Día 3', x1: 'Torso', x2: 'Piernas' }[sessionId], planId: PLAN, hecha: true, ...mas });

describe('cuándo y en qué fase', () => {
  it('hace cuánto, en días hasta las dos semanas y después en semanas', () => {
    assert.deepEqual(limpio(['2026-12-16', '2026-12-15', '2026-12-07', '2026-12-02', '2026-05-18'].map((d) => P.haceCuanto(d, HOY))), ['hoy', 'ayer', 'hace 9 días', 'hace 2 semanas', 'hace 30 semanas']);
  });
  it('sin fechas, una fase no dice si pasó o si viene', () => {
    assert.deepEqual(P.lasFases(plan(), HOY), [{ posicion: 0, nombre: 'Fase 1', semanas: null, fechas: null, cuando: null, va: null, empezadas: 0 }]);
  });
  it('con fechas, dice cuál es la de hoy y en qué semana va', () => {
    const [base, fuerza] = P.lasFases(dosFases(), HOY);
    assert.deepEqual([base.cuando, base.va, fuerza.cuando, fuerza.va], ['ahora', 'Semana 3 de 4', 'viene', null]);
    const despues = P.lasFases(dosFases(), '2026-12-29');
    assert.deepEqual(despues.map((f) => [f.cuando, f.va, f.empezadas]), [['paso', null, 4], ['ahora', 'Semana 1 de 6', 1]]);
    assert.equal(P.lasFases(dosFases(), '2026-12-28')[0].va, 'Semana 4 de 4', 'el último día todavía es de la primera');
  });
  it('lo que pasa del final del plan se dice, y si todo entra, no', () => {
    assert.equal(P.loQueQuedaAfuera(dosFases()), null);
    assert.match(P.loQueQuedaAfuera(dosFases({ weeks: 9 })), /suman 10 semanas y el plan dura 9: la que queda después del final no le llega\./);
    assert.match(P.loQueQuedaAfuera(dosFases({ weeks: 7 })), /las 3 que quedan después del final no le llegan\./);
  });
  it('de la clave de una semana leída, su fase', () => {
    assert.deepEqual(['f0', 'f1', 'f1-m2', 'f11'].map(P.lugarDeLaFase), [0, 1, 1, 11]);
  });
});

describe('qué días va y qué sigue', () => {
  const lunesYJueves = (semanas) => semanas.flatMap((s) => [hizo(D.sumarDias('2026-12-14', -7 * s), 'da1'), hizo(D.sumarDias('2026-12-10', -7 * s), 'da2')]);
  it('los días que suele ir: la mitad de las semanas, contando un día una sola vez', () => {
    assert.deepEqual(P.losDiasQueSueleIr(lunesYJueves([0, 1, 2, 3]), HOY).length, 2);
    assert.deepEqual(P.losDiasQueSueleIr(lunesYJueves([0, 1, 2]), HOY), []);
    assert.deepEqual(P.losDiasQueSueleIr([...lunesYJueves([0, 1, 2]), hizo('2026-12-14', 'da3')], HOY), [], 'dos sesiones el mismo día no son dos semanas');
    assert.deepEqual(P.losDiasQueSueleIr(lunesYJueves([0, 1, 2, 3]).map((s) => ({ ...s, hecha: false })), HOY), []);
  });
  it('sin días puestos lo dice, y no inventa una costumbre', () => {
    assert.equal(P.queDiasVa(plan(), null, HOY), 'Sin días fijos: elige qué sesión hace cada vez.');
    assert.equal(P.queDiasVa(plan(), lunesYJueves([0]), HOY), 'Sin días fijos: elige qué sesión hace cada vez.');
    assert.equal(P.queDiasVa(plan(), lunesYJueves([0, 1, 2, 3]), HOY), 'Sin días fijos: en las últimas 8 semanas fue sobre todo los lunes y jueves.');
  });
  it('sigue la de después de la última que hizo, y después de la última vuelve a empezar', () => {
    assert.deepEqual(P.loQueSigue(plan(), [hizo('2026-12-14', 'da2'), hizo('2026-12-10', 'da1')], HOY), { sigue: 'Día 3', ultima: 'Día 2', fecha: '2026-12-14' });
    assert.equal(P.loQueSigue(plan(), [hizo('2026-12-14', 'da3')], HOY).sigue, 'Día 1');
  });
  it('una que no pudo hacer, o de otro plan, no cuenta; con una sola sesión no hay qué decir', () => {
    assert.equal(P.loQueSigue(plan(), [hizo('2026-12-14', 'da2', { hecha: false })], HOY), null);
    assert.equal(P.loQueSigue(plan(), [hizo('2026-12-14', 'da2', { planId: OTRO_PLAN })], HOY), null);
    assert.equal(P.loQueSigue(plan({ blocks: [fase('f1', 'Fase 1', SEMANA.slice(0, 1))] }), [hizo('2026-12-14', 'da1')], HOY), null);
  });
  it('al cambiar de fase, sigue la primera de la nueva', () => {
    assert.equal(P.loQueSigue(dosFases(), [hizo('2026-12-27', 'da2')], '2026-12-29').sigue, 'Torso');
  });
});

describe('con días puestos', () => {
  const agenda = D.AgendaDeEntrenamientoSchema.parse({ startDate: '2026-12-01', sessions: [{ sessionId: 'da1', weekdays: [D.diaDeLaSemana('2026-12-14')] }, { sessionId: 'da2', weekdays: [D.diaDeLaSemana(HOY)] }], moves: [] });
  it('dice qué día va cada una; sin días puestos, no hay nada que esperar', () => {
    assert.equal(P.queDiasVa(plan({ agenda }), [], HOY), 'Lunes, Día 1; miércoles, Día 2.');
    const enDos = dosFases();
    const conLasDos = { ...agenda, sessions: [...agenda.sessions, { sessionId: 'x1', weekdays: ['FRIDAY'] }] };
    assert.equal(P.queDiasVa({ ...enDos, agenda: conLasDos }, [], HOY), 'En Base: lunes, Día 1; miércoles, Día 2.');
    assert.equal(P.queDiasVa({ ...enDos, agenda: conLasDos }, [], '2026-12-29'), 'En Fuerza: viernes, Torso.');
    assert.equal(P.loQueViene(plan(), [], HOY, '2026-12-01'), null);
  });
  it('lo de hoy, lo que sigue y lo que quedó sin registro', () => {
    const { pendientes, viene } = P.loQueViene(plan({ agenda }), [], HOY, '2026-12-01');
    assert.deepEqual(pendientes.map((x) => [x.nombre, x.cuando]), [['Día 1', 'El lunes 14']]);
    assert.deepEqual([viene[0].nombre, viene[0].cuando, viene[0].como], ['Día 2', 'Hoy', null]);
    assert.ok(viene.slice(1).some((x) => x.nombre === 'Día 1'));
  });
  it('si lo que hizo no se leyó, no se dice que algo quedó sin registro', () => {
    const { pendientes, viene } = P.loQueViene(plan({ agenda }), null, HOY, '2026-12-01');
    assert.deepEqual(pendientes, []);
    assert.equal(viene[0].nombre, 'Día 2');
  });
  it('con varias fases y sin fechas, los días son los de la fase de la última que hizo', () => {
    const { blocks } = dosFases();
    const sinFechas = plan({ blocks, agenda: { ...agenda, sessions: [...agenda.sessions, { sessionId: 'x1', weekdays: ['FRIDAY'] }] } });
    assert.equal(P.queDiasVa(sinFechas, [hizo('2026-12-11', 'x1')], HOY), 'En Fuerza: viernes, Torso.');
    assert.equal(P.queDiasVa(sinFechas, [], HOY), 'En Base: lunes, Día 1; miércoles, Día 2.');
  });
  it('lo que ya registró hoy lo dice, y lo que hizo el lunes deja de faltar', () => {
    const { pendientes, viene } = P.loQueViene(plan({ agenda }), [hizo('2026-12-14', 'da1'), hizo(HOY, 'da2')], HOY, '2026-12-01');
    assert.deepEqual(pendientes, []);
    assert.equal(viene[0].como, 'ya la hizo');
    assert.equal(P.loQueViene(plan({ agenda }), [hizo(HOY, 'da2', { hecha: false })], HOY, '2026-12-01').viene[0].como, 'no la hizo');
  });
});

describe('lo que se indicó aparte', () => {
  it('sin planificación no hay nada que mostrar', () => {
    assert.deepEqual(P.loIndicadoAparte(plan(), 0, HOY), []);
    assert.deepEqual(P.tusAnotaciones(plan(), 0), []);
  });
  it('dice para qué, cuándo, lo que se le pide y la progresión de la fase que se mira', () => {
    const p = dosFases({ goal: ' Volver a correr ', askSessionEffort: true, askSetEffort: true, progressions: [{ blockId: 'f1', model: 'LINEAR', loadStep: 2.5, repStep: null, repRange: null, waves: null, deload: null, prescriptionIds: null }, { blockId: 'f1', model: 'LINEAR', loadStep: 5, repStep: null, repRange: null, waves: null, deload: null, prescriptionIds: ['p1'] }] });
    const de = (f) => new Map(limpio(P.loIndicadoAparte(p, f, HOY)).map((x) => [x.nombre, x.valores]));
    assert.deepEqual(de(0).get('Para qué es el plan'), ['Volver a correr']);
    assert.match(de(0).get('Cuándo')[0], /, 10 semanas$/);
    assert.deepEqual(de(0).get('Qué se le pide'), ['El esfuerzo de la sesión al terminar y el de cada serie.']);
    assert.equal(de(0).get('Cómo avanza').length, 2);
    assert.match(de(0).get('Cómo avanza')[1], /^Sentadilla: .*5 kg/);
    assert.equal(de(1).has('Cómo avanza'), false, 'la de otra fase no se muestra en esta');
  });
  it('tus anotaciones: la del plan y la de esa fase', () => {
    const p = dosFases({ privateNotes: { plan: 'Le cuesta la técnica.', phases: [{ blockId: 'f2', text: 'Ir de a poco.' }] } });
    assert.deepEqual(P.tusAnotaciones(p, 0), [{ de: 'Del plan', texto: 'Le cuesta la técnica.' }]);
    assert.deepEqual(P.tusAnotaciones(p, 1).map((x) => x.de), ['Del plan', 'De Fuerza']);
  });
  it('una fase sola lleva lo suyo, y ni las fechas ni lo de las otras', () => {
    const sola = P.soloLaFase(dosFases(), 1);
    assert.deepEqual(sola.blocks.map((b) => b.blockId), ['f2']);
    assert.deepEqual([sola.planning.startDate, sola.planning.weeks, sola.planning.phases], [null, 6, [{ blockId: 'f2', weeks: 6 }]]);
  });
});

describe('lo último que registró de un ejercicio', async () => {
  const L = await import('../src/app/nuevo/personas/ficha/entrenamiento/lectura.ts');
  it('de los registros tal como llegan de la API', () => {
    const sesiones = L.loQueHizo([sesion('2026-12-14', [[REMO, [serie(kg(40), 12)]]]), sesion('2026-12-10', [[SENTADILLA, [serie(kg(67.5), 10), serie(kg(67.5), 9)]]]), sesion('2026-12-03', [[SENTADILLA, [serie(kg(60), 10)]]])]);
    const clave = sesiones[1].ejercicios[0].clave;
    assert.deepEqual(limpio(P.laUltimaVez(sesiones, clave)), { que: '67,5 kg × 10, 9', fecha: '2026-12-10' });
  });
  it('es la última hecha que tiene algo anotado de ese ejercicio', () => {
    const una = (fecha, clave, series, hecha = true) => ({ fecha, hecha, ejercicios: [{ clave, registrado: series.length > 0, series: series.map(([v, r], i) => ({ numero: i + 1, carga: v === null ? null : { value: v, unit: 'kg' }, repeticiones: r, rir: null, segundos: null })), enUnaFrase: null }] });
    const todas = [una('2026-12-15', 'e:a', [], true), una('2026-12-14', 'e:a', [[70, 5]], false), una('2026-12-12', 'e:b', [[20, 12]]), una('2026-12-10', 'e:a', [[67.5, 10], [67.5, 9]]), una('2026-12-03', 'e:a', [[60, 10]])];
    assert.deepEqual(limpio(P.laUltimaVez(todas, 'e:a')), { que: '67,5 kg × 10, 9', fecha: '2026-12-10' });
    assert.equal(P.laUltimaVez(todas, 'e:nada'), null);
  });
});

describe('la evaluación', () => {
  const conQue = { zona: 'America/Argentina/Buenos_Aires', ahora: '2026-12-26T18:00:00.000Z', enPalabras: (d) => d };
  it('lo escrito va como contado por la persona, con su unidad; lo que quedó en blanco no se registra', () => {
    const cuerpo = A.laEvaluacionNueva(F.conLosFrecuentes(A.NADA_ANOTADO, { 'Lo que quiere lograr': 'Volver a correr', 'Días disponibles por semana': ' 3 ', 'Peso corporal': '  ' }), [], conQue);
    const datos = D.CrearEvaluacionDeEntrenamientoRequestSchema.parse(cuerpo).assessment.entries;
    assert.deepEqual(datos.map((x) => [x.concept ?? x.label, x.source]), [['Lo que quiere lograr', 'REPORTED'], ['Días disponibles por semana', 'REPORTED']]);
    assert.equal(datos[1].unit, 'días');
  });
  it('cada unidad de esos datos sabe decirse en voz alta', () => {
    const campo = readFileSync(resolve(aqui, '../src/app/nuevo/piezas/campo.tsx'), 'utf8');
    const palabras = /const EN_PALABRAS = \{([^}]*)\}/.exec(campo)[1];
    for (const { unidad } of D.CONCEPTOS_FRECUENTES_DE_ENTRENAMIENTO) if (unidad) assert.match(palabras, new RegExp(`\\b${unidad}: '`), unidad);
  });
});

describe('lo que la pantalla no puede hacer', () => {
  const nueva = leer('entrenamiento/plan/una-version-nueva.tsx');
  const todo = ['el-plan', 'semana', 'una-version-nueva', 'comparar', 'guardar', 'antes-del-plan', 'primer-plan'].map((x) => leer(`entrenamiento/plan/${x}.tsx`)).join('\n') + leer('versiones/la-que-se-prepara.tsx');
  it('no activa ni cambia un plan: solo empieza otro', () => {
    assert.doesNotMatch(todo, /activarPlanDeEntrenamiento|guardarBorrador|actualizar\w*Plan/);
  });
  it('un segundo intento lleva la misma clave', () => {
    assert.match(nueva, /const clave = intento\.actual\(JSON\.stringify\(\[objetivoId, de\]\)\);/);
    assert.match(leer('versiones/la-que-se-prepara.tsx'), /entrenamiento: \{[^}]*api\.descartarBorradorDePlanDeEntrenamiento\(\.\.\.que\)/);
  });
  it('lo que no se puede borrar se registra una sola vez aunque se corte y se cambie algo (`datos/altas.ts`)', () => {
    for (const [archivo, llamada] of [
      ['entrenamiento/objetivo/objetivo.tsx', 'crearObjetivoDeEntrenamiento(token, id, lo, clave)'],
      ['entrenamiento/evaluacion/evaluacion.tsx', 'crearEvaluacionDeEntrenamiento(token, id, lo.evaluacion, clave)'],
      ['entrenamiento/observar.ts', 'registrarSerieObservada(token, id, lo, clave)'],
      ['nutricion/evaluacion/evaluacion.tsx', 'crearEvaluacion(token, id, lo.evaluacion, clave)'],
      ['nutricion/objetivo/objetivo.tsx', 'crearObjetivo(token, id, lo.objetivo, clave)'],
      ['nutricion/objetivo/objetivo.tsx', 'crearObjetivoConReferencia(token, id, lo.conReferencia, clave)'],
    ]) {
      const codigo = leer(archivo);
      assert.ok(codigo.includes(llamada), `${archivo}: ${llamada}`);
      assert.match(codigo, /await registrar\(/, archivo);
      assert.match(codigo, /conLoDeAntes/, `${archivo}: dice cuál de las dos quedó`);
      assert.doesNotMatch(codigo, /useClaveDeIntento/, archivo);
    }
  });
  it('las anotaciones privadas dicen que no las ve', () => {
    assert.match(leer('entrenamiento/plan/semana.tsx'), /no las ve\./);
  });
});
