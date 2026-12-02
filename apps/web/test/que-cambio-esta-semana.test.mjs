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
import { register } from 'node:module';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// La media es la de los gráficos (`por-semana.ts`), que importa sin extensión (como pide el website): el gancho prueba con `.ts`.
const gancho = `export async function resolve(especificador, contexto, siguiente) {
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const dominio = await import('@be/domain');
const Q = await import('../src/app/pro/advisees/nutrition/que-cambio-esta-semana.ts');
const G12 = await import('../src/app/pro/advisees/graficos/nutricion/por-semana.ts');

const RAIZ = fileURLToPath(new URL('../src/app/pro/advisees/', import.meta.url));
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8');

const HOY = '2026-12-02';
const S = Q.semanasDelTablero(HOY);
const ZONA = 'America/Argentina/Buenos_Aires';

/** Un punto diario de API-PRJ-01, con las comidas del plan conocidas (un día de un plan de un solo día tipo). */
const punto = (date, value, quality = 'COMPLETE', extra = {}) => ({
  pointId: `d:${date}`,
  date,
  dateEnd: null,
  at: null,
  value,
  quality,
  n: 1,
  segment: 's',
  corrected: false,
  partialBucket: date === HOY,
  dataClass: null,
  method: null,
  planVersionIds: [],
  coverage: { planMeals: { daysKnown: 1, daysUndetermined: [] } },
  missing: [],
  detail: [],
  sources: [],
  sourcesTruncated: false,
  ...extra,
});
/** Un subtotal: le falta una cantidad, o una comida del plan sin registro. */
const sinCantidades = (date, value) => punto(date, value, 'PARTIAL', { missing: [{ reason: 'SIN_CANTIDADES', count: 1 }] });
const conComidaSinRegistro = (date, value) => punto(date, value, 'PARTIAL', { missing: [{ reason: 'COMIDA_DEL_PLAN_SIN_REGISTRO', count: 1 }] });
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
    assert.equal(f.esta.media.valor, null);
    assert.deepEqual([f.esta.media.dias, f.esta.media.sinRegistro, f.anterior.media.dias, f.anterior.media.sinRegistro], [6, 6, 7, 7], 'hoy no cuenta: 6 días cerrados y 7');
    assert.deepEqual(f.esta.indicado, { tipo: 'sin-indicado', motivo: null });
    assert.deepEqual(Q.textoDeLaSemana(f.esta, f.metrica), { dato: 'Sin registros', media: false, conCuantos: 'ningún día con registros: no es un cero', deCuantos: 'de 6 días cerrados (hoy sigue en curso)' });
    assert.deepEqual(Q.textoDelIndicado(f.esta.indicado, f.metrica), { dato: '—', detalle: 'sin plan en esos días' });
  }
  assert.equal(Q.hayIndicadoEnLaTabla(filas), false);
  assert.equal(Q.porQueNoHayIndicado(filas, true), 'Sin «Indicado en el plan» al lado: en estos 14 días no regía un plan.');
  assert.deepEqual(Q.filasDeNutrientes(new Map(), S), [], 'sin métricas leídas, sin filas');
  assert.deepEqual(Q.comidasDelTablero([], S), { comidas: [], sinConocer: { esta: 0, anterior: 0 } });
  assert.deepEqual(Q.loQueConto([], [], { desde: S.anterior.desde, hasta: HOY }), { notas: [], mas: 0 });
  assert.equal(Q.hayRegistros([], [], { desde: S.anterior.desde, hasta: HOY }), false);
  assert.equal(Q.hayRegistros([dia('2026-11-30', [['Almuerzo', 'nada']], { hayDatos: false })], [], { desde: S.anterior.desde, hasta: HOY }), false, 'un día sin registros no es «hay registros»');
  assert.equal(Q.proteinaPorKilo(filas[1], [], S), null, 'sin peso, sin fila de g/kg');
});

test('Con menos de 4 días sin faltantes no hay cifra: se dice cuántos hay y que hacen falta 4, nunca un número suelto', () => {
  const [energia] = Q.filasDeNutrientes(metricas({ ENERGY: resultado('ENERGY', [punto('2026-11-30', 1850)]) }), S);
  assert.equal(energia.esta.media.valor, null);
  assert.deepEqual(Q.textoDeLaSemana(energia.esta, 'ENERGY'), {
    dato: 'Sin media',
    media: false,
    conCuantos: '1 día sin faltantes: hacen falta 4',
    deCuantos: 'de 6 días cerrados (hoy sigue en curso); quedan afuera 5 sin registro',
  });
  assert.deepEqual(Q.textoDeLaSemana(energia.anterior, 'ENERGY').dato, 'Sin registros');
});

test('La muestra del tutor: 2 días sin faltantes, 2 subtotales y 2 sin registro no dan cifra; 5 sin faltantes y 2 subtotales, sí; los días suman', () => {
  const puntos = [
    // Los 7 anteriores: 5 completos y 2 con una comida del plan sin registro.
    punto('2026-11-19', 1700),
    punto('2026-11-20', 1800),
    conComidaSinRegistro('2026-11-21', 900),
    punto('2026-11-22', 1600),
    punto('2026-11-23', 1900),
    conComidaSinRegistro('2026-11-24', 1100),
    punto('2026-11-25', 1640),
    // Los últimos 7: 2 completos, 2 con cantidades faltantes, 2 sin registro y hoy.
    punto('2026-11-26', 1950),
    sinCantidades('2026-11-27', 1200),
    punto('2026-11-29', 2072),
    sinCantidades('2026-11-30', 442),
    punto(HOY, 300),
  ];
  const [energia] = Q.filasDeNutrientes(metricas({ ENERGY: resultado('ENERGY', puntos) }), S);
  const m = energia.esta.media;
  assert.equal(m.valor, null, 'dos días completos: no alcanza');
  assert.equal(m.incluidos + m.conCantidadesFaltantes + m.conComidasSinRegistro + m.sinRegistro + m.dudosos, m.dias, 'los días suman');
  assert.deepEqual(Q.textoDeLaSemana(energia.esta, 'ENERGY'), {
    dato: 'Sin media',
    media: false,
    conCuantos: '2 días sin faltantes: hacen falta 4',
    deCuantos: 'de 6 días cerrados (hoy sigue en curso); quedan afuera 2 con cantidades faltantes y 2 sin registro',
  });
  assert.deepEqual(Q.textoDeLaSemana(energia.anterior, 'ENERGY'), {
    dato: '1.728 kcal',
    media: true,
    conCuantos: 'media de 5 días sin faltantes',
    deCuantos: 'de 7 días; quedan afuera 2 con comidas del plan sin registro',
  });
  // Una sola cifra: la del tablero es `mediaDelTramo`, la misma función que hace cada semana de GR-12 (de lunes a domingo).
  assert.deepEqual(energia.anterior.media, G12.mediaDelTramo(puntos, 'ENERGY', S.anterior.desde, S.anterior.hasta, HOY));
  const [semana] = G12.mediasDeLasSemanas(puntos, 'ENERGY', '2026-11-23', '2026-11-29', HOY);
  const lunesADomingo = G12.mediaDelTramo(puntos, 'ENERGY', '2026-11-23', '2026-11-29', HOY);
  assert.deepEqual([semana.valor, semana.incluidos, semana.texto], [lunesADomingo.valor, lunesADomingo.incluidos, lunesADomingo.texto]);
  assert.equal(semana.valor, (1900 + 1640 + 1950 + 2072) / 4);
  // Los gramos, con su decimal, y una semana entera.
  const dias = (desde, n, v) => Array.from({ length: n }, (_, k) => punto(dominio.sumarDias(desde, k), v + k));
  const [, proteinas] = Q.filasDeNutrientes(metricas({ PROTEIN: resultado('PROTEIN', dias('2026-11-19', 7, 92.4)) }), S);
  assert.deepEqual(Q.textoDeLaSemana(proteinas.anterior, 'PROTEIN'), { dato: '95,4 g', media: true, conCuantos: 'media de 7 días sin faltantes', deCuantos: 'de 7 días: entran todos' });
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

test('Varias opciones por comida: el rango indicado del día si el plan lo tiene; si ninguna fila tiene nada, la columna no va y una línea dice por qué', () => {
  const dias = (desde, n) => Array.from({ length: n }, (_, k) => sinIndicado(dominio.sumarDias(desde, k), 'SEVERAL_OPTIONS'));
  const planeados = dias('2026-11-19', 14);
  const todas = metricas({ ENERGY: resultado('ENERGY', [], planeados), PROTEIN: resultado('PROTEIN', [], planeados), CARBOHYDRATE: resultado('CARBOHYDRATE', [], planeados), FAT: resultado('FAT', [], planeados) });
  assert.deepEqual(Q.versionesSinIndicado(todas, S), ['p1'], 'se leen los rangos de la versión de esos días, una vez');
  // Sin rangos: la columna no va, y la línea lo dice en palabras de profesional.
  const sinRangos = Q.filasDeNutrientes(todas, S);
  assert.equal(Q.hayIndicadoEnLaTabla(sinRangos), false);
  assert.equal(
    Q.porQueNoHayIndicado(sinRangos, true),
    'Sin «Indicado en el plan» al lado: las comidas del plan tienen varias opciones, y lo que suma el día depende de la que se elija en cada una; BE no elige entre ellas ni las suma. El plan tampoco tiene un rango indicado del día. Lo de cada opción está en «Plan».',
  );
  // Si los rangos no se pudieron leer, no se dice que no haya.
  assert.doesNotMatch(Q.porQueNoHayIndicado(sinRangos, false), /tampoco/);
  // Con el rango del día de proteínas (API-PLN-02), esa fila lo muestra; la energía, por qué no tiene.
  const macro = (min, max) => ({ unit: 'g', perKg: null, grams: { min, max } });
  const rangos = (dayTypes) => new Map([['p1', { planId: 'p1', state: 'ACTIVATED', revision: 1, bodyWeight: null, bodyWeightWithheld: false, anthropometry: { enabled: false, latestWeight: null, usedMeasurement: null }, dayTypes }]]);
  const conRango = Q.filasDeNutrientes(todas, S, rangos([{ dayTypeId: 'd1', day: { protein: macro(120, 140), fat: macro(null, 70) }, meals: [] }]));
  assert.equal(Q.hayIndicadoEnLaTabla(conRango), true);
  const [energia, proteinas, carbohidratos, grasas] = conRango;
  assert.deepEqual(Q.textoDelIndicado(proteinas.esta.indicado, 'PROTEIN'), { dato: '120 a 140 g por día', detalle: 'rango indicado del día' });
  assert.deepEqual(Q.textoDelIndicado(grasas.esta.indicado, 'FAT'), { dato: 'hasta 70 g por día', detalle: 'rango indicado del día' });
  assert.deepEqual(Q.textoDelIndicado(carbohidratos.esta.indicado, 'CARBOHYDRATE').dato, '—');
  assert.deepEqual(Q.textoDelIndicado(energia.esta.indicado, 'ENERGY'), { dato: '—', detalle: 'sin indicado: comidas con varias opciones' });
  assert.equal(Q.cambioElIndicado(proteinas), false);
  // Dos días tipo con rangos distintos (y uno sin): de su mínimo a su máximo, y se dice.
  const dos = Q.filasDeNutrientes(todas, S, rangos([{ dayTypeId: 'd1', day: { protein: macro(110, 130) }, meals: [] }, { dayTypeId: 'd2', day: { protein: macro(120, 150) }, meals: [] }, { dayTypeId: 'd3', day: null, meals: [] }]));
  assert.deepEqual(Q.textoDelIndicado(dos[1].esta.indicado, 'PROTEIN'), { dato: '110 a 150 g por día', detalle: 'rango indicado del día, según el día tipo, no en todos los días tipo' });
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
  // En la semana de hoy, los días son los cerrados y se dice, con las mismas palabras que los nutrientes.
  assert.deepEqual(Q.textoDeLaComida(comidas[0].esta, true), { dato: '1 con una opción del plan · 1 sin registro', detalle: 'de 2 días cerrados (hoy sigue en curso)' });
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
  assert.deepEqual([energia.anterior.media.incluidos, energia.esta.media.incluidos], [1, 0]);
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
  const cuatro = (desde, v) => Array.from({ length: 4 }, (_, k) => punto(dominio.sumarDias(desde, k), v));
  const [, proteinas] = Q.filasDeNutrientes(metricas({ PROTEIN: resultado('PROTEIN', [...cuatro('2026-11-26', 120), ...cuatro('2026-11-19', 123)]) }), S);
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
  const aplanar = (v) => (typeof v === 'function' ? [v(1), v(3), v('2.000 kcal por día')] : typeof v === 'object' ? Object.values(v).flatMap(aplanar) : [v]);
  const textos = Object.values(C).flatMap(aplanar);
  const [energia] = Q.filasDeNutrientes(metricas({ ENERGY: resultado('ENERGY', [punto('2026-11-26', 2000), sinCantidades('2026-11-27', 900)], [sinIndicado('2026-11-26', 'SEVERAL_OPTIONS')]) }), S);
  textos.push(...Object.values(Q.textoDeLaSemana(energia.esta, 'ENERGY')), Q.textoDelIndicado(energia.esta.indicado, 'ENERGY').detalle, Q.porQueNoHayIndicado([energia], true));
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
  // Una lectura más (API-PRJ-01), por métrica, y los rangos indicados (API-PLN-02) solo de las versiones sin una cifra del día.
  assert.deepEqual([...new Set([...tablero.matchAll(/api\.(\w+)\(/g)].map((m) => m[1]))], ['rangosDelPlan']);
  assert.match(tablero, /leerMetricaNutricional\(lectura, m, desde, hasta\)/);
  assert.match(tablero, /const versiones = versionesSinIndicado\(metricas, semanas\);/);
  // Sin nada indicado, la columna no va: el encabezado y las celdas, con la misma condición; la línea va debajo.
  assert.equal((tablero.match(/\{conIndicado \? \(?\s*<t[hd]/g) ?? []).length, 3, 'encabezado, fila de nutriente y fila de g/kg');
  assert.match(tablero, /\{porQueNoHayIndicado\(filas, rangosLeidos\)\}/);
  // Una sola cifra para la misma semana: el Objetivo y el tablero usan la misma media, las mismas palabras y el mismo método.
  const objetivo = leer('nutrition/lo-registrado-frente-al-objetivo.tsx');
  assert.match(objetivo, /cifraDelTramo\(mediaDelTramo\(estado\.serie\?\.points \?\? \[\], 'ENERGY', rango\.desde, rango\.hasta, rango\.hoy\), 'ENERGY'\)/);
  assert.match(objetivo, /\{METODO_DE_LOS_ULTIMOS_7_DIAS\}/);
  assert.match(tablero, /<p className="nota tablero-por-ejercicio__pie" data-metodo-de-la-media>\s*\{C\.metodo\}/);
  assert.equal(Q.COPY_QUE_CAMBIO_EN_NUTRICION.metodo, G12.METODO_DE_LOS_ULTIMOS_7_DIAS);
  assert.doesNotMatch(objetivo, /resumirPeriodo|mediana/);
  assert.doesNotMatch(leer('nutrition/que-cambio-esta-semana.ts'), /export function mediana/);
  assert.match(leer('anthropometry/ultima-toma-en-resumen.tsx'), /alLeer\?\.\(lectura\.tipo === 'listo' \? lectura\.datos : null\)/);
  // El recorrido: el paso nuevo, dentro del tope de 7.
  const pasos = dominio.RECORRIDO_DEL_RESUMEN_DE_NUTRICION.pasos;
  assert.ok(pasos.length <= 7);
  assert.deepEqual(pasos.find((p) => p.id === 'que-cambio').anclas, ['que-cambio-esta-semana']);
});
