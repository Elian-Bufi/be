/**
 * La bitácora de una persona (`app/nuevo/personas/ficha/revisiones/decisiones.ts`): qué cuenta como una decisión, hasta cuándo se mira
 * lo que vino después y cómo se dice. Nada se deduce por las fechas ni se afirma que algo pasó por una decisión.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { COMIDAS, conRevisiones, ENTRENAMIENTO, HOY, id, OBJETIVOS, PLANES, RIGIO, RIGIO_EN_ENTRENAMIENTO, U, unaRevision } from './muestra-de-revisiones.mjs';

const B = await import('../src/app/nuevo/personas/ficha/revisiones/decisiones.ts');
const D = await import('../../../packages/domain/dist/index.js');

const DE_COMIDAS = B.lasDeUnArea(COMIDAS, RIGIO);
const TODAS = B.lasDecisiones([DE_COMIDAS, B.lasDeUnArea(ENTRENAMIENTO, RIGIO_EN_ENTRENAMIENTO)]);
const [COMIENZO, CAMBIO, IGUAL, SIN_APLICAR] = DE_COMIDAS;
const enLinea = (...pares) => pares.map(([dia, valor]) => ({ dia, valor, tramo: 'a' }));
const SENTADILLA = { clave: `e:${id(9)}`, exerciseId: id(9), nombre: 'Sentadilla trasera', sesiones: 30, unidad: 'kg' };
const NADA_LEIDO = { kcal: null, peso: null, sesiones: null, carga: null };

test('una revisión y lo que dejó son una sola decisión; lo que no salió de una revisión también está', () => {
  assert.deepEqual(DE_COMIDAS.map((d) => [d.dia, d.que, d.titulo]), [
    ['2026-01-10', 'comienzo', `Empezar con 2.050${U}kcal por día`],
    ['2026-05-16', 'cambio', `De 2.050 a 1.600${U}kcal por día`],
    ['2026-08-08', 'igual', 'Mantener'],
    ['2026-12-14', 'sin-aplicar', 'Ajustar'],
  ]);
  assert.equal(COMIENZO.revision, null);
  assert.equal(COMIENZO.plan.planId, id(221), 'el plan que salió con ese objetivo es la misma decisión');
  assert.deepEqual([CAMBIO.revision.id, CAMBIO.plan.planId, CAMBIO.objetivo.antes.kcal], [id(401), id(222), 2050]);
  assert.equal(DE_COMIDAS.some((d) => d.plan?.planId === id(223)), false, 'un borrador suelto todavía no es una decisión tomada');
});

test('las dos áreas van juntas en el tiempo y se numeran solo las que cambiaron algo', () => {
  assert.deepEqual(TODAS.map((d) => [d.area, d.que]), [
    ['nutricion', 'comienzo'],
    ['entrenamiento', 'comienzo'],
    ['nutricion', 'cambio'],
    ['entrenamiento', 'igual'],
    ['nutricion', 'igual'],
    ['nutricion', 'sin-aplicar'],
  ]);
  const numeros = B.numerosDe(TODAS);
  assert.deepEqual(TODAS.map((d) => numeros.get(d.id) ?? null), [1, 2, 3, null, null, null]);
});

test('lo de después va desde que rigió hasta el día antes de la que siguió cambiando algo', () => {
  assert.deepEqual([COMIENZO.desde, COMIENZO.hasta], ['2026-01-10', '2026-05-16']);
  assert.deepEqual([CAMBIO.desde, CAMBIO.hasta], ['2026-05-17', null], 'rige desde que se activó el plan, y seguir igual no la termina');
  assert.deepEqual([IGUAL.desde, IGUAL.hasta], ['2026-08-08', null]);
  assert.deepEqual([SIN_APLICAR.desde, B.suTramo(SIN_APLICAR, HOY)], [null, null], 'sin aplicar, todavía no pasó nada');
  assert.deepEqual(B.suTramo(CAMBIO, HOY), { desde: '2026-05-17', hasta: HOY });
  assert.equal(B.cuantoDuro(COMIENZO, HOY), `4${U}meses, hasta la que siguió`);
  assert.equal(B.cuantoDuro(CAMBIO, HOY), `7${U}meses, hasta hoy`);
});

test('un plan que se activó sin una revisión es una decisión, y el que dejó un borrador todavía no rige', () => {
  const suelto = { ...PLANES[1], planId: id(224), numero: 3, dia: '2026-10-01', activatedAt: '2026-10-01T15:00:00.000Z', predecessorPlanId: id(222) };
  const conSuelto = B.lasDeUnArea(COMIDAS, { planes: [suelto, ...PLANES], objetivos: OBJETIVOS });
  assert.equal(conSuelto.find((d) => d.id === id(224)).titulo, 'Pasar a la versión 3 del plan');
  const { appliedAt, ...aplicada } = unaRevision(404, '2026-11-02', ['2026-10-01', '2026-11-01']).application;
  const dejoUnBorrador = unaRevision(404, '2026-11-02', ['2026-10-01', '2026-11-01'], { result: 'ADJUST', application: { appliedAt, ...aplicada, createdPlanId: id(223) } });
  const d = B.lasDeUnArea(conRevisiones('nutricion', [dejoUnBorrador]), RIGIO).find((x) => x.id === id(404));
  assert.deepEqual([d.que, d.titulo, d.desde], ['cambio', 'Preparar una versión nueva del plan', null]);
  assert.deepEqual(B.comoSiguio(d, NADA_LEIDO, HOY), ['La versión del plan que dejó sigue en borrador: todavía no rige.']);
});

test('si no se pudieron leer las versiones, las revisiones igual están y no se inventa qué dejaron', () => {
  const sin = B.lasDeUnArea(COMIDAS, null);
  assert.deepEqual(sin.map((d) => [d.que, d.titulo]), [
    ['cambio', 'Cambiar objetivo'],
    ['igual', 'Mantener'],
    ['sin-aplicar', 'Ajustar'],
  ]);
  assert.ok(sin.every((d) => d.objetivo === null && d.plan === null));
});

test('el mismo total con otro reparto se dice, y en Entrenamiento el comienzo es el del plan', () => {
  const mismas = OBJETIVOS.map((o) => (o.id === id(212) ? { ...o, kcal: 2050 } : o));
  assert.equal(B.lasDeUnArea(COMIDAS, { planes: PLANES, objetivos: mismas })[1].titulo, `Otro reparto, con las mismas 2.050${U}kcal`);
  assert.equal(TODAS[1].titulo, 'Empezar el plan de entrenamiento');
});

test('cuánto cambió parte de la última medida de antes y no arrastra decimales', () => {
  const tramo = { desde: '2026-05-17', hasta: '2026-08-08' };
  assert.equal(B.cuantoCambio(enLinea(['2026-05-10', 66.2], ['2026-06-20', 65], ['2026-08-01', 64.1]), tramo, 'kg'), `−2,1${U}kg`);
  assert.equal(B.cuantoCambio(enLinea(['2026-05-10', 40], ['2026-06-20', 45]), tramo, 'kg'), `+5${U}kg`);
  assert.equal(B.cuantoCambio(enLinea(['2026-05-10', 40], ['2026-06-20', 40]), tramo, 'kg'), 'igual');
  assert.equal(B.cuantoCambio(enLinea(['2026-05-10', 40], ['2026-09-20', 45]), tramo, 'kg'), null, 'si no se volvió a medir no se dice nada');
});

test('cómo siguió compara con el objetivo que dejó, y no con el de la que vino después', () => {
  const punto = (date, value) => ({ date, value, quality: 'COMPLETE', partialBucket: false, coverage: { planMeals: { daysKnown: 1 } } });
  const puntos = Array.from({ length: 5 }, (_, i) => punto(D.sumarDias('2026-02-02', i), 1980));
  // El escalón del que siguió empieza el mismo día en que termina éste.
  const kcal = { puntos, objetivo: [{ desde: '2026-01-10', hasta: '2026-05-16', valor: 2050 }, { desde: '2026-05-16', hasta: null, valor: 1600 }] };
  const peso = enLinea(['2026-01-10', 70], ['2026-05-10', 66.7]);
  assert.deepEqual(B.comoSiguio(COMIENZO, { ...NADA_LEIDO, kcal, peso }, HOY), ['Registró comidas 5 de 127 días.', `De media, 1.980${U}kcal por día; el objetivo, 2.050.`, `El peso pasó de 70 a 66,7${U}kg.`]);
  assert.match(B.comoSiguio(IGUAL, { ...NADA_LEIDO, kcal: { ...kcal, puntos: puntos.map((p) => ({ ...p, date: p.date.replace('-02-', '-09-') })) } }, HOY)[1], /el objetivo, 1\.600\./, 'la que siguió igual, con el que regía');
});

test('lo que no se leyó no se dice; lo que se leyó y no hay, sí', () => {
  assert.deepEqual(B.comoSiguio(CAMBIO, NADA_LEIDO, HOY), []);
  assert.deepEqual(B.comoSiguio(CAMBIO, { ...NADA_LEIDO, kcal: { puntos: [], objetivo: [] }, peso: [] }, HOY), ['No hay comidas registradas en ese tiempo.', 'Sin una toma en ese tiempo.']);
  assert.deepEqual(B.comoSiguio(SIN_APLICAR, NADA_LEIDO, HOY), ['Todavía no cambió nada: falta aplicarla.']);
});

test('en Entrenamiento, las sesiones y la carga; la que se dice abajo es la misma cuenta que la del dibujo', () => {
  const [, comienzo] = TODAS;
  const puntos = enLinea(['2026-01-05', 37.5], ['2026-02-10', 42.5], ['2026-06-20', 45]);
  const sesiones = [{ dia: '2026-02-01', hecha: true }, { dia: '2026-02-03', hecha: false }];
  assert.deepEqual(B.comoSiguio(comienzo, { ...NADA_LEIDO, sesiones, carga: { puntos, ejercicio: SENTADILLA } }, HOY), ['Hizo 1 sesión y anotó 1 como no realizada.', `Sentadilla trasera, primera serie: de 37,5 a 45${U}kg.`]);
  assert.equal(B.cuantoCambio(puntos, B.suTramo(comienzo, HOY), 'kg'), `+7,5${U}kg`);
  assert.equal(B.comoSiguio(comienzo, { ...NADA_LEIDO, carga: { puntos: [], ejercicio: SENTADILLA } }, HOY)[0], 'No hay carga anotada de sentadilla trasera.');
});

test('el porqué se dice una vez, y lo que no se escribió no se completa', () => {
  assert.deepEqual(B.porQueDe(CAMBIO), ['Más corto.', 'Sobra margen.']);
  assert.deepEqual(B.porQueDe({ objetivo: { version: { porQue: 'Lo mismo.' } }, revision: { porQue: 'Lo mismo.' } }), ['Lo mismo.']);
  assert.deepEqual(B.porQueDe({ objetivo: null, revision: null }), []);
});

test('la frase cuenta las que cambiaron algo y dice las dos medidas como hechos', () => {
  const tramo = { desde: '2025-12-20', hasta: HOY };
  const dice = (...a) => Object.values(B.laFrase(...a)).join('');
  const peso = enLinea(['2026-01-10', 70], ['2026-12-10', 63.5]);
  const carga = { puntos: enLinea(['2026-01-10', 40], ['2026-12-10', 50]), ejercicio: SENTADILLA };
  assert.equal(dice(6, tramo, peso, carga), `Un año y 6 decisiones. El peso pasó de 70 a 63,5${U}kg; sentadilla trasera, de 40 a 50${U}kg.`);
  assert.equal(dice(1, tramo, null, carga), `Un año y una decisión. Sentadilla trasera pasó de 40 a 50${U}kg.`);
  assert.equal(dice(0, tramo, null, null), 'Un año y ninguna decisión que cambiara algo.');
});

test('una marca del dibujo se dice entera a quien no lo ve', () => {
  assert.equal(B.decisionEnPalabras(CAMBIO, 3, HOY), `Decisión 3, 16${U}may: De 2.050 a 1.600${U}kcal por día`);
  assert.equal(B.decisionEnPalabras(SIN_APLICAR, null, HOY), `14${U}dic: Ajustar, sin aplicar`);
});
