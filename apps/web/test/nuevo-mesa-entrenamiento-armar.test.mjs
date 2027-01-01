// Las aproximaciones que calcula BE y los ejercicios que van juntos, en la mesa de Entrenamiento.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cardioDe, CARDIO_SIN_INDICAR, conElCardio } from '@be/domain';
import { register } from 'node:module';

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
const A = await import('../src/app/nuevo/mesa/entrenamiento/aproximaciones.ts');
const J = await import('../src/app/nuevo/mesa/entrenamiento/juntar.ts');
const C = await import('../src/app/nuevo/mesa/entrenamiento/cambios.ts');
const P = await import('../src/app/nuevo/mesa/entrenamiento/progresion.ts');
const U = await import('../src/app/nuevo/mesa/entrenamiento/porcentaje.ts');
const { repartoDe } = await import('../src/app/nuevo/mesa/entrenamiento/reparto.ts');
const { conLoEscrito } = await import('../src/app/nuevo/mesa/entrenamiento/series.ts');

const kg = (value) => ({ value, unit: 'kg' });
const serie = (carga) => ({ repetitions: { value: 8 }, ...(carga ? { suggestedLoad: kg(carga) } : {}) });
const ej = (id, cuantas = 3, carga = 80) => ({ prescriptionId: id, exerciseVersionId: `v-${id}`, intensity: null, sets: Array.from({ length: cuantas }, () => serie(carga)) });
const estado = (...prescriptions) => ({ bloques: [{ blockId: 'f', label: 'Base', sessions: [{ sessionId: 's', label: 'A', prescriptions }] }], planificacion: { startDate: null, weeks: null, goal: null, phases: [] }, agenda: null, notacion: 'RIR', proximaRevision: null });
const L = { fase: 0, micro: null, sesion: 0 };
const suya = (e, n = 0) => C.sesionEn(e.bloques, L).prescriptions[n];
const nuevoId = () => 'nuevo';
const deAprox = (p) => p.sets.filter((s) => s.setKind === 'WARM_UP').map((s) => s.suggestedLoad?.value ?? null);
const cuantas = (p) => p.sets.filter((s) => s.setKind !== 'WARM_UP').length;

test('BE calcula las aproximaciones y guarda de dónde salieron', () => {
  const e = estado(ej('a'));
  const como = { ...A.comoSeArman(e.planificacion, suya(e), 'Sentadilla con barra'), workingLoadShares: [40, 60, 80] };
  assert.equal(como.mode, 'FROM_WORKING_LOAD');
  const r = A.conAproximaciones(e, L, 0, como, 3, nuevoId);
  assert.deepEqual(deAprox(suya(r)), [32.5, 47.5, 65]);
  assert.equal(cuantas(suya(r)), 3, 'las de trabajo no se tocan');
  assert.deepEqual(r.planificacion.warmUps, [{ prescriptionId: 'a', ...como }]);
  assert.equal(A.estanAlDia(suya(r), como), true);
  const conMas = conLoEscrito(suya(r), 3, 'carga', '100', { notacion: 'RIR', unidad: 'kg' }).p;
  assert.equal(A.estanAlDia(conMas, como), false, 'cambiaron los kilos de trabajo: se dice, no se pisa');
  assert.deepEqual(deAprox(conMas), [32.5, 47.5, 65]);
  const sin = A.conAproximaciones(r, L, 0, como, 0, nuevoId);
  assert.deepEqual([deAprox(suya(sin)), sin.planificacion.warmUps], [[], []]);
});

test('sin kilos de trabajo quedan vacías; las que ya estaban son a mano', () => {
  const e = estado(ej('a', 3, null));
  const como = A.comoSeArman(e.planificacion, suya(e), 'Remo');
  const r = A.conAproximaciones(e, L, 0, como, 2, nuevoId);
  assert.deepEqual(deAprox(suya(r)), [null, null]);
  const escritas = { ...ej('b'), sets: [{ ...serie(20), setKind: 'WARM_UP' }, serie(80)] };
  assert.equal(A.comoSeArman(e.planificacion, escritas, 'Remo').mode, 'MANUAL');
  const una = A.conAproximaciones(estado(escritas), L, 0, { ...como, mode: 'MANUAL' }, 2, nuevoId);
  assert.deepEqual(deAprox(suya(una)), [20, null], 'la escrita queda');
  assert.equal(A.cuantasEntran(ej('c', 18), 6), 2);
});

test('las que esperaban los kilos de trabajo se llenan al escribirlos; las que ya tienen no se pisan, y las filas no se corren', () => {
  const e = estado(ej('a', 3, null));
  const como = { ...A.comoSeArman(e.planificacion, suya(e), 'Press de banca con barra'), workingLoadShares: [50, 75] };
  const r = A.conAproximaciones(e, L, 0, como, 2, nuevoId);
  const con = (p, fila, kilos) => A.alEscribirLosKilos(r.planificacion, conLoEscrito(p, fila, 'carga', kilos, { notacion: 'RIR', unidad: 'kg' }).p);
  const llenas = con(suya(r), 2, '40');
  assert.deepEqual(deAprox(llenas), [20, 30]);
  assert.equal(A.estanAlDia(llenas, como), true);
  assert.deepEqual(deAprox(con(llenas, 2, '60')), [20, 30], 'ya tenían: se dice, no se pisa');
  const plan = { ...e.planificacion, warmUps: r.planificacion.warmUps };
  const sinFilas = ej('a', 3, 40);
  assert.equal(A.alEscribirLosKilos(plan, sinFilas), sinFilas, 'nacerían dos filas con el foco en otra');
  // A mano y vacías, con kilos en las series: se avisa.
  const vacias = { ...ej('b'), sets: [{ ...serie(null), setKind: 'WARM_UP' }, serie(80)] };
  const aMano = A.comoSeArman(e.planificacion, vacias, 'Remo');
  assert.equal(A.kilosAMano(vacias, aMano), 'sin-kilos');
  assert.equal(A.kilosAMano({ ...vacias, sets: [{ ...serie(20), setKind: 'WARM_UP' }, serie(80)] }, aMano), null);
  assert.equal(A.kilosAMano(ej('c'), aMano), null);
  // Sin decir nada, toman los del ejercicio: el calentamiento queda con los de trabajo, y BE los puede calcular.
  const heredan = { ...ej('b'), suggestedLoad: { value: 70, unit: 'kg' }, sets: [{ repetitions: { value: 8 }, setKind: 'WARM_UP', restSeconds: 60 }, { repetitions: { min: 6, max: 8 } }] };
  assert.equal(A.kilosAMano(heredan, aMano), 'los-de-las-series');
  assert.equal(A.kilosAMano({ ...heredan, sets: [{ ...heredan.sets[0], suggestedLoad: null }, heredan.sets[1]] }, aMano), 'sin-kilos');
  // Al subir las series quedan escritas con los kilos de antes: 55 de 57,5 sigue sin ser calentamiento. Al 95 %, todavía lo es.
  const conA = (a, w) => ({ ...ej('b', 1, w), sets: [{ ...serie(a), setKind: 'WARM_UP' }, serie(w)] });
  assert.equal(A.kilosAMano(conA(55, 57.5), aMano), 'los-de-las-series');
  assert.equal(A.kilosAMano(conA(95, 100), aMano), null);
  assert.equal(A.kilosAMano({ ...conA(55, 57.5), sets: [{ ...serie(null), suggestedLoad: { value: 55, unit: 'lb' }, setKind: 'WARM_UP' }, serie(57.5)] }, aMano), null, 'en otra unidad no se compara');
  assert.equal(A.kilosAMano(conA(55, 57.5), { ...aMano, mode: 'FROM_WORKING_LOAD' }), null, 'las que calcula BE ya dicen si no están al día');
  const calculada = A.conAproximaciones(estado(heredan), L, 0, { ...aMano, mode: 'FROM_WORKING_LOAD', workingLoadShares: [50] }, 1, nuevoId);
  assert.deepEqual(deAprox(suya(calculada)), [35], 'BE la calcula desde los kilos de las series');
});

test('con una sola fase, sus semanas son las del plan; lo que alguien puso distinto no se toca', () => {
  const con = (weeks, fase, nuevas, fases = 1) => {
    const e = estado(ej('a'));
    const phases = fase === null ? [] : [{ blockId: 'f', weeks: fase }];
    const con2 = { ...e, bloques: fases === 1 ? e.bloques : [...e.bloques, { blockId: 'g', label: 'Otra', sessions: [] }], planificacion: { ...e.planificacion, weeks, phases } };
    const r = C.conLaConfiguracion(con2, { planificacion: { ...con2.planificacion, weeks: nuevas }, notacion: 'RIR', pasarlos: false });
    return r.planificacion.phases.find((f) => f.blockId === 'f')?.weeks ?? null;
  };
  assert.equal(con(null, null, 4), 4);
  assert.equal(con(4, 4, 3), 3, 'si no, sumaría más que el plan y no se podría activar');
  assert.equal(con(6, 4, 8), 4, 'puso cuatro de seis: queda');
  assert.equal(con(4, null, 4), null, 'las semanas del plan no cambiaron');
  assert.equal(con(4, 4, null), 4);
  assert.equal(con(null, null, 60), null, 'una fase no llega a tantas');
  assert.equal(con(null, null, 4, 2), null, 'con dos fases, se reparte a mano');
});

test('juntar con el de abajo arma una superserie, con una serie por vuelta', () => {
  const s = C.sesionEn(estado(ej('a', 4), ej('b', 2), ej('c', 3)).bloques, L);
  const dos = J.juntarConElDeAbajo(s, 0);
  const [g] = dos.exerciseGroups;
  assert.deepEqual([g.label, g.kind, g.rounds], ['Superserie', 'ROUNDS', 4]);
  assert.deepEqual(dos.prescriptions.map(cuantas), [4, 4, 3]);
  assert.equal(J.noSeJunta(dos, 0), 'Ya van juntos.');
  const tres = J.juntarConElDeAbajo(dos, 1);
  assert.deepEqual([tres.exerciseGroups.length, ...tres.prescriptions.map(cuantas)], [1, 4, 4, 4]);
  assert.match(J.noSeJunta(tres, 2), /debajo/);
  assert.deepEqual(J.conVueltas(tres, g.groupId, 2).prescriptions.map(cuantas), [2, 2, 2]);
  const queda = J.sacarDelGrupo(tres, 1);
  assert.deepEqual(queda.prescriptions.map((p) => [p.prescriptionId, p.exerciseGroupId === g.groupId]), [['a', true], ['c', true], ['b', false]]);
  assert.equal(J.sacarDelGrupo(dos, 0).exerciseGroups, undefined, 'uno solo no es un grupo');
});

test('sacar un ejercicio de la sesión no deja un grupo vacío ni de uno', () => {
  const e = C.conSuSesion(estado(ej('a'), ej('b'), ej('c')), L, (s) => J.juntarConElDeAbajo(s, 0));
  const r = C.quitarEjercicio(e, L, 0);
  assert.deepEqual([C.sesionEn(r.bloques, L).exerciseGroups, suya(r).exerciseGroupId], [undefined, undefined]);
});

test('el cardio no va en vueltas: perdería su duración', () => {
  const cardio = conElCardio({ prescriptionId: 'k', exerciseVersionId: 'v-k', intensity: null, sets: [] }, { ...CARDIO_SIN_INDICAR, duracionMinutos: 20 });
  const s = C.sesionEn(estado(ej('a'), cardio, ej('b')).bloques, L);
  assert.match(J.noSeJunta(s, 0), /cardio/);
  assert.equal(J.juntarConElDeAbajo(s, 0), s);
  assert.equal(cardioDe(s.prescriptions[1]).duracionMinutos, 20);
});

const FASE = { lugar: L, ejercicio: null };
const EJ = (n) => ({ lugar: L, ejercicio: n });
const cargas = (e, q, semanas = 4) => P.comoQueda(e, q, semanas, (v) => v).map((f) => f.semanas.map((s) => s.carga));

test('la progresión de la fase la siguen todos; uno puede llevar la suya y volver', () => {
  const con = P.conLaRegla(estado(ej('a'), ej('b', 3, 40)), FASE, (r) => P.conElModelo(r, 'LINEAR', 2.5, null), nuevoId);
  assert.deepEqual(cargas(con, FASE), [[80, 82.5, 85, 87.5], [40, 42.5, 45, 47.5]]);
  assert.equal(P.laQueRige(con, EJ(1)).origen, 'FASE');
  const suya2 = P.conLaRegla(con, EJ(1), (r) => ({ ...r, loadStep: 5 }), nuevoId);
  assert.deepEqual(cargas(suya2, FASE), [[80, 82.5, 85, 87.5], [40, 45, 50, 55]]);
  assert.deepEqual([P.laQueRige(suya2, EJ(1)).origen, P.laQueRige(suya2, EJ(0)).origen], ['PROPIA', 'FASE']);
  assert.equal(P.laQueRige(P.comoLaFase(suya2, EJ(1)), EJ(1)).origen, 'FASE');
  const quieto = P.conLaRegla(con, EJ(1), (r) => P.conElModelo(r, null, 2.5, null), nuevoId);
  assert.deepEqual(cargas(quieto, FASE), [[80, 82.5, 85, 87.5]], 'uno que no cambia aunque la fase sí');
});

test('la descarga queda al cambiar de modelo, y sin nada la regla de la fase se va', () => {
  let e = P.conLaRegla(estado(ej('a')), FASE, (r) => P.conDescarga(r, true, 4), nuevoId);
  assert.deepEqual(cargas(e, FASE), [[80, 80, 80, 47.5]]);
  e = P.conLaRegla(e, FASE, (r) => P.conElModelo(r, 'DOUBLE', 2.5, { min: 6, max: 8 }), nuevoId);
  const [r] = e.planificacion.progressions;
  assert.deepEqual([r.repRange, r.deload.week], [{ min: 6, max: 8 }, 4]);
  e = P.conLaRegla(e, FASE, (x) => P.conDescarga(P.conElModelo(x, null, 2.5, null), false, 4), nuevoId);
  assert.equal(e.planificacion.progressions, undefined);
});

test('en % del 1RM las series no dicen su esfuerzo, y lo que no vale no se guarda', () => {
  const p = conLoEscrito(ej('a'), 0, 'esfuerzo', '2', { notacion: 'RIR', unidad: 'kg' }).p;
  const pct = U.enPorcentaje(p, true);
  assert.deepEqual([pct.intensity.criterion, U.elPorcentaje(pct), pct.sets.some((s) => 'rir' in s)], ['PERCENT_RM', 70, false]);
  assert.equal(pct.sets[0].suggestedLoad.value, 80, 'los kilos quedan');
  assert.equal(U.elPorcentaje(U.conElPorcentaje(pct, '82,5')), 82.5);
  for (const t of ['', '20', '101', 'x']) assert.equal(U.elPorcentaje(U.conElPorcentaje(pct, t)), null, t);
  assert.equal(U.llevanEsaCarga(pct, kg(80)), true);
  assert.equal(U.llevanEsaCarga(pct, kg(70)), false);
  assert.equal(U.enPorcentaje(pct, false).intensity, null);
  assert.deepEqual(U.deVueltaAlEsfuerzo(pct, p), p, 'mirar y volver no borra el RIR');
  const tocado = U.deVueltaAlEsfuerzo(U.conElPorcentaje(pct, '80'), p);
  assert.deepEqual([tocado.intensity, tocado.sets.some((s) => 'rir' in s)], [null, false], 'con otro porcentaje escrito, ya no es lo de antes');
});

test('el reparto cuenta las series por los días de la sesión, sin el cardio', () => {
  const cardio = conElCardio({ prescriptionId: 'k', exerciseVersionId: 'v-k', intensity: null, sets: [] }, { ...CARDIO_SIN_INDICAR, duracionMinutos: 20 });
  const s = C.sesionEn(estado(ej('a', 4), cardio).bloques, L);
  const citados = { 'v-a': { exerciseId: 'press' } };
  const zonas = new Map([['press', [{ zoneId: 'pectoral', role: 'PRIMARY' }, { zoneId: 'triceps', role: 'SECONDARY' }]]]);
  const r = repartoDe([s], null, citados, zonas);
  assert.deepEqual(r.zonas.map((z) => [z.zoneId, z.series]), [['pectoral', 4], ['triceps', 2]]);
  assert.deepEqual([r.sesionesSinDias, r.sinMusculos], [1, 0]);
  assert.equal(r.pares[0].izquierda.series, 6);
});

test('las aproximaciones empiezan en 10, y las repeticiones que se cambian quedan', () => {
  const reps = (e) => suya(e).sets.filter((s) => s.setKind === 'WARM_UP').map((s) => s.repetitions?.value ?? null);
  const con = { ...ej('a'), sets: [serie(80), serie(80)] };
  const como = { mode: 'FROM_WORKING_LOAD', workingLoadShares: [50, 75], step: 2.5 };
  const dos = A.conAproximaciones(estado(con), L, 0, como, 2, nuevoId);
  assert.deepEqual(reps(dos), [10, 10]);
  const [primera] = dos.bloques[0].sessions;
  const suyas = { ...dos, bloques: [{ ...dos.bloques[0], sessions: [{ ...primera, prescriptions: primera.prescriptions.map((p) => ({ ...p, sets: p.sets.map((s, n) => (n < 2 ? { ...s, repetitions: { value: [6, 3][n] } } : s)) })) }] }] };
  assert.equal(A.estanAlDia(suya(suyas), como), true, 'otras repeticiones no son un error');
  assert.deepEqual(reps(A.conAproximaciones(suyas, L, 0, { ...como, step: 5 }, 2, nuevoId)), [6, 3], 'cambiar el redondeo no las pisa');
  assert.deepEqual(reps(A.conAproximaciones(suyas, L, 0, { ...como, workingLoadShares: [40, 60, 80] }, 3, nuevoId)), [6, 3, 3], 'la que se suma, como la última');
  assert.deepEqual(reps(A.conAproximaciones(estado(ej('b')), L, 0, { ...como, mode: 'MANUAL' }, 2, nuevoId)), [10, 10], 'a mano, también');
  // Si entran menos, se van las más livianas y cada una sigue con lo suyo.
  const tres = { ...ej('d'), sets: [...[8, 5, 3].map((value) => ({ repetitions: { value }, setKind: 'WARM_UP' })), serie(10)] };
  assert.deepEqual(reps(A.conAproximaciones(estado(tres), L, 0, { ...como, workingLoadShares: [40, 60, 80], step: 5 }, 3, nuevoId)), [3]);
  // Al quitar la última a mano, BE deja de tenerlas pendientes.
  const una = A.sinLaSerie(dos, L, 0, 0);
  assert.equal(una.planificacion.warmUps.length, 1);
  assert.deepEqual(A.sinLaSerie(una, L, 0, 0).planificacion.warmUps, []);
  const conPeso = { ...ej('e'), sets: [{ repetitions: { seconds: 40 }, suggestedLoad: kg(20) }] };
  assert.deepEqual(reps(A.conAproximaciones(estado(conPeso), L, 0, como, 2, nuevoId)), [null, null], 'por tiempo, tampoco las que calcula BE');
  const plancha = { ...ej('c'), sets: [{ repetitions: { seconds: 40 } }] };
  assert.deepEqual(reps(A.conAproximaciones(estado(plancha), L, 0, { ...como, mode: 'MANUAL' }, 1, nuevoId)), [null], 'por tiempo no lleva repeticiones');
});
