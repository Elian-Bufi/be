/**
 * DL-209, lo del profesional: pasos, peso declarado y horas de sueño como series de «Analizar» y «Patrones».
 * TEST-DIA-G01 a G05; cada una dice la mutación que la tiene que hacer fallar.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReferenciaDeMetricaSchema } from './contratos-analisis';
import { granoDeObservacion } from './metricas-del-analisis';
import { partesDeLaCobertura, resumirPeriodo } from './series-del-analisis';
import { accesoALaSerie, composicionPermitida, serieDisponible, seriesOfrecidas, type AccesoDeLaPersona, type SerieDisponible } from './series-disponibles';
import { PROCEDENCIA_DEL_REGISTRO_DIARIO, SERIES_DEL_REGISTRO_DIARIO, SIN_HABITOS_COMPARTIDOS, serieDelRegistroDiario, type DiaDelRegistroLeido } from './series-disponibles-registro-diario';
import { FRASE_DE_LA_COINCIDENCIA, terminosProhibidosEnUnGrafico } from './vocabulario-de-los-graficos';

const serie = (id: string, unidad?: string): SerieDisponible => {
  const s = serieDisponible(id, unidad);
  assert.ok(s, `el catálogo no tiene ${id}`);
  return s;
};
const SIN_PROPIOS = { NUTRICION: false, ENTRENAMIENTO: false, ANTROPOMETRIA: false } as const;
const acceso = (alcances: AccesoDeLaPersona['alcances'], habitosCompartidos?: boolean): AccesoDeLaPersona => ({ alcances, propios: SIN_PROPIOS, ...(habitosCompartidos === undefined ? {} : { habitosCompartidos }) });
const DEL_REGISTRO = ['registro-diario.pasos', 'registro-diario.peso-declarado', 'registro-diario.sueno'];
const dia = (date: string, steps: number | null, weightKg: number | null, sleepHours: number | null): DiaDelRegistroLeido => ({ date, steps, weightKg, sleepHours });

test('TEST-DIA-G01 · las tres series: su unidad, su procedencia y su fuente API-DIA-03; el peso declarado no es el de la toma (mutación: el peso declarado como antropometria.peso)', () => {
  assert.deepEqual(
    SERIES_DEL_REGISTRO_DIARIO.map((s) => [s.id, s.definicion.nombreCorto, s.definicion.unidad, s.fuente.tipo === 'REGISTRO_DIARIO' ? s.fuente.campo : null]),
    [
      ['registro-diario.pasos', 'Pasos', 'pasos', 'steps'],
      ['registro-diario.peso-declarado', 'Peso declarado', 'kg', 'weightKg'],
      ['registro-diario.sueno', 'Sueño', 'h', 'sleepHours'],
    ],
  );
  for (const s of SERIES_DEL_REGISTRO_DIARIO) {
    assert.equal(s.definicion.area, 'REGISTRO_DIARIO');
    assert.equal(s.definicion.proyeccion, null, `${s.id} no sale de API-PRJ-01`);
    assert.equal(granoDeObservacion(s.definicion), 'DAY');
    assert.deepEqual(s.granos, ['DAY']);
    assert.equal(s.ejeX, 'FECHA');
    assert.deepEqual(s.acceso, { alcances: [], caso: 'HABITOS_COMPARTIDOS', soloProfesional: false });
    assert.equal(s.fuente.tipo === 'REGISTRO_DIARIO' && s.fuente.operacion, 'API-DIA-03');
    assert.equal(s.estado, 'OFRECIDA');
    assert.equal(s.metodo, null);
  }
  const declarado = serie('registro-diario.peso-declarado');
  const deLaToma = serie('antropometria.peso', 'kg');
  assert.notEqual(declarado.id, deLaToma.id);
  assert.match(declarado.definicion.explicacion, /No es el peso de una toma/);
  // Comparten familia y unidad: superpuestos van en el mismo eje, con la misma escala, cada uno con su marca.
  assert.equal(declarado.definicion.familia, deLaToma.definicion.familia);
  assert.equal(declarado.marca, 'MEDIDO_O_CALCULADO');
});

test('TEST-DIA-G02 · se ofrecen solo si la persona le comparte sus hábitos; ningún alcance las abre (mutación: ofrecerlas con NUTRICION)', () => {
  const todas = ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'] as const;
  const ids = (a: AccesoDeLaPersona) => seriesOfrecidas(a).map((s) => s.id).filter((id) => id.startsWith('registro-diario.'));
  assert.deepEqual(ids(acceso(todas)), [], 'sin leer los hábitos, no');
  assert.deepEqual(ids(acceso(todas, false)), [], 'con un 404 de API-DIA-03, no');
  assert.deepEqual(ids(acceso([], true)), DEL_REGISTRO, 'con los hábitos y sin ningún alcance, sí');
  assert.deepEqual(ids(acceso(todas, true)), DEL_REGISTRO);
  // Lo de las áreas no cambia por los hábitos.
  assert.ok(!seriesOfrecidas(acceso([], true)).some((s) => s.definicion.area !== 'REGISTRO_DIARIO'));
  assert.equal(accesoALaSerie(serie('registro-diario.sueno'), acceso([], true)), true);
  assert.equal(accesoALaSerie(serie('nutricion.energia'), acceso([], true)), false);
  assert.match(SIN_HABITOS_COMPARTIDOS, /te comparte sus hábitos/);
});

test('TEST-DIA-G03 · un día sin dato no es un punto y corta la línea; los pasos de hoy van en curso (mutación: un null como 0)', () => {
  const dias = [
    dia('2026-11-30', 9000, 72.4, 7.5),
    dia('2026-12-01', 4000, null, 6.25),
    dia('2026-11-28', 8000, null, null),
    dia('2026-11-20', 1, 1, 1), // fuera del período
    dia('2026-12-02', 1200, 72.1, 8),
  ];
  const periodo = { desde: '2026-11-26', hasta: '2026-12-02', hoy: '2026-12-02' };
  const pasos = serieDelRegistroDiario(serie('registro-diario.pasos'), dias, periodo);
  assert.deepEqual(pasos.points.map((p) => [p.date, p.value, p.segment, p.partialBucket]), [
    ['2026-11-28', 8000, 't1', false],
    ['2026-11-30', 9000, 't2', false],
    ['2026-12-01', 4000, 't2', false],
    ['2026-12-02', 1200, 't2', true],
  ]);
  assert.deepEqual(pasos.gaps.map((g) => [g.from, g.to, g.days]), [
    ['2026-11-26', '2026-11-27', 2],
    ['2026-11-29', '2026-11-29', 1],
  ]);
  assert.equal(pasos.segments[1]?.breakReason, 'Un día sin dato corta la línea.');
  assert.ok(pasos.points.every((p) => p.dataClass === 'REPORTED' && p.detail.some((d) => d.value === PROCEDENCIA_DEL_REGISTRO_DIARIO)));
  const peso = serieDelRegistroDiario(serie('registro-diario.peso-declarado'), dias, periodo);
  assert.deepEqual(peso.points.map((p) => [p.date, p.value, p.segment, p.partialBucket]), [
    ['2026-11-30', 72.4, 't1', false],
    ['2026-12-02', 72.1, 't2', false],
  ]);
  assert.equal(peso.unit, 'kg');
  const sueno = serieDelRegistroDiario(serie('registro-diario.sueno'), dias, periodo);
  assert.deepEqual(sueno.points.map((p) => p.value), [7.5, 6.25, 8]);
  assert.equal(sueno.gaps.at(-1)?.to, '2026-11-29');
  assert.deepEqual(serieDelRegistroDiario(serie('registro-diario.sueno'), [], periodo).gaps, [{ from: '2026-11-26', to: '2026-12-02', days: 7, state: 'NO_DATA' }]);
  assert.throws(() => serieDelRegistroDiario(serie('nutricion.energia'), dias, periodo));
});

test('TEST-DIA-G04 · el resumen es la media de los días con dato, sin hoy en curso; con otra área, la frase de la coincidencia (mutación: contar los huecos como cero)', () => {
  const dias = [dia('2026-11-28', 8000, null, null), dia('2026-11-30', 9000, null, null), dia('2026-12-02', 1000, null, null)];
  const pasos = serie('registro-diario.pasos');
  const s = serieDelRegistroDiario(pasos, dias, { desde: '2026-11-26', hasta: '2026-12-02', hoy: '2026-12-02' });
  const r = resumirPeriodo(s, pasos.definicion, '2026-11-26', '2026-12-02', '2026-12-02');
  assert.equal(r.valor, 8500);
  assert.equal(r.n, 2);
  assert.equal(partesDeLaCobertura(r)[0], '7 días: 2 con valor');
  // Superpuestas: el peso declarado y el de la toma en un eje; pasos y sueño, uno a cada lado.
  const conLaToma = composicionPermitida(
    [
      { serie: serie('registro-diario.peso-declarado'), unidad: 'kg' },
      { serie: serie('antropometria.peso', 'kg'), unidad: 'kg' },
    ],
    'OVERLAY',
  );
  assert.equal(conLaToma.ejesY.length, 1);
  assert.equal(conLaToma.frase, FRASE_DE_LA_COINCIDENCIA, 'son dos áreas: coincidir no es causar');
  const dos = composicionPermitida(
    [
      { serie: pasos, unidad: 'pasos' },
      { serie: serie('registro-diario.sueno'), unidad: 'h' },
    ],
    'OVERLAY',
  );
  assert.deepEqual(dos.ejesY.map((e) => [e.lado, e.unidad]), [['IZQUIERDA', 'pasos'], ['DERECHA', 'h']]);
  assert.equal(composicionPermitida([{ serie: pasos, unidad: 'pasos' }, { serie: serie('nutricion.energia'), unidad: 'kcal' }], 'PANELS').frase, FRASE_DE_LA_COINCIDENCIA);
});

test('TEST-DIA-G05 · los textos no traen metas ni juicios, y una vista guarda los identificadores (mutación: «meta de pasos»)', () => {
  for (const s of SERIES_DEL_REGISTRO_DIARIO) {
    const d = s.definicion;
    for (const t of [d.nombre, d.nombreCorto, d.explicacion, d.comoSeCalcula, d.ausencias, ...d.limites, PROCEDENCIA_DEL_REGISTRO_DIARIO, SIN_HABITOS_COMPARTIDOS]) {
      assert.deepEqual(terminosProhibidosEnUnGrafico(t, ['REGISTRO_DIARIO']), [], `${s.id}: «${t}»`);
    }
  }
  assert.deepEqual(terminosProhibidosEnUnGrafico('La meta de pasos', ['REGISTRO_DIARIO']), ['meta']);
  assert.deepEqual(terminosProhibidosEnUnGrafico('Un peso ideal', ['REGISTRO_DIARIO']), ['ideal']);
  assert.ok(terminosProhibidosEnUnGrafico('El sueño recomendado', ['NUTRICION', 'REGISTRO_DIARIO']).includes('recomendado'), 'la lista del registro diario también cuenta junto a otra área');
  for (const id of DEL_REGISTRO) assert.ok(ReferenciaDeMetricaSchema.safeParse({ metricId: id, exerciseKey: null, setIndex: null, unit: null }).success, id);
  assert.equal(ReferenciaDeMetricaSchema.safeParse({ metricId: 'registro-diario.Pasos', exerciseKey: null, setIndex: null, unit: null }).success, false);
});
