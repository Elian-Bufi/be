/**
 * La Vista general de la ficha (rediseño del 2026-12-03) · las cuentas de las tres tarjetas (`vista-general-de-la-ficha.ts`):
 * el eje común de semanas, el reparto de los macros, los grupos de zonas, las semanas de Entrenamiento con el estado de
 * cada día, el ritmo de las tomas y la escala de las mancuernas. Un faltante no es un cero y ningún «%» va sin su base.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  composicionDeLosMacros,
  diasConRegistrosDesde,
  diasDeLaAgendaEnPalabras,
  ejeDeLasSemanas,
  escalaDeLaMancuerna,
  gruposDeLasZonas,
  losDeMasSesiones,
  mediaDeLosDias,
  parteDelTotal,
  periodoEnSemanas,
  rangoDeLosDias,
  ritmoDeLasTomas,
  semanaDelEje,
  semanasDeEntrenamiento,
  ultimaDeCadaSemana,
  type DiaDeNutricion,
} from './vista-general-de-la-ficha';

test('el eje común: doce semanas cerradas y la actual, de lunes a domingo, con la de hoy en curso', () => {
  const p = periodoEnSemanas(12, '2026-12-02');
  assert.deepEqual(p, { desde: '2026-09-07', hasta: '2026-12-02' });
  const eje = ejeDeLasSemanas(p.desde, p.hasta, '2026-12-02');
  assert.equal(eje.semanas.length, 13);
  assert.deepEqual([eje.semanas[0]!.lunes, eje.semanas[0]!.domingo], ['2026-09-07', '2026-09-13']);
  assert.equal(eje.semanas[12]!.lunes, '2026-11-30');
  assert.deepEqual(
    eje.semanas.filter((s) => s.enCurso).map((s) => s.indice),
    [12],
  );
  assert.ok(eje.semanas.every((s) => !s.cortada), 'el período en semanas no corta la primera');
  assert.equal(semanaDelEje(eje, '2026-10-12'), 5);
  assert.equal(semanaDelEje(eje, '2026-09-06'), null);
  // Un período que no arranca en lunes corta la primera semana, y lo dice.
  const corrido = ejeDeLasSemanas('2026-09-04', '2026-12-02', '2026-12-02');
  assert.equal(corrido.semanas[0]!.lunes, '2026-08-31');
  assert.equal(corrido.semanas[0]!.cortada, true);
  assert.equal(corrido.semanas.length, 14);
  assert.deepEqual(periodoEnSemanas(4, '2026-11-30'), { desde: '2026-11-02', hasta: '2026-11-30' });
});

const dia = (fecha: string, estado: DiaDeNutricion['estado'], valor: number | null = null): DiaDeNutricion => ({ fecha, estado, valor });

test('Nutrición: la media y el rango salen de los días con cantidades, sin hoy; un día sin registros no es un cero', () => {
  const dias = [dia('2026-11-30', 'con', 1700), dia('2026-11-24', 'con', 1500), dia('2026-11-25', 'hueco'), dia('2026-11-26', 'sin'), dia('2026-12-02', 'con', 900), dia('2026-11-27', 'con', 2000)];
  assert.deepEqual(mediaDeLosDias(dias, '2026-12-02'), { media: (1700 + 1500 + 2000) / 3, dias: 3 });
  assert.deepEqual(rangoDeLosDias(dias, '2026-12-02'), { minimo: 1500, maximo: 2000, dias: 3 });
  assert.deepEqual(mediaDeLosDias([dia('2026-11-26', 'sin')], '2026-12-02'), { media: null, dias: 0 });
  assert.equal(rangoDeLosDias([dia('2026-11-26', 'hueco')], '2026-12-02'), null);
  // «5 de 7 días con registros desde la revisión»: con o sin cantidades cuenta como registro; hoy no entra.
  const semana = ['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'];
  const estados: DiaDeNutricion['estado'][] = ['con', 'hueco', 'sin', 'con', 'con', 'con', 'con'];
  assert.deepEqual(diasConRegistrosDesde(semana.map((f, i) => dia(f, estados[i]!, 1)), '2026-11-25', '2026-12-02'), { con: 5, de: 7 });
});

test('los macros como reparto de sus kcal (4, 4 y 9): cada anillo suma 100 % y dice su base; con un macro que falta, no hay reparto', () => {
  const r = composicionDeLosMacros({ proteinas: 120, carbohidratos: 228, grasas: 62 });
  assert.ok(r);
  assert.equal(r.base, 120 * 4 + 228 * 4 + 62 * 9);
  assert.deepEqual(r.partes, { proteinas: 24.6, carbohidratos: 46.8, grasas: 28.6 });
  assert.ok(Math.abs(r.partes.proteinas + r.partes.carbohidratos + r.partes.grasas - 100) < 0.2);
  assert.equal(composicionDeLosMacros({ proteinas: 120, carbohidratos: null, grasas: 62 }), null);
  assert.equal(parteDelTotal(3, 0), null, 'sin base no hay porcentaje');
  assert.equal(parteDelTotal(24, 52, 0), 46);
});

test('las zonas en cuatro grupos, siempre en el mismo orden; las zonas desconocidas no suman', () => {
  const g = gruposDeLasZonas([
    { zoneId: 'cuadriceps', sets: 12 },
    { zoneId: 'gluteos', sets: 12 },
    { zoneId: 'dorsal', sets: 9 },
    { zoneId: 'biceps', sets: 3 },
    { zoneId: 'pectoral', sets: 6 },
    { zoneId: 'triceps', sets: 4 },
    { zoneId: 'recto-abdominal', sets: 6 },
    { zoneId: 'pecho', sets: 99 },
  ]);
  assert.equal(g.total, 52);
  assert.deepEqual(
    g.grupos.map((x) => [x.nombre, x.series, x.parte]),
    [
      ['Piernas y glúteos', 24, 46],
      ['Espalda y tirón', 12, 23],
      ['Pecho, hombros y empuje', 10, 19],
      ['Core y otros', 6, 12],
    ],
  );
  assert.deepEqual(gruposDeLasZonas([]).grupos.map((x) => x.parte), [null, null, null, null]);
});

test('Entrenamiento: cada día con su estado (la de otro día es otra marca, lo posterior a hoy es «—») y cada semana con sus cuentas', () => {
  const eje = ejeDeLasSemanas('2026-11-23', '2026-12-02', '2026-12-02');
  const previsto = (date: string, resolvedBy: { date: string; sessionCondition: 'COMPLETED' | 'NOT_COMPLETED' } | null, sessionLabel = 'Torso') => ({
    date,
    planVersionId: 'v',
    sessionId: 's',
    sessionLabel,
    resolvedBy: resolvedBy ? { executionId: `x-${resolvedBy.date}`, ...resolvedBy } : null,
  });
  const sesion = (date: string, plannedDate: string | null, sessionCondition: 'COMPLETED' | 'NOT_COMPLETED' = 'COMPLETED') => ({ executionId: `x-${date}`, date, planVersionId: 'v', sessionId: 's', sessionLabel: 'Torso', sessionCondition, plannedDate });
  const s = semanasDeEntrenamiento(eje, {
    plannedDates: [
      previsto('2026-11-23', { date: '2026-11-23', sessionCondition: 'COMPLETED' }),
      previsto('2026-11-25', { date: '2026-11-26', sessionCondition: 'COMPLETED' }),
      previsto('2026-11-27', null),
      previsto('2026-11-30', { date: '2026-11-30', sessionCondition: 'NOT_COMPLETED' }),
      previsto('2026-12-02', null),
    ],
    sessions: [sesion('2026-11-23', '2026-11-23'), sesion('2026-11-26', '2026-11-25'), sesion('2026-11-28', null), sesion('2026-11-30', '2026-11-30', 'NOT_COMPLETED')],
  });
  assert.deepEqual(
    s[0]!.dias.map((d) => d.estado),
    ['REGISTRADA', 'NADA', 'HECHA_OTRO_DIA', 'OTRO_DIA', 'PLAN_SIN_REGISTRO', 'OTRO_DIA', 'NADA'],
  );
  assert.equal(s[0]!.dias[3]!.prevista, '2026-11-25');
  assert.equal(s[0]!.dias[2]!.hecha, '2026-11-26');
  assert.deepEqual([s[0]!.registradas, s[0]!.indicadas, s[0]!.sinRegistro, s[0]!.noRealizadas], [3, 3, 1, 0]);
  assert.deepEqual(
    s[1]!.dias.map((d) => d.estado),
    ['NO_REALIZADA', 'NADA', 'HOY_PLAN', 'DESPUES', 'DESPUES', 'DESPUES', 'DESPUES'],
  );
  // La «no realizada» no es una sesión hecha; la de hoy todavía no es «sin registro».
  assert.deepEqual([s[1]!.registradas, s[1]!.indicadas, s[1]!.sinRegistro, s[1]!.noRealizadas, s[1]!.enCurso], [0, 2, 0, 1, true]);
  // Sin nada previsto, la semana no tiene lo indicado: no es «0 indicadas».
  const sinAgenda = semanasDeEntrenamiento(eje, { plannedDates: [], sessions: [sesion('2026-11-24', null)] });
  assert.deepEqual([sinAgenda[0]!.indicadas, sinAgenda[0]!.registradas], [null, 1]);
  assert.equal(diasDeLaAgendaEnPalabras(['FRIDAY', 'MONDAY', 'WEDNESDAY']), 'lunes, miércoles y viernes');
  assert.equal(diasDeLaAgendaEnPalabras(['TUESDAY']), 'martes');
});

test('el 1RM: los tres ejercicios con más sesiones y la última estimación de cada semana; una semana sin estimación no es un cero', () => {
  const ej = (name: string, sessions: number) => ({ name, sessions });
  assert.deepEqual(
    losDeMasSesiones([ej('Remo', 4), ej('Sentadilla', 11), ej('Hip thrust', 9), ej('Peso muerto rumano', 9), ej('Plancha', 0)]).map((e) => e.name),
    ['Sentadilla', 'Hip thrust', 'Peso muerto rumano'],
  );
  const eje = ejeDeLasSemanas('2026-11-09', '2026-11-29', '2026-11-29');
  assert.deepEqual(
    ultimaDeCadaSemana(eje, [
      { date: '2026-11-12', value: 66 },
      { date: '2026-11-10', value: 65 },
      { date: '2026-11-25', value: 68 },
    ]),
    [66, null, 68],
  );
});

test('Antropometría: el ritmo de las tomas y la escala mínima de las mancuernas (un milímetro no parece un salto)', () => {
  assert.equal(ritmoDeLasTomas(['2026-09-08', '2026-10-08', '2026-11-02', '2026-11-28']), 27);
  assert.equal(ritmoDeLasTomas(['2026-11-28']), null);
  const chica = escalaDeLaMancuerna(18, 17.2, 4);
  assert.deepEqual([chica.abajo, chica.arriba].map((x) => Math.round(x * 10) / 10), [15.6, 19.6]);
  const amplia = escalaDeLaMancuerna(70, 80, 2);
  assert.equal(Math.round((amplia.arriba - amplia.abajo) * 10) / 10, 14, 'con una diferencia grande, aire a los lados');
});
