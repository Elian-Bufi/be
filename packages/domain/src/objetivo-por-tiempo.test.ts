import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aplicarPrescripcion,
  duracionEstimadaDeLaSesion,
  duracionEstimadaEnPalabras,
  escribirPrescripcion,
  laIntensidadEstaCubierta,
  leerPrescripcion,
  leerTiempoDeLaSerie,
  referenciaDeSerie,
  relacionDeRepeticiones,
  renglonDelEjercicio,
  RepeticionesPrescriptasSchema,
  seriesPlanificadas,
  textoDeRepeticiones,
  tiempoDeLaSerie,
  vistaPreviaDePrescripcion,
} from './index';

test('TEST-STP-001: el objetivo de una serie es una sola cosa: repeticiones, un rango o un tiempo de 1 segundo a una hora', () => {
  for (const r of [{ value: 10 }, { min: 8, max: 12 }, { seconds: 1 }, { seconds: 40 }, { seconds: 3600 }]) assert.deepEqual(RepeticionesPrescriptasSchema.parse(r), r);
  for (const r of [{ seconds: 0 }, { seconds: 3601 }, { seconds: 1.5 }, { value: 10, seconds: 40 }, { min: 8, max: 12, seconds: 40 }, {}]) assert.equal(RepeticionesPrescriptasSchema.safeParse(r).success, false, JSON.stringify(r));
});

test('TEST-STP-002: el tiempo se escribe con su unidad y se vuelve a leer igual; un número solo no es un tiempo', () => {
  for (const [segundos, texto] of [[40, '40 s'], [60, '1 min'], [90, '1:30 min'], [65, '1:05 min'], [3600, '60 min']] as const) {
    assert.equal(tiempoDeLaSerie(segundos), texto);
    assert.equal(leerTiempoDeLaSerie(texto), segundos);
  }
  for (const [texto, segundos] of [['40s', 40], [' 40 SEG ', 40], ['1:30', 90], ["2'", 120], ['30"', 30], ['90 segundos', 90], ['2 minutos', 120]] as const) assert.equal(leerTiempoDeLaSerie(texto), segundos, texto);
  for (const texto of ['', '40', '8-12', '40 kg', '40 s x', '1:75', 'cuarenta s', '40,5 s']) assert.equal(leerTiempoDeLaSerie(texto), null, texto);
  for (const texto of ['0 s', '0:00', '61 min', '9999 s']) assert.ok(Number.isNaN(leerTiempoDeLaSerie(texto)), texto);
});

test('TEST-STP-003: «3×40 s» en una línea: se lee, se escribe igual, y el descanso no se confunde con el tiempo de la serie', () => {
  const leida = (t: string) => {
    const l = leerPrescripcion(t);
    assert.ok(l.ok, `${t}: ${l.ok ? '' : l.noSeEntiende}`);
    return l.leida;
  };
  assert.deepEqual(leida('3×40 s'), { series: 3, repeticiones: { seconds: 40 }, rir: null, carga: null, descanso: null });
  assert.deepEqual(leida('3x40s RIR 2 · 10 kg · 60 s'), { series: 3, repeticiones: { seconds: 40 }, rir: 2, carga: { value: 10, unit: 'kg' }, descanso: 60 });
  assert.deepEqual(leida('3x1:30 2:00'), { series: 3, repeticiones: { seconds: 90 }, rir: null, carga: null, descanso: 120 });
  assert.deepEqual(leida('2×2 min'), { series: 2, repeticiones: { seconds: 120 }, rir: null, carga: null, descanso: null });
  // Lo de siempre no cambia: acá los segundos son el descanso.
  assert.deepEqual(leida('4×8 90 s'), { series: 4, repeticiones: { value: 8 }, rir: null, carga: null, descanso: 90 });
  assert.deepEqual(leida('4×8-12 · 90 s').repeticiones, { min: 8, max: 12 });
  for (const t of ['3×40 s · 60 s', '3×1:30 min RIR 1', '4×8 · 90 s', '3×60 min']) assert.deepEqual(leida(escribirPrescripcion(leida(t))), leida(t), t);
  assert.equal(vistaPreviaDePrescripcion(leida('3×40 s · 60 s')), '3 series · 40 s · 1:00');
  for (const t of ['3×0 s', '3×61 min', '3×40-60 s']) assert.equal(leerPrescripcion(t).ok, false, t);
});

test('TEST-STP-004: suma a los minutos lo que dura, sin estimar, y ya no se dice que esa serie no suma', () => {
  const serie = (repetitions: { value: number } | { seconds: number } | null) => ({ repetitions });
  const plancha = { sets: [serie({ seconds: 60 }), serie({ seconds: 60 }), serie({ seconds: 60 })], restSeconds: 60 };
  const conPlancha = duracionEstimadaDeLaSesion({ prescriptions: [plancha] })!;
  assert.deepEqual(conPlancha, { totalMinutos: 6, descansosMinutos: 3, seriesMinutos: 3, cardioMinutos: 0, seriesSinRepeticiones: 0 });
  assert.equal(duracionEstimadaEnPalabras(conPlancha), '≈ 6 min · descansos 3 min + series 3 min');
  const sinFijar = duracionEstimadaDeLaSesion({ prescriptions: [{ ...plancha, sets: [serie(null), serie({ value: 12 })] }] })!;
  assert.equal(sinFijar.seriesSinRepeticiones, 1);
  // Lo que en el editor está a medio escribir no suma ni rompe la cuenta.
  assert.equal(duracionEstimadaDeLaSesion({ prescriptions: [{ ...plancha, sets: [serie({ seconds: NaN })] }] })!.seriesSinRepeticiones, 1);
});

test('TEST-STP-005: se lee «40 s» donde iban las repeticiones, y no se compara con repeticiones', () => {
  const s = (setIndex: number, seconds: number) => ({ setIndex, repetitions: { seconds }, note: null });
  assert.equal(textoDeRepeticiones({ seconds: 40 }), '40 s');
  assert.deepEqual(seriesPlanificadas({ sets: [s(1, 40), s(2, 40), s(3, 40)] }), ['3 × 40 s']);
  assert.deepEqual(seriesPlanificadas({ sets: [s(1, 60), s(2, 45)] }), ['Serie 1: 1 min', 'Serie 2: 45 s']);
  assert.equal(referenciaDeSerie(s(1, 40)), '40 s indicados');
  assert.equal(relacionDeRepeticiones({ seconds: 40 }, 12), 'SIN_OBJETIVO');
});

test('TEST-STP-008: el renglón del ejercicio y la intensidad que no hace falta en una serie por tiempo', () => {
  const s = (setIndex: number, repetitions: { seconds: number } | { value: number }) => ({ setIndex, note: null, setKind: 'WORKING' as const, target: { repetitions, rir: null, suggestedLoad: null, restSeconds: 60 } });
  const linea = (xs: ({ seconds: number } | { value: number })[], delProfesional: boolean) => renglonDelEjercicio({ sets: xs.map((x, i) => s(i + 1, x)), intensity: null } as never, 'RIR', { delProfesional });
  assert.match(linea([{ seconds: 40 }, { seconds: 40 }], true), /^2 × 40 s · /);
  assert.match(linea([{ seconds: 40 }, { seconds: 30 }], true), /^2 series · 40 s \/ 30 s · /);
  assert.match(linea([{ seconds: 40 }, { value: 10 }], true), /^2 series · 40 s \/ 10 rep\. · /);
  assert.match(linea([{ value: 10 }, { value: 8 }], true), /^2 series · repeticiones 10-8 · /);
  assert.match(linea([{ seconds: 40 }, { seconds: 30 }], false), /tiempo por serie/);
  // Todo por tiempo: no se dice que falta un criterio. Con una serie por repeticiones, sí.
  assert.doesNotMatch(linea([{ seconds: 40 }, { seconds: 30 }], true), /sin criterio/);
  assert.match(linea([{ seconds: 40 }, { value: 10 }], true), /sin criterio de intensidad/);

  const sets = (...xs: { repetitions: { seconds: number } | { value: number }; rir?: number; setKind?: 'WARM_UP' }[]) => ({ sets: xs });
  assert.equal(laIntensidadEstaCubierta(sets({ repetitions: { seconds: 40 } }), 'RIR'), true);
  assert.equal(laIntensidadEstaCubierta(sets({ repetitions: { seconds: 40 } }), 'PERCENT_RM'), true);
  assert.equal(laIntensidadEstaCubierta(sets({ repetitions: { seconds: 40 } }, { repetitions: { value: 8 } }), 'RIR'), false);
  assert.equal(laIntensidadEstaCubierta(sets({ repetitions: { seconds: 40 } }, { repetitions: { value: 8 }, rir: 2 }), 'RIR'), true);
  assert.equal(laIntensidadEstaCubierta(sets({ repetitions: { value: 8 }, rir: 2 }), 'PERCENT_RM'), false);
  assert.equal(laIntensidadEstaCubierta(sets({ repetitions: { seconds: 20 }, setKind: 'WARM_UP' }), 'RIR'), false);
});

test('TEST-STP-006: pasar un ejercicio de repeticiones a tiempo avisa que la carga era para otra cosa, y conserva la nota', () => {
  const l = leerPrescripcion('3×40 s');
  assert.ok(l.ok);
  const { prescripcion, cambio } = aplicarPrescripcion({ exerciseVersionId: 'v', sets: [{ repetitions: { value: 10 }, note: 'lento' }], intensity: null, suggestedLoad: { value: 20, unit: 'kg' } }, l.leida);
  assert.deepEqual(prescripcion.sets, [{ repetitions: { seconds: 40 }, note: 'lento' }, { repetitions: { seconds: 40 } }, { repetitions: { seconds: 40 } }]);
  assert.deepEqual(cambio.repeticiones, { antes: '10', despues: '40 s' });
  assert.equal(cambio.carga.revisar, 'escrita para 10: revisala');
});
