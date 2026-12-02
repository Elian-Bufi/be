import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aplicarPrescripcion, aplicarPrescripcionHabitual, escribirPrescripcion, leerPrescripcion, loQueSePierdeAlQuitarSeries, prescripcionHabitualDe, vistaPreviaDePrescripcion, type PrescripcionLeida } from './prescripcion-rapida';
import {
  aplicarPresetDeBe,
  COPY_PRESETS,
  detalleDelPreset,
  esfuerzoDelPreset,
  intensidadParaElPreset,
  lineaDelPreset,
  PORCENTAJE_RM_DE_LOS_PRESETS,
  PRESETS_DE_BE,
  PRESETS_DE_PRESCRIPCION,
  VERSION_DE_LOS_PRESETS_DE_BE,
  prescripcionDelPreset,
} from './presets-de-be';
import { terminosProhibidosDeEntrenamientoEn, terminosProhibidosEn } from './index';
import { descansoEnPalabras } from './bloques-de-la-sesion';
import { textoDelDescanso, textoDelDescansoONulo } from './copy-entrenamiento-por-serie';
import { renglonDelEjercicio, seriesDelEjercicio } from './lectura-del-plan-de-entrenamiento';

const leida = (t: string): PrescripcionLeida => {
  const l = leerPrescripcion(t);
  assert.ok(l.ok, `${t}: ${l.ok ? '' : l.noSeEntiende}`);
  return l.leida;
};

// ── ED-22 · Prescribir en una línea (TEST-EDP-023) ─────────────────────────────────────────────────────────────

test('TEST-EDP-023 · lee las formas del paquete', () => {
  assert.deepEqual(leida('4×8-12 RIR 2 · 60 kg · 90 s'), { series: 4, repeticiones: { min: 8, max: 12 }, rir: 2, carga: { value: 60, unit: 'kg' }, descanso: 90 });
  assert.deepEqual(leida('5x5 @RIR1'), { series: 5, repeticiones: { value: 5 }, rir: 1, carga: null, descanso: null });
  assert.deepEqual(leida('3×15'), { series: 3, repeticiones: { value: 15 }, rir: null, carga: null, descanso: null });
  assert.deepEqual(leida('4x6-8 RIR 2 · 122,5 kg · 3 min'), { series: 4, repeticiones: { min: 6, max: 8 }, rir: 2, carga: { value: 122.5, unit: 'kg' }, descanso: 180 });
  assert.equal(leida('3×10 · 1:30').descanso, 90);
  assert.equal(leida('3×10 135 lb').carga?.unit, 'lb');
});

test('TEST-EDP-023 · «2.5 kg» y «2,5 kg» valen lo mismo', () => {
  assert.deepEqual(leida('3×10 2.5 kg'), leida('3×10 2,5 kg'));
});

test('TEST-EDP-023 · nada ambiguo se aplica: lo que no entiende queda dicho', () => {
  for (const t of ['', 'cuatro por ocho', '8-12', '4×8 RIR 2 RIR 3', '4×8 · 60 kg · 70 kg', '4×8 · 90 s · 2 min', '4×8 RPE 8', '4×8 · 1.850 kg', '0×8', '21×8', '4×12-8', '4×8 RIR 11', '4×8 · 2 h', '4×8 · 61:00']) {
    const l = leerPrescripcion(t);
    assert.equal(l.ok, false, t);
  }
  const rpe = leerPrescripcion('4×8 RPE 8');
  assert.ok(!rpe.ok && /rpe 8/.test(rpe.noSeEntiende));
});

test('TEST-EDP-023 · lo que escribe se vuelve a leer igual (propiedad, sobre una grilla de casos)', () => {
  const casos: PrescripcionLeida[] = [];
  for (const series of [1, 3, 20])
    for (const repeticiones of [{ value: 1 }, { value: 12 }, { min: 6, max: 8 }])
      for (const rir of [null, 0, 2.5])
        for (const carga of [null, { value: 0, unit: 'kg' as const }, { value: 122.5, unit: 'kg' as const }, { value: 135, unit: 'lb' as const }])
          for (const descanso of [null, 0, 45, 90, 150, 180, 3599, 3600]) casos.push({ series, repeticiones, rir, carga, descanso });
  for (const c of casos) assert.deepEqual(leida(escribirPrescripcion(c)), c, escribirPrescripcion(c));
  assert.equal(vistaPreviaDePrescripcion(leida('4×8-12 RIR 2 · 60 kg · 90 s')), '4 series · 8 a 12 · RIR 2 · 60 kg · descanso 90 s');
});

test('B05 · el descanso se escribe igual en todo el sitio: «45 s», «90 s», «2 min», «2 min 30 s», sin ceros de relleno', () => {
  const casos: [number, string][] = [
    [0, '0 s'],
    [45, '45 s'],
    [90, '90 s'],
    [60, '1 min'],
    [120, '2 min'],
    [150, '2 min 30 s'],
    [185, '3 min 5 s'],
    [3600, '60 min'],
  ];
  for (const [s, texto] of casos) {
    assert.equal(textoDelDescanso(s), texto, `${s} s`);
    // Lo mismo dice el nombre de siempre de los bloques en vueltas.
    assert.equal(descansoEnPalabras(s), texto);
  }
  assert.equal(textoDelDescansoONulo(null), null);
  assert.equal(textoDelDescansoONulo(Number.NaN), null);
  // La línea de prescripción escribe ese formato y lo vuelve a leer; «2:30» sigue sirviendo para escribir.
  assert.equal(escribirPrescripcion({ series: 4, repeticiones: { value: 8 }, rir: null, carga: null, descanso: 150 }), '4×8 · 2 min 30 s');
  assert.equal(leida('4×8 · 2 min 30 s').descanso, 150);
  assert.equal(leida('4×8 · 2 minutos 30 segundos').descanso, 150);
  assert.equal(leida('4×8 · 2:30').descanso, 150);
  assert.equal(leerPrescripcion('4×8 · 2 min 30 s · 90 s').ok, false, 'dos descansos no se aplican');
  assert.equal(leerPrescripcion('4×8 · 2 min 75 s').ok, false, '75 s no es una parte de un minuto');
  // En el resumen del plan, en la hoja y en las filas de las series, el mismo texto (sin «02:30»).
  const plan = { sets: [1, 2, 3].map((n) => ({ setIndex: n, target: { repetitions: { value: 8 }, suggestedLoad: null, rir: 2, restSeconds: 150 }, note: null })), intensity: { criterion: 'RIR', target: { value: 2 } } } as unknown as Parameters<typeof renglonDelEjercicio>[0];
  assert.equal(renglonDelEjercicio(plan), '3 × 8 rep. · RIR 2 · descanso 2 min 30 s');
  assert.deepEqual(seriesDelEjercicio(plan as unknown as Parameters<typeof seriesDelEjercicio>[0]).filas.map((f) => f.descanso), ['2 min 30 s', '2 min 30 s', '2 min 30 s']);
  assert.ok(!/\b0\d:\d\d\b/.test(renglonDelEjercicio(plan)));
});

test('TEST-EDP-023 · aplicada, el ejercicio queda con esos valores generales y 4 series que los heredan', () => {
  const p = { exerciseVersionId: 'e', sets: [{ repetitions: { value: 10 } }], intensity: null };
  const { prescripcion } = aplicarPrescripcion(p, leida('4×8-12 RIR 2 · 60 kg · 90 s'));
  assert.equal(prescripcion.sets.length, 4);
  for (const s of prescripcion.sets) assert.deepEqual(s, { repetitions: { min: 8, max: 12 } });
  assert.deepEqual(prescripcion.intensity, { criterion: 'RIR', target: { value: 2, reference: null } });
  assert.deepEqual(prescripcion.suggestedLoad, { value: 60, unit: 'kg' });
  assert.equal(prescripcion.restSeconds, 90);
});

// ── ED-11 · Aplicar un preset (TEST-EDP-012 y 013, con DJ-8) ────────────────────────────────────────────────────

test('TEST-EDP-012 · un preset de BE nunca trae ejercicio, alimento ni carga; su versión queda en el contenido', () => {
  assert.equal(VERSION_DE_LOS_PRESETS_DE_BE, 3);
  assert.equal(PRESETS_DE_BE.length, 8);
  for (const p of PRESETS_DE_BE) {
    assert.doesNotMatch(JSON.stringify(p), /exercise|food|alimento|kg|lb\b|suggestedLoad/i, p.clave);
    if (p.tipo === 'PRESCRIPCION') assert.equal(prescripcionDelPreset(p).carga, null);
  }
  for (const t of Object.values(COPY_PRESETS).map((v) => (typeof v === 'function' ? (v as (...a: unknown[]) => string)(3, 'Piernas A', 4) : v))) {
    assert.deepEqual(terminosProhibidosEn(String(t)), [], String(t));
    assert.doesNotMatch(String(t), /asesorad|DL-|ED-/i);
  }
});

const hipertrofia = prescripcionDelPreset(PRESETS_DE_PRESCRIPCION.find((p) => p.clave === 'HIPERTROFIA')!);

test('TEST-EDP-013 · aplicar nunca borra una carga: queda escrita y marcada «escrita para 6-8: revisala»', () => {
  const p = { exerciseVersionId: 'e', sets: [{ repetitions: { min: 6, max: 8 } }, { repetitions: { min: 6, max: 8 } }, { repetitions: { min: 6, max: 8 }, suggestedLoad: { value: 110, unit: 'kg' as const } }], intensity: null, suggestedLoad: { value: 122.5, unit: 'kg' as const } };
  const { prescripcion, cambio } = aplicarPrescripcion(p, hipertrofia);
  assert.deepEqual(prescripcion.suggestedLoad, { value: 122.5, unit: 'kg' });
  assert.deepEqual(prescripcion.sets[2]!.suggestedLoad, { value: 110, unit: 'kg' });
  assert.equal(cambio.carga.revisar, 'escrita para 6-8: revisala');
  assert.deepEqual(cambio.series, { antes: 3, despues: 4 });
  assert.deepEqual(cambio.sePierde, []);
});

test('TEST-EDP-013 · lo que muestra la vista previa es lo que queda; aplicar dos veces no duplica series', () => {
  const p = { exerciseVersionId: 'e', sets: [{ repetitions: { value: 3 } }], intensity: null };
  const una = aplicarPrescripcion(p, hipertrofia);
  const dos = aplicarPrescripcion(una.prescripcion, hipertrofia);
  assert.equal(una.prescripcion.sets.length, una.cambio.series.despues);
  assert.deepEqual(dos.prescripcion, una.prescripcion);
  assert.equal(una.cambio.repeticiones.despues, '8-12');
  assert.equal(una.cambio.descanso.despues, una.prescripcion.restSeconds);
});

test('TEST-EDP-013 · «Deshacer» devuelve exacto: es la prescripción de antes, que no se tocó', () => {
  const p = { exerciseVersionId: 'e', sets: [{ repetitions: { value: 5 }, rir: 1, note: 'pausa' }], intensity: { criterion: 'RIR', target: { value: 2 } }, restSeconds: 120 };
  const antes = structuredClone(p);
  aplicarPrescripcion(p, hipertrofia);
  assert.deepEqual(p, antes);
});

test('TEST-EDP-056 · lo que se pierde se nombra antes: series con valores propios y valores propios reemplazados', () => {
  const sets = [{ repetitions: { value: 5 } }, { repetitions: { value: 5 }, rir: 1, restSeconds: 150 }, { repetitions: { value: 5 } }, { repetitions: { value: 5 }, rir: 1, suggestedLoad: { value: 82.5, unit: 'kg' as const } }];
  assert.deepEqual(loQueSePierdeAlQuitarSeries(sets, 3), ['Quitar la serie 4: se pierde su RIR (1) y su carga (82,5 kg)']);
  assert.deepEqual(loQueSePierdeAlQuitarSeries(sets, 4), []);
  const { cambio } = aplicarPrescripcion({ exerciseVersionId: 'e', sets, intensity: null }, leida('3×5 RIR 2 · 90 s'));
  assert.deepEqual(cambio.sePierde, [
    'Quitar la serie 4: se pierde su RIR (1) y su carga (82,5 kg)',
    'Serie 2: su RIR propio (1) pasa a ser el de la prescripción',
    'Serie 2: su descanso propio (2 min 30 s) pasa a ser el de la prescripción',
  ]);
});

test('TEST-EDP-056 · un criterio % RM que pasa a RIR se nombra antes, con su referencia; sin RIR en la línea, queda', () => {
  const p = { exerciseVersionId: 'e', sets: [{ repetitions: { value: 5 } }], intensity: { criterion: 'PERCENT_RM' as const, target: { value: 75, reference: { description: '1RM estimado por el profesional' } } } };
  const { prescripcion, cambio } = aplicarPrescripcion(p, hipertrofia);
  assert.deepEqual(cambio.intensidad, { antes: '75 % RM', despues: `RIR ${hipertrofia.rir}` });
  assert.equal(cambio.sePierde[0], `Su criterio % RM (75 %, referencia «1RM estimado por el profesional») pasa a ser RIR ${hipertrofia.rir}`);
  assert.equal(prescripcion.intensity?.criterion, 'RIR');
  const sinRir = aplicarPrescripcion(p, leida('3×5'));
  assert.deepEqual(sinRir.prescripcion.intensity, p.intensity);
  assert.deepEqual(sinRir.cambio.intensidad, { antes: '75 % RM', despues: '75 % RM' });
  assert.deepEqual(sinRir.cambio.sePierde, []);
});

// ─── ED-13 · la prescripción habitual ─────────────────────────────────────────────────────────────────────────────

test('ED-13 · guardar como prescripción habitual no lleva cargas ni notas, y lo dice antes', () => {
  const p = {
    exerciseVersionId: 'v1',
    sets: [
      { repetitions: { value: 5 }, suggestedLoad: { value: 80, unit: 'kg' as const }, note: 'Diego: pausa' },
      { repetitions: { value: 5 }, rir: 1 },
    ],
    intensity: { criterion: 'RIR', target: { value: 2, reference: null } },
    suggestedLoad: { value: 80, unit: 'kg' as const },
    restSeconds: 180,
    note: 'Para Diego',
  };
  const { contenido, seQuita } = prescripcionHabitualDe(p);
  assert.deepEqual(contenido, { sets: [{ repetitions: { value: 5 } }, { repetitions: { value: 5 }, rir: 1 }], intensity: p.intensity, restSeconds: 180 });
  assert.equal(seQuita.length, 2);
  assert.doesNotMatch(JSON.stringify(contenido), /suggestedLoad|note|Diego/);
  assert.deepEqual(prescripcionHabitualDe({ exerciseVersionId: 'v1', sets: [{ repetitions: { value: 8 } }], intensity: null }).seQuita, []);
});

test('ED-13 (DJ-8) · aplicar una habitual conserva las cargas, las marca si cambian las repeticiones y nombra lo que se pierde', () => {
  const p = {
    exerciseVersionId: 'v1',
    sets: [
      { repetitions: { min: 6, max: 8 }, suggestedLoad: { value: 82.5, unit: 'kg' as const } },
      { repetitions: { min: 6, max: 8 } },
      { repetitions: { min: 6, max: 8 }, rir: 1 },
      { repetitions: { min: 6, max: 8 } },
    ],
    intensity: { criterion: 'PERCENT_RM', target: { value: 75, reference: { description: '1RM estimado · Epley v1 · 18/12/2026' } } },
    suggestedLoad: { value: 80, unit: 'kg' as const },
  };
  const antes = structuredClone(p);
  const h = { sets: [{ repetitions: { value: 3 } }, { repetitions: { value: 3 } }, { repetitions: { value: 3 }, restSeconds: 240 }], intensity: { criterion: 'RIR', target: { value: 1, reference: null } }, restSeconds: 180 };
  const { prescripcion, cambio } = aplicarPrescripcionHabitual(p, h);
  assert.deepEqual(p, antes);
  assert.equal(prescripcion.sets.length, 3);
  assert.deepEqual(prescripcion.sets[0], { repetitions: { value: 3 }, suggestedLoad: { value: 82.5, unit: 'kg' } });
  assert.deepEqual(prescripcion.sets[2], { repetitions: { value: 3 }, restSeconds: 240 });
  assert.deepEqual(prescripcion.suggestedLoad, { value: 80, unit: 'kg' });
  assert.equal(prescripcion.intensity?.criterion, 'RIR');
  assert.equal(prescripcion.restSeconds, 180);
  assert.equal(cambio.carga.revisar, 'escrita para 6-8: revisala');
  assert.deepEqual(cambio.series, { antes: 4, despues: 3 });
  assert.match(cambio.sePierde[0]!, /criterio % RM \(75 %, referencia «1RM estimado · Epley v1 · 18\/12\/2026»\) pasa a ser RIR 1/);
  // La serie 3 tenía su RIR propio, que pasa a ser el de la habitual; la 4, sin valores propios, se quita sin perder nada.
  assert.equal(cambio.sePierde.length, 2);
  assert.equal(cambio.sePierde[1], 'Serie 3: su RIR propio (1) pasa a ser el de la prescripción habitual');
  // Sin cargas, nada que revisar.
  assert.equal(aplicarPrescripcionHabitual({ ...p, suggestedLoad: null, sets: p.sets.map(({ suggestedLoad: _c, ...s }) => s) }, h).cambio.carga.revisar, null);
});

test('ED-13 (revisión del 13/11) · la referencia del % RM no se guarda en la habitual, y los parámetros escritos se nombran', () => {
  const p = {
    exerciseVersionId: 'v1',
    sets: [{ repetitions: { value: 5 } }],
    intensity: { criterion: 'PERCENT_RM', target: { value: 75, reference: { description: '1RM de Diego medido el 3/11' } } },
    professionalParameters: [
      { label: 'Tempo', value: '3-1-1' },
      { label: 'Pausa', value: 2, unit: 's' },
    ],
  };
  const { contenido, seQuita, seGuardanEscritos } = prescripcionHabitualDe(p);
  assert.deepEqual(contenido.intensity, { criterion: 'PERCENT_RM', target: { value: 75, reference: null } });
  assert.doesNotMatch(JSON.stringify(contenido), /Diego/);
  assert.ok(seQuita.includes('la referencia del % RM, que es de cada persona'));
  // El parámetro de texto se guarda (suele ser del método), pero se nombra para revisarlo; el numérico, no.
  assert.deepEqual(seGuardanEscritos, ['«Tempo: 3-1-1»']);
  // La prescripción de entrada no cambia.
  assert.equal(p.intensity.target.reference.description, '1RM de Diego medido el 3/11');
});

test('ED-13 (revisión del 13/11) · aplicada, la referencia del % RM es la del destino, y la base de las cargas escritas no cambia en silencio', () => {
  const destino = {
    exerciseVersionId: 'press-barra',
    sets: [{ repetitions: { value: 5 } }, { repetitions: { value: 5 } }],
    intensity: { criterion: 'PERCENT_RM', target: { value: 70, reference: { description: '1RM estimado · Epley v1 · 11/11/2026' } } },
    suggestedLoad: { value: 60, unit: 'kg' as const },
  };
  // Una habitual guardada desde «Press inclinado con mancuernas» (por implemento) y con una referencia vieja, de antes de este arreglo.
  const h = {
    sets: [{ repetitions: { value: 6 } }, { repetitions: { value: 6 } }],
    intensity: { criterion: 'PERCENT_RM', target: { value: 75, reference: { description: '1RM de otra persona' } } },
    loadBasis: 'PER_IMPLEMENT' as const,
    repetitionBasis: 'PER_SET' as const,
  };
  const { prescripcion, cambio } = aplicarPrescripcionHabitual(destino, h);
  assert.deepEqual(prescripcion.intensity, { criterion: 'PERCENT_RM', target: { value: 75, reference: { description: '1RM estimado · Epley v1 · 11/11/2026' } } });
  // Con cargas escritas, la base de la carga queda la del destino, y se dice; la de las repeticiones, sin cambio de sentido, tampoco se impone.
  assert.equal(prescripcion.loadBasis, undefined);
  assert.ok(cambio.sePierde.includes('La base de la carga sigue siendo «sin declarar», la de las cargas escritas: no pasa a «por mancuerna o implemento», la de la habitual'));
  // Sin cargas, la base es la de la habitual.
  const sinCargas = aplicarPrescripcionHabitual({ ...destino, suggestedLoad: null }, h);
  assert.equal(sinCargas.prescripcion.loadBasis, 'PER_IMPLEMENT');
  assert.equal(sinCargas.prescripcion.repetitionBasis, 'PER_SET');
  assert.ok(!sinCargas.cambio.sePierde.some((t) => /base/.test(t)));
  // Si el destino no es % RM, la referencia de la habitual no viaja.
  const rir = aplicarPrescripcionHabitual({ ...destino, intensity: { criterion: 'RIR', target: { value: 2, reference: null } } }, h);
  assert.equal(rir.prescripcion.intensity?.target.reference, null);
});

// ── DL-203 (PN-D03 a PN-D05) · el preset de BE en la intensidad del plan o del ejercicio ─────────────────────────────

const preset = (clave: string) => PRESETS_DE_PRESCRIPCION.find((p) => p.clave === clave)!;

test('DL-203 · el preset se lee en la intensidad del plan: RIR, RPE (10 − RIR), % RM por objetivo o sin esfuerzo', () => {
  const h = preset('HIPERTROFIA');
  assert.equal(lineaDelPreset(h, 'RIR'), '4×8-12 RIR 2 · 90 s');
  assert.equal(lineaDelPreset(h, 'RPE'), '4×8-12 RPE 8 · 90 s');
  assert.equal(lineaDelPreset(h, 'PERCENT_RM'), '4×8-12 70 % RM · 90 s');
  assert.equal(lineaDelPreset(h, 'NONE'), '4×8-12 · 90 s');
  assert.equal(detalleDelPreset(h, 'RPE'), '4×8-12 · RPE 8 · 90 s · sin cargas');
  assert.equal(detalleDelPreset(h, 'PERCENT_RM'), '4×8-12 · 70 % RM · 90 s · la carga sale del 1RM');
  assert.equal(detalleDelPreset(preset('TECNICA'), 'NONE'), '3×8 · sin esfuerzo · sin cargas');
  assert.equal(detalleDelPreset(h, 'RIR'), h.detalle, 'en RIR, el de siempre');
  // Los % ratificados por Dirección; Técnica, a ratificar.
  assert.deepEqual(PORCENTAJE_RM_DE_LOS_PRESETS, { HIPERTROFIA: 70, FUERZA: 85, RESISTENCIA: 60, TECNICA: 50 });
  assert.deepEqual(PRESETS_DE_PRESCRIPCION.map((p) => esfuerzoDelPreset(p, 'RPE')), ['RPE 8', 'RPE 8', 'RPE 7', 'RPE 6']);
  assert.deepEqual(PRESETS_DE_PRESCRIPCION.map((p) => esfuerzoDelPreset(p, 'PERCENT_RM')), ['70 % RM', '85 % RM', '60 % RM', '50 % RM']);
  for (const p of PRESETS_DE_PRESCRIPCION) for (const i of ['RIR', 'RPE', 'PERCENT_RM', 'NONE'] as const) assert.deepEqual(terminosProhibidosDeEntrenamientoEn(detalleDelPreset(p, i)), []);
});

test('DL-203 · la intensidad del ejercicio manda sobre la del plan', () => {
  assert.equal(intensidadParaElPreset({ intensity: null }, 'RPE', false), 'RPE', 'sin criterio propio, la del plan');
  assert.equal(intensidadParaElPreset({ intensity: { criterion: 'PERCENT_RM', target: { value: 75 } } }, 'RIR', false), 'PERCENT_RM');
  assert.equal(intensidadParaElPreset({ intensity: { criterion: 'RIR', target: { value: 2 } } }, 'RPE', false), 'RPE', 'un RIR propio se escribe en la notación del plan');
  assert.equal(intensidadParaElPreset({ intensity: { criterion: 'RIR', target: { value: 2 } } }, 'PERCENT_RM', false), 'RIR');
  assert.equal(intensidadParaElPreset({ intensity: null }, 'RIR', true), 'NONE', '«Sin criterio de intensidad» por excepción');
});

test('DL-203 · aplicar en RPE guarda RIR 2 y lo dice como RPE 8; en % RM, el % y sin RIR en las series; sin esfuerzo, sin criterio', () => {
  const h = preset('HIPERTROFIA');
  const base = { exerciseVersionId: 'e', sets: [{ repetitions: { value: 10 }, rir: 1 }], intensity: { criterion: 'RIR', target: { value: 1, reference: null } }, suggestedLoad: { value: 60, unit: 'kg' as const } };
  const rpe = aplicarPresetDeBe(structuredClone(base), h, 'RPE');
  assert.deepEqual(rpe.prescripcion.intensity, { criterion: 'RIR', target: { value: 2, reference: null } }, 'RPE = 10 − RIR: el valor guardado es el RIR');
  assert.deepEqual(rpe.cambio.intensidad, { antes: 'RPE 9', despues: 'RPE 8' });
  assert.equal(rpe.prescripcion.sets.length, 4);

  const pct = aplicarPresetDeBe(structuredClone(base), h, 'PERCENT_RM');
  assert.deepEqual(pct.prescripcion.intensity, { criterion: 'PERCENT_RM', target: { value: 70, reference: null } });
  assert.ok(pct.prescripcion.sets.every((s) => s.rir === undefined), 'en % RM la serie no lleva RIR');
  assert.deepEqual(pct.prescripcion.suggestedLoad, { value: 60, unit: 'kg' }, 'sin 1RM la carga se conserva; con 1RM la recalcula el editor');
  assert.deepEqual(pct.cambio.carga, { texto: '60 kg', revisar: null, delUnoRm: true });
  assert.match(pct.cambio.sePierde[0]!, /^Su criterio RIR 1 pasa a ser 70 % RM$/);
  assert.ok(pct.cambio.sePierde.some((t) => /Serie 1: su RIR propio \(1\) se quita/.test(t)));
  // La referencia del % RM es la del ejercicio de destino.
  const conReferencia = { ...base, intensity: { criterion: 'PERCENT_RM', target: { value: 80, reference: { description: '1RM estimado' } } } };
  assert.deepEqual(aplicarPresetDeBe(conReferencia, h, 'PERCENT_RM').prescripcion.intensity?.target.reference, { description: '1RM estimado' });

  const sin = aplicarPresetDeBe(structuredClone(base), h, 'NONE');
  assert.equal(sin.prescripcion.intensity, null);
  assert.ok(sin.prescripcion.sets.every((s) => s.rir === undefined));
  assert.equal(sin.cambio.intensidad.despues, null);
  // Mutación: sin la intensidad, el preset volvería a decir RIR 2.
  assert.notDeepEqual(aplicarPresetDeBe(structuredClone(base), h, 'RIR').prescripcion.intensity, pct.prescripcion.intensity);
});
