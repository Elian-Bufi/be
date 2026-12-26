import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chequeoDeHoy, COPY_CHEQUEO, diaIsoDeLaSemana, fechaQuePregunta, hechosPorChequeo, loQueCoincide, proximaFechaDelChequeo, semanasDelChequeo, type ChequeoEncendido } from './chequeo-semanal';

// Diciembre de 2026: el 20 y el 27 son domingos; el 23, miércoles.
const domingo = (extra: Partial<ChequeoEncendido> = {}): ChequeoEncendido => ({ id: 'a', weekday: 7, since: '2026-12-01', ultima: null, envio: null, ...extra });
const miercoles = (extra: Partial<ChequeoEncendido> = {}): ChequeoEncendido => ({ id: 'b', weekday: 3, since: '2026-12-01', ultima: null, envio: null, ...extra });

test('DL-261 · el día de la semana y el primer día que pregunta', () => {
  assert.deepEqual(['2026-12-20', '2026-12-21', '2026-12-23', '2023-12-31'].map(diaIsoDeLaSemana), [7, 1, 3, 7]);
  assert.equal(proximaFechaDelChequeo(7, '2026-12-21'), '2026-12-27');
  assert.equal(proximaFechaDelChequeo(7, '2026-12-27'), '2026-12-27');
  assert.equal(proximaFechaDelChequeo(7, '2026-12-27', '2026-12-27'), '2027-01-03');
  assert.equal(proximaFechaDelChequeo(3, '2026-12-20', '2026-12-23'), '2026-12-30');
});

test('DL-261 · pregunta desde su día hasta que llega el próximo; antes de encenderlo, nunca', () => {
  assert.equal(fechaQuePregunta(domingo(), '2026-12-20'), '2026-12-20');
  assert.equal(fechaQuePregunta(domingo(), '2026-12-26'), '2026-12-20');
  assert.equal(fechaQuePregunta(domingo(), '2026-12-27'), '2026-12-27');
  assert.equal(fechaQuePregunta(domingo({ since: '2026-12-21' }), '2026-12-26'), null);
  assert.equal(fechaQuePregunta(domingo({ ultima: '2026-12-20', envio: 'x' }), '2026-12-22'), null);
});

test('DL-261 · cambiar el día no pregunta dos veces en la misma semana', () => {
  // Respondió el domingo 20; el lunes el profesional lo pasa a miércoles.
  const c = miercoles({ since: '2026-12-21', ultima: '2026-12-20', envio: 'x' });
  assert.equal(fechaQuePregunta(c, '2026-12-23'), null);
  assert.equal(fechaQuePregunta(c, '2026-12-30'), '2026-12-30');
});

test('DL-261 · dos profesionales con días distintos: responde una vez y le llega a los dos', () => {
  const hoy = chequeoDeHoy([domingo(), miercoles({ ultima: '2026-12-16', envio: 'x' })], '2026-12-20')!;
  assert.deepEqual(hoy, { date: '2026-12-20', destinos: [{ id: 'a', date: '2026-12-20' }, { id: 'b', date: '2026-12-23' }], respondido: false });
  // Corregirlo el mismo día es corregir lo del domingo, aunque al otro le haya quedado con fecha del miércoles.
  const enseguida = chequeoDeHoy([domingo({ ultima: '2026-12-20', envio: 'y' }), miercoles({ ultima: '2026-12-23', envio: 'y' })], '2026-12-20')!;
  assert.deepEqual(enseguida, { date: '2026-12-20', destinos: hoy.destinos, respondido: true });
  // El miércoles ya no pregunta: vale lo del domingo.
  const despues = chequeoDeHoy([domingo({ ultima: '2026-12-20', envio: 'y' }), miercoles({ ultima: '2026-12-23', envio: 'y' })], '2026-12-23')!;
  assert.equal(despues.respondido, true);
  assert.deepEqual(despues.destinos.map((d) => d.id), ['a', 'b']);
  // Responder tarde no adelanta el propio: el jueves 24 todavía cuenta el domingo 20.
  assert.deepEqual(chequeoDeHoy([domingo()], '2026-12-24')!.destinos, [{ id: 'a', date: '2026-12-20' }]);
});

test('DL-261 · nadie recibe dos veces la misma semana, sea cual sea el par de días y cuándo responda', () => {
  for (const w1 of [1, 2, 3, 4, 5, 6, 7] as const) {
    for (const w2 of [1, 2, 3, 4, 5, 6, 7] as const) {
      const cs = [{ ...domingo(), weekday: w1 }, { ...miercoles(), weekday: w2 }];
      const veces: string[] = [];
      for (let d = 1; d <= 31; d += 1) {
        const hoy = `2026-12-${String(d).padStart(2, '0')}`;
        const c = chequeoDeHoy(cs, hoy);
        if (!c || c.respondido) continue;
        veces.push(hoy);
        for (const x of c.destinos) {
          const mio = cs.find((y) => y.id === x.id)!;
          assert.ok(mio.ultima === null || x.date > mio.ultima, `${w1}/${w2} ${hoy}`);
          cs[cs.indexOf(mio)] = { ...mio, ultima: x.date, envio: hoy };
        }
      }
      // En 31 días, nunca más de cinco; y nunca dos veces en menos de cuatro días.
      assert.ok(veces.length <= 5, `${w1}/${w2}: ${veces.join(' ')}`);
      assert.ok(veces.length >= 4, `${w1}/${w2}: ${veces.join(' ')}`);
    }
  }
});

test('DL-261 · sin nada que preguntar ni respuesta de esta semana, no hay chequeo', () => {
  assert.equal(chequeoDeHoy([], '2026-12-20'), null);
  assert.equal(chequeoDeHoy([domingo({ since: '2026-12-26' })], '2026-12-26'), null);
});

test('DL-261 · las semanas del profesional: lo respondido y lo que quedó sin responder, hasta seis', () => {
  assert.deepEqual(semanasDelChequeo({ weekday: 7, since: '2026-12-01' }, ['2026-12-13'], '2026-12-26'), ['2026-12-06', '2026-12-13', '2026-12-20']);
  assert.equal(semanasDelChequeo({ weekday: 7, since: '2026-01-01' }, [], '2026-12-26').length, 6);
  // Apagado: solo lo que respondió, sin huecos inventados.
  assert.deepEqual(semanasDelChequeo(null, ['2026-12-13'], '2026-12-26'), ['2026-12-13']);
  // Una respuesta con el día de antes no deja además un hueco al lado.
  assert.deepEqual(semanasDelChequeo({ weekday: 3, since: '2026-12-21' }, ['2026-12-20'], '2026-12-24'), ['2026-12-20']);
});

test('DL-261 · los hechos de cada semana, y una que todavía no empezó no es un cero', () => {
  assert.deepEqual(hechosPorChequeo(['2026-12-13', '2026-12-20', '2027-01-03'], ['2026-12-07', '2026-12-13', '2026-12-14', '2026-12-21'], '2026-12-26'), [2, 1, null]);
});

test('DL-261 · lo que coincide: los números de cada semana, y nada con menos de dos de cada lado', () => {
  const s = (date: string, rest: 'LOW' | 'HIGH' | null, sessions: number | null) => ({ date, rest, energy: rest === null ? null : ('MEDIUM' as const), sessions });
  const semanas = [s('2026-11-22', 'HIGH', 3), s('2026-11-29', 'HIGH', 4), s('2026-12-06', null, 3), s('2026-12-13', 'LOW', 2), s('2026-12-20', 'LOW', 2)];
  assert.deepEqual(loQueCoincide(semanas), { bajas: [{ date: '2026-12-13', sessions: 2 }, { date: '2026-12-20', sessions: 2 }], otras: [{ date: '2026-11-22', sessions: 3 }, { date: '2026-11-29', sessions: 4 }] });
  assert.equal(loQueCoincide(semanas.slice(1)), null);
});

test('DL-261 · los textos: ni puntaje ni juicio', () => {
  assert.equal(COPY_CHEQUEO.loLeen(['Julieta Arce']), 'Lo lee Julieta Arce.');
  assert.equal(COPY_CHEQUEO.loLeen(['Julieta Arce', 'Esteban Ríos']), 'Lo leen Julieta Arce y Esteban Ríos.');
  assert.doesNotMatch(JSON.stringify(COPY_CHEQUEO), /racha|puntaje|cumpl|adherencia|felicit/i);
});
