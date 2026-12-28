/** La primera sesión (`app/nuevo/personas/ficha/entrenamiento/primera/`): qué se propone, qué carga sigue, con qué arranca y cómo queda en BE. */
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { describe, it } from 'node:test';

register(
  'data:text/javascript,' +
    encodeURIComponent(`export async function resolve(e, c, s) {
      if (e === '@be/domain') return s(new URL('../../../packages/domain/dist/index.js', '${import.meta.url}').href, c);
      if (/^\\.\\.?\\//.test(e) && !/\\.\\w+$/.test(e)) return s(e + '.ts', c);
      return s(e, c);
    }`),
);
const D = await import('../../../packages/domain/dist/index.js');
const M = await import('../src/app/nuevo/personas/ficha/entrenamiento/primera/movimientos.ts');
const R = await import('../src/app/nuevo/personas/ficha/entrenamiento/primera/regla.ts');
const S = await import('../src/app/nuevo/personas/ficha/entrenamiento/primera/sesion.ts');
const G = await import('../src/app/nuevo/personas/ficha/entrenamiento/primera/guardado.ts');
const limpio = (x) => JSON.parse(JSON.stringify(x).replaceAll('\u00a0', ' '));

const fila = (name, equipment, movementPattern) => ({ exerciseId: `id-${name}`, name, classification: { muscleGroup: null, equipment, movementPattern, mechanics: null } });
const FILAS = [
  fila('Sentadilla goblet con mancuerna', ['DUMBBELL'], 'SQUAT'), fila('Prensa de piernas', ['MACHINE'], 'SQUAT'), fila('Sentadilla al cajón', ['BODYWEIGHT'], 'SQUAT'), fila('Sentadilla trasera con barra', ['BARBELL'], 'SQUAT'),
  fila('Peso muerto rumano con mancuernas', ['DUMBBELL'], 'HINGE'), fila('Puente de glúteos', ['BODYWEIGHT'], 'HINGE'), fila('Peso muerto convencional', ['BARBELL'], 'HINGE'),
  fila('Press de banca con mancuernas', ['BENCH', 'DUMBBELL'], 'PUSH'), fila('Press de banca plano con barra', ['BARBELL', 'BENCH'], 'PUSH'), fila('Flexiones inclinadas', ['BENCH', 'INCLINE_BENCH'], 'PUSH'),
  fila('Remo sentado en polea baja', ['CABLE'], 'PULL'), fila('Dominadas con agarre prono', ['PULL_UP_BAR'], 'PULL'), fila('Remo invertido', ['BODYWEIGHT'], 'PULL'),
  fila('Plancha sobre antebrazos', ['BODYWEIGHT'], 'CORE'), fila('Elevaciones laterales con mancuernas', ['DUMBBELL'], 'PUSH'),
];
const CATALOGO = new Map(FILAS.map((f) => [f.name, M.delCatalogo(f)]));
const ej = (n) => CATALOGO.get(n);
const mov = (n, series = [], mas = {}) => ({ ...R.movimientoNuevo(ej(n)), series: series.map(([kg, cuanto, quedaban]) => ({ kg, cuanto, quedaban })), ...mas });
const sigue = (camino, m) => limpio(R.loQueSigue(camino, m));

describe('qué se propone', () => {
  it('uno por patrón, de su nivel y con lo que tiene', () => {
    const nombres = (s) => s.movimientos.map((m) => m.ejercicio.nombre);
    const s = S.sesionNueva(CATALOGO);
    assert.deepEqual(nombres(s), ['Sentadilla goblet con mancuerna', 'Peso muerto rumano con mancuernas', 'Press de banca con mancuernas', 'Remo sentado en polea baja', 'Plancha sobre antebrazos']);
    assert.deepEqual(nombres(S.conOtro(s, { camino: 'entrena' }, CATALOGO)), ['Sentadilla trasera con barra', 'Peso muerto convencional', 'Press de banca plano con barra', 'Dominadas con agarre prono', 'Plancha sobre antebrazos']);
    assert.deepEqual(nombres(S.conOtro(s, { equipo: 'nada' }, CATALOGO)), ['Sentadilla al cajón', 'Puente de glúteos', 'Flexiones inclinadas', 'Remo invertido', 'Plancha sobre antebrazos']);
  });
  it('si uno ya está en su plan, va ese', () => assert.equal(S.sesionNueva(CATALOGO, new Set(['id-Prensa de piernas'])).movimientos[0].ejercicio.nombre, 'Prensa de piernas'));
  it('lo que falta en el catálogo no se ofrece', () => assert.equal(S.sesionNueva(new Map([...CATALOGO].filter(([, e]) => e.patron !== 'cadera'))).movimientos.length, 4));
  it('cambiar con quién no toca lo que ya se anotó ni lo que se sumó', () => {
    let s = S.anotar(S.sesionNueva(CATALOGO), 1, { kg: 8, cuanto: 10, quedaban: 2 }, '2026-12-28T12:00:00.000Z');
    s = S.sumar(s, ej('Elevaciones laterales con mancuernas'));
    const otra = S.conOtro(s, { camino: 'entrena' }, CATALOGO);
    assert.deepEqual([otra.movimientos[0].ejercicio.nombre, otra.movimientos[1].ejercicio.nombre, otra.movimientos.at(-1).ejercicio.nombre], ['Sentadilla trasera con barra', 'Peso muerto rumano con mancuernas', 'Elevaciones laterales con mancuernas']);
    assert.equal(otra.movimientos.length, 6);
  });
  it('sabe con qué se mide cada uno', () => assert.deepEqual(['Plancha sobre antebrazos', 'Remo invertido', 'Prensa de piernas'].map((n) => ej(n).mide), ['seg', 'reps', 'kg']));
});

describe('qué sigue', () => {
  it('con quien recién empieza, sube de a un 20 % y nunca estima', () => {
    assert.equal(sigue('empieza', mov('Peso muerto rumano con mancuernas')).proba, 4);
    assert.deepEqual([sigue('empieza', mov('Sentadilla goblet con mancuerna', [[10, 10, 3]])).proba, sigue('empieza', mov('Prensa de piernas', [[50, 10, 3]])).proba], [12, 60]);
    assert.deepEqual([sigue('empieza', mov('Prensa de piernas', [[50, 10, 2]])).alcanza, R.estimar('empieza', ej('Prensa de piernas'), { kg: 50, cuanto: 10, quedaban: 2 })], [true, 'no-corresponde']);
  });
  it('con quien ya entrena, la que deja 2 o menos da su 1RM', () => {
    const m = mov('Sentadilla trasera con barra', [[60, 10, 3], [80, 8, 2]]);
    assert.deepEqual([sigue('entrena', mov('Sentadilla trasera con barra', [[60, 10, 3]])).proba, sigue('entrena', m).alcanza], [77.5, true]);
    const suyo = D.calibrar({ carga: { value: 80, unit: 'kg' }, repeticiones: 8, rir: 2 }).valor.value;
    assert.equal(R.arranque('entrena', m).unoRM.valor, suyo);
    assert.match(sigue('entrena', m).dice, /1RM estimado/);
  });
  it('con más de 12 posibles no se estima, y pide menos repeticiones', () => assert.match(sigue('entrena', mov('Sentadilla trasera con barra', [[60, 12, 2]])).dice, /entre 5 y 8/));
  it('si le costó de entrada, baja; en la más liviana, lo dice', () => {
    assert.equal(sigue('empieza', mov('Peso muerto rumano con mancuernas', [[4, 8, 0]])).proba, 3);
    assert.match(sigue('empieza', mov('Peso muerto rumano con mancuernas', [[1, 8, 0]])).dice, /más liviana/);
  });
  it('nunca pide seguir para siempre', () => {
    let m = mov('Prensa de piernas');
    for (let i = 0; i < 6; i += 1) m = { ...m, series: [...m.series, { kg: R.loQueSigue('empieza', m).proba, cuanto: 10, quedaban: 3 }] };
    assert.equal(R.loQueSigue('empieza', m).alcanza, true);
  });
  it('la plancha va por segundos y las de su peso por repeticiones', () => {
    assert.deepEqual([sigue('empieza', mov('Plancha sobre antebrazos', [[0, 20, 3]])).proba, sigue('empieza', mov('Remo invertido', [[0, 8, 3]])).proba], [30, 11]);
    assert.equal(sigue('empieza', mov('Plancha sobre antebrazos', [[0, 20, 0]])).alcanza, true);
  });
});

describe('al plan', () => {
  it('los kilos van a las de trabajo, y las aproximaciones siguen con los suyos', async () => {
    const { conEsosKilos } = await import('../src/app/nuevo/mesa/entrenamiento/series.ts');
    const kg = (value) => ({ value, unit: 'kg' });
    const p = conEsosKilos({ intensity: null, suggestedLoad: kg(50), sets: [{ setKind: 'WARM_UP', repetitions: { value: 5 }, suggestedLoad: kg(20) }, { setKind: 'WARM_UP', repetitions: { value: 5 } }, { setKind: 'WORKING', repetitions: { value: 8 } }, { setKind: 'WORKING', repetitions: { value: 8 }, suggestedLoad: kg(60) }] }, kg(35));
    assert.deepEqual([p.suggestedLoad, p.sets.map((s) => s.suggestedLoad.value)], [undefined, [20, 50, 35, 35]]);
  });
});

describe('con qué arranca', () => {
  const con = (camino, m) => { const a = R.arranque(camino, m); return [a.con, a.desde, a.hasta]; };
  it('lo más pesado que hizo cómodo, y hasta dónde puede moverse', () => {
    assert.deepEqual(con('empieza', mov('Prensa de piernas', [[30, 10, 3], [35, 10, 2], [40, 10, 1]])), [35, 32.5, 37.5]);
  });
  it('el techo es la que ya le costó', () => assert.equal(R.arranque('empieza', mov('Sentadilla goblet con mancuerna', [[8, 10, 2], [9, 8, 0]])).hasta, 9));
  it('lo que hay para corregir manda: no sube', () => {
    const a = R.arranque('empieza', mov('Prensa de piernas', [[35, 10, 2]], { visto: ['Levanta los talones'] }));
    assert.deepEqual([a.hasta, a.corregir], [35, ['Levanta los talones']]);
    assert.equal(R.arranque('empieza', mov('Prensa de piernas', [[35, 10, 2]], { visto: ['Bajó hasta paralelo'] })).hasta, 37.5);
  });
  it('si todas le costaron, un escalón menos', () => assert.deepEqual([R.arranque('empieza', mov('Prensa de piernas', [[30, 8, 0]])).con, R.arranque('empieza', mov('Prensa de piernas', [[30, 8, 0]])).leCosto], [27.5, true]));
  it('la misma serie que ya hizo no pierde kilos por el redondeo', () => assert.equal(R.arranque('entrena', mov('Sentadilla trasera con barra', [[80, 8, 2]])).con, 80));
  it('la que elige el profesional manda, y se sabe cuál daba', () => {
    const a = R.arranque('empieza', mov('Prensa de piernas', [[35, 10, 2]], { elegida: 30 }));
    assert.deepEqual([a.con, a.daba], [30, 35]);
  });
  it('salteado o sin series, nada', () => assert.deepEqual([R.arranque('empieza', mov('Prensa de piernas')), R.arranque('empieza', mov('Prensa de piernas', [[30, 10, 2]], { salteado: true }))], [null, null]));
});

describe('cómo queda en BE', () => {
  const sesion = (camino, movimientos) => ({ camino, equipo: 'gimnasio', movimientos, nota: ' Vino con poco sueño. ', empezo: '2026-12-28T12:00:00.000Z' });
  const deUno = sesion('entrena', [mov('Sentadilla trasera con barra', [[60, 10, 3], [80, 8, 2]], { visto: ['Bajó hasta paralelo'], nota: 'Zapatillas altas' }), mov('Plancha sobre antebrazos', [[0, 30, 2]]), mov('Prensa de piernas', [[60, 10, 2]], { salteado: true })]);
  it('una evaluación que BE acepta, con lo observado y con qué arranca', () => {
    const cuerpo = G.laEvaluacion(deUno, '2026-12-28T13:00:00.000Z');
    assert.ok(D.CrearEvaluacionDeEntrenamientoRequestSchema.safeParse(cuerpo).success);
    assert.deepEqual(limpio(cuerpo.assessment.entries.map((e) => [e.concept, e.value, e.unit, e.source])), [
      ['Sentadilla trasera con barra', '60 kg × 10, le quedaban 3 o más · 80 kg × 8, le quedaban 2. Se vio: bajó hasta paralelo. Zapatillas altas', null, 'OBSERVED'],
      ['Arranca con: Sentadilla trasera con barra', '80', 'kg', 'CALCULATED'],
      ['Plancha sobre antebrazos', '30 s, podía seguir', null, 'OBSERVED'],
      ['Arranca con: Plancha sobre antebrazos', '30', 's', 'CALCULATED'],
    ]);
    assert.deepEqual([cuerpo.occurredAt, cuerpo.professionalNotes], ['2026-12-28T12:00:00.000Z', 'Vino con poco sueño.']);
  });
  it('con todo al máximo sigue entrando', () => {
    const larga = mov('Sentadilla trasera con barra', Array.from({ length: 20 }, () => [142.5, 12, 3]), { nota: 'x'.repeat(200) });
    assert.ok(D.CrearEvaluacionDeEntrenamientoRequestSchema.safeParse(G.laEvaluacion(sesion('entrena', [larga]), '2026-12-28T13:00:00.000Z')).success);
  });
  it('el 1RM, solo con quien ya entrena y una vez por ejercicio', () => {
    const van = G.losUnoRM(deUno, '2026-12-28');
    assert.deepEqual(van.map((x) => [x.exerciseId, x.load.value, x.completedRepetitions, x.rir]), [['id-Sentadilla trasera con barra', 80, 8, 2]]);
    assert.ok(van.every((x) => D.SumarUnoRMRequestSchema.safeParse(x).success));
    assert.deepEqual(G.losUnoRM({ ...deUno, camino: 'empieza' }, '2026-12-28'), []);
  });
  it('sin series no hay nada que registrar', () => assert.equal(G.laEvaluacion(sesion('empieza', [mov('Prensa de piernas')]), '2026-12-28T13:00:00.000Z'), null));
  it('después se vuelve a leer, y vale la última', () => {
    const e = (dia, kg) => ({ occurredAt: `${dia}T12:00:00.000Z`, assessment: G.laEvaluacion(sesion('empieza', [mov('Prensa de piernas', [[kg, 10, 2]])]), dia).assessment });
    const van = G.arranquesGuardados([e('2026-12-20', 35), e('2026-10-01', 25)]);
    assert.deepEqual([...van.values()], [{ nombre: 'Prensa de piernas', con: '35', unidad: 'kg', ocurrio: '2026-12-20T12:00:00.000Z' }]);
  });
  it('con mancuernas, los kilos son los de cada una: se dice al guardar, al leer y en el plan', async () => {
    const { conEsosKilos } = await import('../src/app/nuevo/mesa/entrenamiento/series.ts');
    const conDos = sesion('entrena', [mov('Press de banca con mancuernas', [[12, 8, 2]])]);
    const { assessment, occurredAt } = G.laEvaluacion(conDos, '2026-12-28T13:00:00.000Z');
    assert.deepEqual([assessment.entries[0].value, assessment.entries[1].unit], ['Kilos de cada mancuerna: 12 kg × 8, le quedaban 2', 'kg cada una']);
    assert.match(G.losUnoRM(conDos, '2026-12-28')[0].note, /cada mancuerna/);
    const suyo = G.arranquesGuardados([{ occurredAt, assessment }]).get('Press de banca con mancuernas');
    assert.deepEqual(limpio(G.susKilos(suyo)), { value: 12, deCadaUna: true });
    assert.deepEqual([limpio(G.susKilos({ con: '35', unidad: 'kg' })), G.susKilos({ con: '30', unidad: 's' })], [{ value: 35, deCadaUna: false }, null]);
    const p = { intensity: null, loadBasis: null, sets: [{ setKind: 'WORKING', repetitions: { value: 8 } }] };
    assert.deepEqual([conEsosKilos(p, { value: 12, unit: 'kg' }, true).loadBasis, conEsosKilos(p, { value: 12, unit: 'kg' }).loadBasis], ['PER_IMPLEMENT', null]);
  });
  it('ningún texto usa palabras que BE no usa', () => {
    const textos = [...G.laEvaluacion(deUno, '').assessment.entries.flatMap((x) => [x.concept, x.value, x.methodStatement ?? '']), ...['empieza', 'entrena'].flatMap((c) => [[], [[60, 10, 3]], [[80, 8, 2]], [[80, 12, 2]], [[20, 5, 0]]].map((x) => Object.values(R.loQueSigue(c, mov('Sentadilla trasera con barra', x))).join(' ')))];
    for (const t of textos) assert.deepEqual(D.terminosProhibidosDeFuerzaEn(t), [], t);
  });
});
