import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FUENTES_DE_LAS_AREAS } from './fuentes-areas';
import { controlDespuesDeLaDosis, densitometriaConCorticoides, diasComiendoMenosDeLaMitad, DIAS_PARA_AVISAR, hombroDeSuEdad, ratoSinComer, sesionesQueQuedan, tomaDeHoy, type DiaDeComidas } from './mesas';

const dias = (...kcal: readonly (number | null)[]): readonly DiaDeComidas[] => kcal.map((k, i) => ({ fecha: `2026-12-${String(i + 1).padStart(2, '0')}`, kcal: k }));

test('cada fuente de las mesas tiene de quién es, su dirección y la cita', () => {
  for (const [id, f] of Object.entries(FUENTES_DE_LAS_AREAS)) {
    assert.ok(f.quien && f.titulo && f.anio >= 2000, id);
    assert.match(f.url, /^https:\/\//, id);
    assert.ok(f.cita.length > 25, id);
  }
});

test('la presión de hoy: dos tomas, una tercera si difieren más de 10 o de 5, y el promedio sin redondear', () => {
  const p = (alta: number, baja: number) => ({ alta, baja });
  const una = tomaDeHoy([p(140, 85)]);
  assert.ok(!una.ok && /dos tomas/.test(una.motivo));
  const justo = tomaDeHoy([p(140, 85), p(130, 80)]);
  assert.ok(justo.ok && !justo.faltaOtra, 'justo 10 y 5 no pasa');
  assert.ok((tomaDeHoy([p(141, 85), p(130, 85)]) as { faltaOtra?: boolean }).faltaOtra);
  assert.ok((tomaDeHoy([p(140, 86), p(140, 80)]) as { faltaOtra?: boolean }).faltaOtra);
  const tres = tomaDeHoy([p(150, 90), p(138, 84), p(140, 86)]);
  assert.ok(tres.ok && !tres.faltaOtra);
  assert.deepEqual(tres.ok && tres.promedio, { alta: 142.7, baja: 86.7 });
  assert.ok(!tomaDeHoy([p(80, 140), p(140, 80)]).ok && !tomaDeHoy([p(NaN, 80), p(140, 80)]).ok);
});

test('el hombro de su edad: la fila de la tabla, y afuera de la tabla no inventa', () => {
  const m = hombroDeSuEdad(63, 'mujer');
  assert.ok(m.ok);
  assert.deepEqual([m.mediana, m.mitad, m.edades, m.personas], [142, [130, 155], '60 a 64 años', 55]);
  const v = hombroDeSuEdad(64, 'varon');
  assert.ok(v.ok && v.mediana === 148, 'la otra tabla');
  assert.ok(hombroDeSuEdad(65, 'mujer').ok && !hombroDeSuEdad(54, 'mujer').ok && !hombroDeSuEdad(80, 'mujer').ok && !hombroDeSuEdad(NaN, 'mujer').ok);
  const s = hombroDeSuEdad(63, null);
  assert.ok(!s.ok && /sexo registrado/.test(s.motivo));
});

test('las sesiones que quedan nunca dan menos de cero', () => {
  const r = (n: number) => sesionesQueQuedan({ hechasEsteAnio: n });
  const v = r(20);
  assert.ok(v.ok && v.cubre === 25 && v.quedan === 5);
  const p = r(31);
  assert.ok(p.ok && p.quedan === 0);
  assert.ok(!r(-1).ok && !r(2.5).ok && !r(NaN).ok);
});

test('comer menos de la mitad: avisa después de tres días, no en el tercero', () => {
  const van = (...k: readonly (number | null)[]) => {
    const r = diasComiendoMenosDeLaMitad({ dias: dias(...k), habitual: 1600 });
    assert.ok(r.ok);
    return r;
  };
  assert.deepEqual(van(1500, 700, 600, 790, 1500), { ok: true, masLargo: 3, ahora: 0, avisar: false, sinAnotar: 0 });
  assert.equal(van(700, 600, 790, 500).avisar, true);
  assert.equal(van(800, 800, 800, 800).masLargo, 0, 'la mitad justa no es menos de la mitad');
  assert.equal(DIAS_PARA_AVISAR, 3);
});

test('un día sin anotar no es un cero: no suma, y tampoco tapa los de al lado', () => {
  const r = diasComiendoMenosDeLaMitad({ dias: dias(null, null, null, null, null), habitual: 1600 });
  assert.ok(r.ok && r.masLargo === 0 && !r.avisar && r.sinAnotar === 5);
  const t = diasComiendoMenosDeLaMitad({ dias: dias(700, 600, null, 500, 400), habitual: 1600 });
  assert.ok(t.ok && t.masLargo === 4 && t.avisar);
  assert.ok(!diasComiendoMenosDeLaMitad({ dias: [], habitual: 1600 }).ok && !diasComiendoMenosDeLaMitad({ dias: dias(1), habitual: 0 }).ok && !diasComiendoMenosDeLaMitad({ dias: dias(-3), habitual: 1600 }).ok);
});

test('el rato más largo sin comer da la vuelta a la noche', () => {
  assert.deepEqual(ratoSinComer(['13:00', '08:00', '21:00', '17:00']), { ok: true, minutos: 660, desde: '21:00', hasta: '08:00' });
  const r = ratoSinComer(['06:00', '22:00']);
  assert.ok(r.ok && r.minutos === 960 && r.desde === '06:00');
  assert.ok(!ratoSinComer(['08:00']).ok && !ratoSinComer(['8', '25:00']).ok);
});

test('después de cambiar la dosis: el análisis de antes, o del mismo día, no cuenta', () => {
  const r = (...medidas: readonly string[]) => controlDespuesDeLaDosis({ cambio: '2026-06-29', antesDe: '2026-08-24', medidas, hoy: '2026-12-31' });
  const falta = r('2026-06-15', '2026-06-29');
  assert.ok(falta.ok && falta.falta && falta.semanas === 26 && falta.semanasDeAtraso === 18);
  const esta = r('2026-06-15', '2026-08-20');
  assert.ok(esta.ok && !esta.falta && esta.semanasDeAtraso === 0);
  const futura = r('2027-01-10');
  assert.ok(futura.ok && futura.falta, 'uno con fecha de mañana todavía no está');
  const aTiempo = controlDespuesDeLaDosis({ cambio: '2026-12-01', antesDe: '2027-01-20', medidas: [], hoy: '2026-12-31' });
  assert.ok(aTiempo.ok && aTiempo.falta && aTiempo.semanasDeAtraso === 0, 'todavía no venció');
  assert.ok(!controlDespuesDeLaDosis({ cambio: '2026-06-31', antesDe: '2026-08-24', medidas: [], hoy: '2026-12-31' }).ok);
  assert.ok(!controlDespuesDeLaDosis({ cambio: '2026-06-29', antesDe: '2026-05-01', medidas: [], hoy: '2026-12-31' }).ok);
});

test('la densitometría con corticoides: se pasó solo si ya lleva más de un año y no hubo otra', () => {
  const r = (ultima: string, corticoideDesde: string) => densitometriaConCorticoides({ ultima, corticoideDesde, hoy: '2026-12-31' });
  const nora = r('2021-08-19', '2025-11-24');
  assert.ok(nora.ok && nora.mesesConCorticoide === 13 && nora.pasada);
  const reciente = r('2026-10-01', '2025-11-24');
  assert.ok(reciente.ok && !reciente.pasada);
  const recienEmpieza = r('2021-08-19', '2026-10-01');
  assert.ok(recienEmpieza.ok && !recienEmpieza.pasada);
  assert.ok(!r('2027-02-01', '2025-11-24').ok && !r('', '2025-11-24').ok);
});
