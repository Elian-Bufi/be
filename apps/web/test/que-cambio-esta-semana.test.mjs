/**
 * «Qué cambió esta semana» en el Resumen de Nutrición: la aritmética de `que-cambio-esta-semana.ts`, con sus bordes, y el
 * montaje en el Resumen, leyendo el código.
 *
 * Bordes probados: sin datos, un solo día, días con subtotal y sin el dato, hoy (en curso) afuera, la mediana con un
 * extremo, lo indicado único, por rango, parcial y sin indicado, la comida diferente sin cantidades, el peso de la semana
 * (nunca uno posterior, solo medido, solo del área propia) y un registro de las 23:30 de Argentina, que es de su día civil
 * y no del día siguiente en UTC.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const dominio = await import('@be/domain');
const Q = await import('../src/app/pro/advisees/nutrition/que-cambio-esta-semana.ts');

const RAIZ = fileURLToPath(new URL('../src/app/pro/advisees/', import.meta.url));
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8');

const HOY = '2026-12-02';
const S = Q.semanasDelTablero(HOY);
const ZONA = 'America/Argentina/Buenos_Aires';

/** Un punto diario de API-PRJ-01. */
const punto = (date, value, quality = 'COMPLETE', extra = {}) => ({ pointId: `d:${date}`, date, dateEnd: null, at: null, value, quality, n: 1, segment: 's', corrected: false, partialBucket: date === HOY, dataClass: null, method: null, planVersionIds: [], coverage: null, missing: [], detail: [], sources: [], sourcesTruncated: false, ...extra });
const determinado = (date, value) => ({ date, state: 'DETERMINED', value, planVersionId: 'p1', dayTypeId: 'd1', dayType: 'Día A' });
const sinIndicado = (date, reason) => ({ date, state: 'UNDETERMINED', reason, planVersionId: 'p1', mealsWithSeveralOptions: reason === 'SEVERAL_OPTIONS' ? [{ meal: 'Almuerzo', options: 2 }] : [] });
/** El resultado de una métrica: lo registrado por día y lo indicado por día. */
const resultado = (metric, puntos, planeados = []) => ({ kind: 'NUTRITION_PRESCRIBED_VS_RECORDED', metric, recorded: { points: puntos }, prescribed: { planned: { days: planeados, meals: [] } } });
const metricas = (porMetrica) => new Map(Q.METRICAS_DEL_TABLERO.map((m) => [m, porMetrica[m] ?? null]));

/** Un día del contraste (API-NUT-17). `comidas`: [nombre, 'opcion' | 'diferente' | 'nada', executionId?]. */
const dia = (date, comidas, { planId = 'p1', hayDatos = true } = {}) => ({
  date,
  planId,
  dayTypeId: 'd1',
  dataState: hayDatos ? 'HAS_DATA' : 'NO_DATA',
  meals: comidas.map(([label, estado, x], k) => ({
    mealId: `m${k}`,
    label,
    state: estado === 'opcion' ? 'REGISTERED' : 'NO_DATA',
    registeredOptionId: estado === 'opcion' ? `o${k}` : null,
    executionId: estado === 'opcion' ? (x ?? `x-${date}-${k}`) : null,
    differentMealExecutionIds: estado === 'diferente' ? [x ?? `d-${date}-${k}`] : [],
    quantityDifferences: [],
  })),
  outsidePrescription: [],
});

/** Un registro (Ingesta de API-NUT-17). */
const ingesta = (executionId, localDate, occurredAt, { origin = 'PRESCRIBED', mealId = 'm0', observation = null, description = null } = {}) => ({
  executionId,
  planId: 'p1',
  adviseeId: 'a1',
  origin,
  mode: origin === 'PRESCRIBED' ? 'DISH_OPTIONS' : 'FREE_DESCRIPTION',
  occurredAt,
  recordedAt: occurredAt,
  localDate,
  timeZone: ZONA,
  dayTypeId: 'd1',
  mealId: origin === 'PRESCRIBED' ? mealId : null,
  optionId: origin === 'PRESCRIBED' ? 'o0' : null,
  consumedItems: [],
  observation,
  description,
  portionDescription: null,
  corrections: [],
  effectiveView: { kind: 'ORIGINAL' },
});

const prohibidos = (t) => dominio.terminosProhibidosEn(t);

test('Las dos semanas: de hoy menos 6 a hoy, y de hoy menos 13 a hoy menos 7', () => {
  assert.deepEqual(S, { hoy: HOY, esta: { desde: '2026-11-26', hasta: HOY }, anterior: { desde: '2026-11-19', hasta: '2026-11-25' } });
  assert.equal(Q.DIAS_DEL_TABLERO, 14);
});

test('Sin datos: nada se inventa, nada es cero', () => {
  const filas = Q.filasDeNutrientes(metricas({}), S);
  assert.deepEqual(
    filas.map((f) => f.metrica),
    ['ENERGY', 'PROTEIN', 'CARBOHYDRATE', 'FAT'],
  );
  for (const f of filas) {
    assert.deepEqual(f.esta, { mediana: null, diasCompletos: 0, diasConSubtotal: 0, diasSinValor: 0, dudosos: 0, indicado: { tipo: 'sin-indicado', motivo: null } });
    assert.deepEqual(Q.textoDeLaSemana(f.esta, f.metrica), { dato: '—', detalle: 'sin registros' });
    assert.deepEqual(Q.textoDelIndicado(f.esta.indicado, f.metrica), { dato: '—', detalle: 'sin plan en esos días' });
  }
  assert.deepEqual(Q.filasDeNutrientes(new Map(), S), [], 'sin métricas leídas, sin filas');
  assert.deepEqual(Q.comidasDelTablero([], S), { comidas: [], sinConocer: { esta: 0, anterior: 0 } });
  assert.deepEqual(Q.loQueConto([], [], { desde: S.anterior.desde, hasta: HOY }), { notas: [], mas: 0 });
  assert.equal(Q.hayRegistros([], [], { desde: S.anterior.desde, hasta: HOY }), false);
  assert.equal(Q.hayRegistros([dia('2026-11-30', [['Almuerzo', 'nada']], { hayDatos: false })], [], { desde: S.anterior.desde, hasta: HOY }), false, 'un día sin registros no es «hay registros»');
  assert.equal(Q.proteinaPorKilo(filas[1], [], S), null, 'sin peso, sin fila de g/kg');
});

test('Un solo día: la mediana es ese día, y lo dice', () => {
  const [energia] = Q.filasDeNutrientes(metricas({ ENERGY: resultado('ENERGY', [punto('2026-11-30', 1850)]) }), S);
  assert.equal(energia.esta.mediana, 1850);
  assert.equal(energia.esta.diasCompletos, 1);
  assert.deepEqual(Q.textoDeLaSemana(energia.esta, 'ENERGY'), { dato: '1.850 kcal', detalle: 'mediana de 1 día completo' });
  assert.deepEqual(Q.textoDeLaSemana(energia.anterior, 'ENERGY'), { dato: '—', detalle: 'sin registros' });
});

test('Subtotales, días sin el dato y hoy: no entran en la mediana, y se cuentan', () => {
  const puntos = [
    punto('2026-11-26', 2000),
    punto('2026-11-27', 2400),
    punto('2026-11-28', 1600),
    punto('2026-11-29', 5200), // un extremo: la mediana no se corre
    punto('2026-11-30', 900, 'PARTIAL'), // un subtotal: falta una comida o una cantidad
    punto('2026-12-01', null, 'UNKNOWN'), // registros sin el dato de este nutriente
    punto(HOY, 300), // hoy sigue en curso
  ];
  const [energia] = Q.filasDeNutrientes(metricas({ ENERGY: resultado('ENERGY', puntos) }), S);
  assert.equal(energia.esta.mediana, 2200, 'cuatro días completos: (2000 + 2400) / 2');
  assert.deepEqual([energia.esta.diasCompletos, energia.esta.diasConSubtotal, energia.esta.diasSinValor], [4, 1, 1]);
  assert.deepEqual(Q.textoDeLaSemana(energia.esta, 'ENERGY'), { dato: '2.200 kcal', detalle: 'mediana de 4 días completos · 1 día con subtotal, no entra · 1 día sin el dato' });
  // Solo subtotales: sin mediana, y se dice por qué.
  const [solo] = Q.filasDeNutrientes(metricas({ ENERGY: resultado('ENERGY', [punto('2026-11-20', 800, 'PARTIAL'), punto('2026-11-21', 700, 'PARTIAL')]) }), S);
  assert.deepEqual(Q.textoDeLaSemana(solo.anterior, 'ENERGY'), { dato: '—', detalle: 'ningún día completo · 2 días con subtotal, no entran' });
  // Los gramos, con su decimal.
  const [, proteinas] = Q.filasDeNutrientes(metricas({ PROTEIN: resultado('PROTEIN', [punto('2026-11-26', 92.4), punto('2026-11-27', 101)]) }), S);
  assert.equal(Q.textoDeLaSemana(proteinas.esta, 'PROTEIN').dato, '96,7 g');
});

test('Lo indicado: uno solo, de cuánto a cuánto, en parte de los días o por qué no hay; el de la semana anterior, si cambió', () => {
  const dias = (desde, n, f) => Array.from({ length: n }, (_, k) => f(dominio.sumarDias(desde, k)));
  const unico = Q.filasDeNutrientes(metricas({ ENERGY: resultado('ENERGY', [], dias('2026-11-19', 14, (d) => determinado(d, 2000))) }), S)[0];
  assert.deepEqual(unico.esta.indicado, { tipo: 'valor', desde: 2000, hasta: 2000, dias: 6, deDias: 6 }, 'hoy no cuenta: 6 días');
  assert.deepEqual(Q.textoDelIndicado(unico.esta.indicado, 'ENERGY'), { dato: '2.000 kcal por día', detalle: null });
  assert.equal(Q.cambioElIndicado(unico), false);
  const rango = Q.filasDeNutrientes(
    metricas({ ENERGY: resultado('ENERGY', [], [...dias('2026-11-19', 7, (d) => determinado(d, 1800)), ...dias('2026-11-26', 3, (d) => determinado(d, 1800)), ...dias('2026-11-29', 3, (d) => determinado(d, 2200))]) }),
    S,
  )[0];
  assert.deepEqual(Q.textoDelIndicado(rango.esta.indicado, 'ENERGY'), { dato: '1.800 a 2.200 kcal según el día', detalle: null });
  assert.equal(Q.cambioElIndicado(rango), true, 'la anterior era de 1.800 justo');
  const parcial = Q.filasDeNutrientes(metricas({ ENERGY: resultado('ENERGY', [], [determinado('2026-11-26', 2000), sinIndicado('2026-11-27', 'SEVERAL_OPTIONS')]) }), S)[0];
  assert.deepEqual(Q.textoDelIndicado(parcial.esta.indicado, 'ENERGY'), { dato: '2.000 kcal por día', detalle: 'en 1 de 2 días' });
  const ninguno = Q.filasDeNutrientes(metricas({ ENERGY: resultado('ENERGY', [], [sinIndicado('2026-11-26', 'SEVERAL_OPTIONS'), sinIndicado('2026-11-27', 'SEVERAL_OPTIONS'), sinIndicado('2026-11-28', 'NO_ACTIVE_PLAN')]) }), S)[0];
  assert.deepEqual(Q.textoDelIndicado(ninguno.esta.indicado, 'ENERGY'), { dato: '—', detalle: 'sin indicado: comidas con varias opciones' });
});

test('Cada comida del plan: con una opción del plan, con una comida diferente (sin cantidades) o nada; hoy no cuenta', () => {
  const contraste = [
    dia('2026-11-24', [['Desayuno', 'opcion'], ['Almuerzo', 'diferente', 'dif-1'], ['Cena', 'nada']]),
    dia('2026-11-26', [['Desayuno', 'opcion'], ['Almuerzo', 'opcion'], ['Cena', 'opcion']]),
    dia('2026-11-27', [['Desayuno', 'nada'], ['Almuerzo', 'diferente'], ['Cena', 'opcion']]),
    dia(HOY, [['Desayuno', 'opcion'], ['Almuerzo', 'nada'], ['Cena', 'nada']]), // en curso: no se cuenta
    dia('2026-11-28', [], { planId: 'p1' }), // varios días tipo, sin un registro que diga cuál
    dia('2026-11-20', [], { planId: null, hayDatos: false }), // sin plan: no hay nada que contar
  ];
  const { comidas, sinConocer } = Q.comidasDelTablero(contraste, S);
  assert.deepEqual(
    comidas.map((c) => c.nombre),
    ['Desayuno', 'Almuerzo', 'Cena'],
    'en el orden del plan',
  );
  const almuerzo = comidas[1];
  assert.deepEqual(almuerzo.esta, { dias: 2, conOpcion: 1, diferente: 1, sinRegistro: 0 });
  assert.deepEqual(almuerzo.anterior, { dias: 1, conOpcion: 0, diferente: 1, sinRegistro: 0 });
  assert.deepEqual(sinConocer, { esta: 1, anterior: 0 });
  assert.deepEqual(Q.textoDeLaComida(comidas[0].esta), { dato: '1 con una opción del plan · 1 sin registro', detalle: 'de 2 días' });
  assert.deepEqual(Q.textoDeLaComida(almuerzo.anterior), { dato: '1 comida diferente', detalle: 'de 1 día' });
  assert.deepEqual(Q.textoDeLaComida({ dias: 0, conOpcion: 0, diferente: 0, sinRegistro: 0 }), { dato: 'no indicada', detalle: null });
  // La misma comida en dos versiones del plan es el mismo renglón (por su nombre).
  const dos = Q.comidasDelTablero([dia('2026-11-24', [['Almuerzo ', 'opcion']]), dia('2026-11-30', [['Almuerzo', 'opcion']], { planId: 'p2' })], S);
  assert.equal(dos.comidas.length, 1);
});

test('Una cena de las 23:30 en Argentina es de su día civil: cuenta en la semana anterior, no en la del día siguiente en UTC', () => {
  // 25/11 a las 23:30 en Argentina son las 02:30 del 26/11 en UTC: el primer día de «esta semana» si se cortara en UTC.
  const cena = ingesta('cena-tarde', '2026-11-25', '2026-11-26T02:30:00.000Z', { mealId: 'm0', observation: 'Cené tarde, después del trabajo.' });
  assert.equal(dominio.fechaCivil(cena.occurredAt, ZONA), '2026-11-25');
  const contraste = [dia('2026-11-25', [['Cena', 'opcion', 'cena-tarde']])];
  const { comidas } = Q.comidasDelTablero(contraste, S);
  assert.deepEqual([comidas[0].anterior.conOpcion, comidas[0].esta.dias], [1, 0]);
  const { notas } = Q.loQueConto([cena], contraste, { desde: S.anterior.desde, hasta: HOY });
  assert.deepEqual(notas, [{ clave: 'cena-tarde', fecha: '2026-11-25', comida: 'Cena', tipo: 'nota', texto: 'Cené tarde, después del trabajo.' }]);
  const [energia] = Q.filasDeNutrientes(metricas({ ENERGY: resultado('ENERGY', [punto('2026-11-25', 2100)]) }), S);
  assert.deepEqual([energia.anterior.mediana, energia.esta.mediana], [2100, null]);
});

test('Lo que contó: las notas y lo que contó de una comida diferente, tal cual, de lo más nuevo a lo más viejo', () => {
  const contraste = [dia('2026-11-27', [['Almuerzo', 'diferente', 'dif-1']]), dia('2026-11-28', [['Desayuno', 'opcion']])];
  const ingestas = [
    ingesta('a', '2026-11-27', '2026-11-27T15:00:00.000Z', { origin: 'OUTSIDE_PRESCRIPTION', description: 'Empanadas en un cumpleaños, sin saber cuántas.' }),
    ingesta('dif-1', '2026-11-27', '2026-11-27T16:00:00.000Z', { origin: 'OUTSIDE_PRESCRIPTION', description: '  Milanesa con puré  ' }),
    ingesta('b', '2026-11-28', '2026-11-28T11:00:00.000Z', { observation: 'Sin hambre a la mañana.' }),
    ingesta('c', '2026-11-28', '2026-11-28T12:00:00.000Z', { observation: '   ' }), // vacía: no es una nota
    ingesta('d', '2026-11-29', '2026-11-29T12:00:00.000Z', { observation: 'Uno' }),
    ingesta('e', '2026-11-30', '2026-11-30T12:00:00.000Z', { observation: 'Dos' }),
    ingesta('f', '2026-11-10', '2026-11-10T12:00:00.000Z', { observation: 'Fuera del período' }),
  ];
  const { notas, mas } = Q.loQueConto(ingestas, contraste, { desde: S.anterior.desde, hasta: HOY });
  assert.deepEqual(
    notas.map((n) => n.clave),
    ['e', 'd', 'b', 'dif-1'],
  );
  assert.equal(mas, 1);
  assert.deepEqual(notas[3], { clave: 'dif-1', fecha: '2026-11-27', comida: 'Almuerzo', tipo: 'diferente', texto: 'Milanesa con puré' });
  assert.equal(notas[2].comida, 'Desayuno');
  assert.equal(Q.loQueConto(ingestas, contraste, { desde: S.anterior.desde, hasta: HOY }, 10).notas.at(-1).comida, null, 'una comida diferente sin comida del plan: no se le inventa una');
});

test('Los g/kg de proteína: el peso medido de la última toma hasta esa semana, nunca uno posterior; solo del área propia', () => {
  const cuerpo = (access, ultimo, anterior, clase = 'MEASURED') => ({
    access,
    latest: { evaluationId: 'e2', occurredAt: `${ultimo.fecha}T13:00:00.000Z`, registeredAt: `${ultimo.fecha}T13:00:00.000Z`, author: null, protocols: [], origins: [], context: null },
    previous: anterior ? { evaluationId: 'e1', occurredAt: `${anterior.fecha}T13:00:00.000Z`, registeredAt: `${anterior.fecha}T13:00:00.000Z`, author: null, protocols: [], origins: [], context: null } : null,
    metrics: [
      {
        metricCode: 'peso',
        latest: { value: ultimo.kg, unit: 'kg', dataClass: clase, methodName: null, protocolName: 'ISAK' },
        previous: anterior ? { value: anterior.kg, unit: 'kg', dataClass: 'MEASURED', methodName: null, protocolName: 'ISAK' } : null,
        change: null,
        notComparableBecause: [],
      },
    ],
  });
  const propia = cuerpo('OWN_AREA', { fecha: '2026-11-28', kg: 80 }, { fecha: '2026-11-01', kg: 82 });
  const pesos = Q.pesosDeLasTomas(propia, ZONA);
  assert.deepEqual(pesos, [
    { kg: 82, fecha: '2026-11-01' },
    { kg: 80, fecha: '2026-11-28' },
  ]);
  assert.deepEqual(Q.pesosDeLasTomas(cuerpo('SHARED_SUMMARY', { fecha: '2026-11-28', kg: 80 }, null), ZONA), [], 'lo compartido no entra en una cuenta');
  assert.deepEqual(Q.pesosDeLasTomas(cuerpo('OWN_AREA', { fecha: '2026-11-28', kg: 80 }, null, 'REPORTED'), ZONA), [], 'un peso informado no se usa');
  assert.deepEqual(Q.pesosDeLasTomas(null, ZONA), []);
  const [, proteinas] = Q.filasDeNutrientes(metricas({ PROTEIN: resultado('PROTEIN', [punto('2026-11-26', 120), punto('2026-11-20', 123)]) }), S);
  const porKilo = Q.proteinaPorKilo(proteinas, pesos, S);
  assert.deepEqual(porKilo.esta, { valor: 1.5, peso: { kg: 80, fecha: '2026-11-28' } });
  assert.deepEqual(porKilo.anterior, { valor: 1.5, peso: { kg: 82, fecha: '2026-11-01' } }, 'la semana anterior usa la toma del 1/11, no la del 28/11');
  const diaYMes = (f) => f.split('-').reverse().slice(0, 2).map(Number).join('/');
  assert.deepEqual(Q.textoDeLaProteinaPorKilo(porKilo.esta, diaYMes), { dato: '1,5 g/kg', detalle: 'con 80 kg del 28/11' });
  const soloLaUltima = Q.proteinaPorKilo(proteinas, [{ kg: 80, fecha: '2026-11-28' }], S);
  assert.deepEqual(Q.textoDeLaProteinaPorKilo(soloLaUltima.anterior, diaYMes), { dato: '—', detalle: 'sin una toma de peso hasta esa semana' });
});

test('Ningún texto califica: sin «cumplimiento», «adherencia», «%» ni juicios (también los armados)', () => {
  const C = Q.COPY_QUE_CAMBIO_EN_NUTRICION;
  const textos = Object.values(C).flatMap((v) => (typeof v === 'function' ? [v(1), v(3), v('2.000 kcal por día')] : [v]));
  const [energia] = Q.filasDeNutrientes(metricas({ ENERGY: resultado('ENERGY', [punto('2026-11-26', 2000), punto('2026-11-27', 900, 'PARTIAL')], [sinIndicado('2026-11-26', 'SEVERAL_OPTIONS')]) }), S);
  textos.push(...Object.values(Q.textoDeLaSemana(energia.esta, 'ENERGY')), Q.textoDelIndicado(energia.esta.indicado, 'ENERGY').detalle);
  textos.push(Q.textoDeLaComida({ dias: 3, conOpcion: 1, diferente: 1, sinRegistro: 1 }).dato);
  for (const t of textos) assert.deepEqual(prohibidos(String(t)), [], String(t));
  assert.doesNotMatch(textos.join(' ').toLowerCase(), /cumpl|adheren|incumpl|bien|mal\b|mejor|peor|logr/);
  // La guardia ve lo que tiene que ver (mutación).
  assert.deepEqual(prohibidos('Cumplimiento del plan: 80 %'), ['cumplimiento', '%']);
});

test('El montaje: el Resumen lee el contexto de los 14 días, el peso sale de «Última toma» y el tablero tiene su ancla y sus tablas con caption', () => {
  const resumen = leer('nutrition/resumen.tsx');
  assert.match(resumen, /api\.contextoDeRevision\(token, asesoradoId, \{ periodStart: semanas\.anterior\.desde, periodEnd: semanas\.hoy \}\)/);
  assert.match(resumen, /<QueCambioEstaSemana contexto=\{contexto\} semanas=\{semanas\} cuerpo=\{cuerpo\}/);
  const tablero = leer('nutrition/tablero-de-nutricion.tsx');
  assert.match(tablero, /data-recorrido="que-cambio-esta-semana"/);
  assert.equal((tablero.match(/<caption/g) ?? []).length, 2, 'las dos tablas, con caption');
  // Una sola lectura más (API-PRJ-01), por métrica; ninguna otra.
  assert.deepEqual([...new Set([...tablero.matchAll(/api\.(\w+)\(/g)].map((m) => m[1]))], []);
  assert.match(tablero, /leerMetricaNutricional\(lectura, m, desde, hasta\)/);
  assert.match(leer('anthropometry/ultima-toma-en-resumen.tsx'), /alLeer\?\.\(lectura\.tipo === 'listo' \? lectura\.datos : null\)/);
  // El recorrido: el paso nuevo, dentro del tope de 7.
  const pasos = dominio.RECORRIDO_DEL_RESUMEN_DE_NUTRICION.pasos;
  assert.ok(pasos.length <= 7);
  assert.deepEqual(pasos.find((p) => p.id === 'que-cambio').anclas, ['que-cambio-esta-semana']);
});
