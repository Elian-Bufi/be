import { describe, expect, test } from '@jest/globals';
import { parametrosDelCardio, type PrescripcionConObjetivos } from '@be/domain';
import {
  cardioDeLaPrescripcion,
  cardiosAlReanudar,
  cardiosEnPausa,
  empezarElCardio,
  esCronometroDelCardio,
  leerLaDuracionDelCardio,
  pausarElCardio,
  relojDelCardio,
  segundosAlTerminarElCardio,
  seguirElCardio,
  serieDelCardio,
  TEXTOS_DEL_CARDIO,
  transcurridoDelCardio,
  trasRegistrarElCardio,
} from './cronometro-del-cardio';

/**
 * DL-223 · el cardio en la sesión en curso, sin teléfono: el cronómetro se calcula con la hora de inicio (no con un
 * contador), descuenta las pausas, sigue bien después de un rato con la app atrás y registra solo la duración.
 */
const MIN = 60_000;
const T0 = Date.parse('2026-12-04T10:00:00.000Z');

const prescripcion = (extra: Partial<PrescripcionConObjetivos> = {}): PrescripcionConObjetivos => ({
  prescriptionId: 'rx-cinta',
  order: 1,
  exerciseId: 'ej-cinta',
  exerciseVersionId: 'ejv-cinta',
  exerciseName: 'Correr en cinta',
  image: null,
  sets: [
    {
      setIndex: 1,
      note: null,
      target: { repetitions: null, rir: null, suggestedLoad: null, restSeconds: null },
      targetOrigin: { rir: 'NONE', suggestedLoad: 'NONE', restSeconds: 'NONE' },
    },
  ],
  intensity: null,
  suggestedLoad: null,
  restSeconds: null,
  loadBasis: null,
  repetitionBasis: null,
  professionalParameters: parametrosDelCardio({ duracionMinutos: 30, distancia: { valor: 5, unidad: 'km' }, intensidad: { tipo: 'ZONA', zona: 2 } }),
  note: null,
  ...extra,
});

describe('DL-223 · el cronómetro del cardio', () => {
  test('corre con la hora de inicio: lo que pasó con la app atrás cuenta igual, sin ningún tick', () => {
    const c = empezarElCardio(T0);
    expect(transcurridoDelCardio(c, T0)).toBe(0);
    // 25 minutos después, sin haber redibujado nada en el medio (pantalla apagada).
    expect(transcurridoDelCardio(c, T0 + 25 * MIN)).toBe(25 * MIN);
    expect(relojDelCardio(c, T0 + 25 * MIN + 7_400)).toBe('25:07');
    expect(relojDelCardio(c, T0 + 62 * MIN + 30_000)).toBe('1:02:30');
  });

  test('«Pausa» congela lo medido y «Seguir» abre un tramo nuevo: las pausas no cuentan', () => {
    let c = empezarElCardio(T0);
    c = pausarElCardio(c, T0 + 10 * MIN);
    expect(c).toEqual({ estado: 'en-pausa', acumuladoMs: 10 * MIN });
    // En pausa, el tiempo no corre aunque pase una hora.
    expect(transcurridoDelCardio(c, T0 + 70 * MIN)).toBe(10 * MIN);
    c = seguirElCardio(c, T0 + 70 * MIN);
    expect(transcurridoDelCardio(c, T0 + 85 * MIN)).toBe(25 * MIN);
    // Pausar en pausa y seguir corriendo no cambian nada.
    expect(seguirElCardio(c, T0 + 90 * MIN)).toBe(c);
    const enPausa = pausarElCardio(c, T0 + 90 * MIN);
    expect(pausarElCardio(enPausa, T0 + 99 * MIN)).toBe(enPausa);
  });

  test('una hora que retrocede (se cambió el reloj del teléfono) no resta', () => {
    const c = empezarElCardio(T0);
    expect(transcurridoDelCardio(c, T0 - 5 * MIN)).toBe(0);
    expect(pausarElCardio(c, T0 - 5 * MIN)).toEqual({ estado: 'en-pausa', acumuladoMs: 0 });
  });

  test('«Terminar» redondea a segundos; sin un segundo no hay qué registrar y más de diez horas se escribe', () => {
    expect(segundosAlTerminarElCardio(empezarElCardio(T0), T0 + 32 * MIN + 10_400)).toEqual({ ok: true, segundos: 1930 });
    expect(segundosAlTerminarElCardio(empezarElCardio(T0), T0 + 300)).toEqual({ ok: false, motivo: 'sin-tiempo' });
    expect(segundosAlTerminarElCardio(empezarElCardio(T0), T0 + 10 * 60 * MIN + 1_000)).toEqual({ ok: false, motivo: 'muy-largo' });
    expect(segundosAlTerminarElCardio({ estado: 'en-pausa', acumuladoMs: 30 * MIN }, T0 + 99 * MIN)).toEqual({ ok: true, segundos: 1800 });
  });

  test('la serie del cardio lleva solo la duración: sin carga, repeticiones ni RIR inventados', () => {
    expect(serieDelCardio(1, 1930)).toEqual({ setIndex: 1, load: null, completedRepetitions: null, rir: null, perceivedExertion: null, recordedAs: 'TYPED', durationSeconds: 1930 });
  });

  test('la duración escrita: «32:10», «1:02:30» o segundos; vacío o cero no registran', () => {
    expect(leerLaDuracionDelCardio('32:10')).toEqual({ ok: true, segundos: 1930 });
    expect(leerLaDuracionDelCardio(' 1:02:30 ')).toEqual({ ok: true, segundos: 3750 });
    expect(leerLaDuracionDelCardio('45')).toEqual({ ok: true, segundos: 45 });
    expect(leerLaDuracionDelCardio('')).toEqual({ ok: false, error: TEXTOS_DEL_CARDIO.escribiUnaDuracion });
    expect(leerLaDuracionDelCardio('0')).toEqual({ ok: false, error: TEXTOS_DEL_CARDIO.escribiUnaDuracion });
    expect(leerLaDuracionDelCardio('treinta').ok).toBe(false);
  });

  test('lo guardado en el teléfono se lee con cuidado', () => {
    expect(esCronometroDelCardio({ estado: 'corriendo', desde: T0, acumuladoMs: 0 })).toBe(true);
    expect(esCronometroDelCardio({ estado: 'en-pausa', acumuladoMs: 600_000 })).toBe(true);
    expect(esCronometroDelCardio({ estado: 'en-pausa', acumuladoMs: 600_000, porLaSesion: true })).toBe(true);
    expect(esCronometroDelCardio({ estado: 'en-pausa', acumuladoMs: 600_000, porLaSesion: 'si' })).toBe(false);
    expect(esCronometroDelCardio({ estado: 'corriendo', acumuladoMs: 0 })).toBe(false);
    expect(esCronometroDelCardio({ estado: 'en-pausa', acumuladoMs: -1 })).toBe(false);
    expect(esCronometroDelCardio({ estado: 'otro', acumuladoMs: 0 })).toBe(false);
    expect(esCronometroDelCardio(null)).toBe(false);
  });
});

describe('DL-226 · el cardio con la pausa de la sesión y al registrar', () => {
  test('pausar la sesión pausa el cronómetro que corre: el tiempo en pausa no se suma a la duración', () => {
    const cardio = { 'rx-cinta': empezarElCardio(T0), 'rx-bici': { estado: 'en-pausa', acumuladoMs: 5 * MIN } as const };
    const pausados = cardiosEnPausa(cardio, T0 + 10 * MIN);
    expect(pausados).toEqual({ 'rx-cinta': { estado: 'en-pausa', acumuladoMs: 10 * MIN, porLaSesion: true }, 'rx-bici': { estado: 'en-pausa', acumuladoMs: 5 * MIN } });
    // La sesión estuvo 20 minutos en pausa; al seguir el cardio y terminar 5 minutos después, se registran 15, no 35.
    const cinta = pausados?.['rx-cinta'];
    expect(cinta).toBeDefined();
    if (!cinta) return;
    const siguio = seguirElCardio(cinta, T0 + 30 * MIN);
    expect(segundosAlTerminarElCardio(siguio, T0 + 35 * MIN)).toEqual({ ok: true, segundos: 15 * 60 });
  });

  test('al reanudar sigue solo el cardio que frenó la sesión; el pausado a mano queda en pausa', () => {
    const cardio = { 'rx-cinta': empezarElCardio(T0), 'rx-bici': pausarElCardio(empezarElCardio(T0), T0 + 5 * MIN) };
    const siguen = cardiosAlReanudar(cardiosEnPausa(cardio, T0 + 10 * MIN) ?? undefined, T0 + 30 * MIN);
    expect(siguen).toEqual({ 'rx-cinta': { estado: 'corriendo', desde: T0 + 30 * MIN, acumuladoMs: 10 * MIN }, 'rx-bici': { estado: 'en-pausa', acumuladoMs: 5 * MIN } });
    // Los 20 minutos de la pausa no se suman: 5 minutos después de reanudar son 15.
    expect(segundosAlTerminarElCardio(siguen!['rx-cinta']!, T0 + 35 * MIN)).toEqual({ ok: true, segundos: 15 * 60 });
  });

  test('si no frenó ninguno la sesión, reanudar no pone nada en marcha', () => {
    expect(cardiosAlReanudar(undefined, T0)).toBeNull();
    expect(cardiosAlReanudar({ 'rx-cinta': empezarElCardio(T0) }, T0)).toBeNull();
    // Seguido y vuelto a pausar a mano: ya no es de la sesión.
    const aMano = pausarElCardio(seguirElCardio({ estado: 'en-pausa', acumuladoMs: MIN, porLaSesion: true }, T0), T0 + MIN);
    expect(aMano).toEqual({ estado: 'en-pausa', acumuladoMs: 2 * MIN });
    expect(cardiosAlReanudar({ 'rx-cinta': aMano }, T0 + 2 * MIN)).toBeNull();
  });

  test('sin un cronómetro que corra no hay nada que cambiar', () => {
    expect(cardiosEnPausa(undefined, T0)).toBeNull();
    expect(cardiosEnPausa({}, T0)).toBeNull();
    expect(cardiosEnPausa({ 'rx-cinta': { estado: 'en-pausa', acumuladoMs: MIN } }, T0)).toBeNull();
  });

  test('«Terminar» con la serie ya registrada lo dice y limpia el cronómetro; registrada, sin aviso', () => {
    expect(trasRegistrarElCardio('registrada')).toEqual({ registrado: true, olvidarElCronometro: true, aviso: null });
    expect(trasRegistrarElCardio('repetida')).toEqual({ registrado: false, olvidarElCronometro: true, aviso: TEXTOS_DEL_CARDIO.yaRegistrado });
  });

  test('ningún camino queda callado, y ninguno dice «Escribí cuánto duró» si la duración estaba bien escrita', () => {
    for (const r of ['repetida', 'ocupado', 'sin-sesion'] as const) {
      const despues = trasRegistrarElCardio(r);
      expect(despues.registrado).toBe(false);
      expect(despues.aviso).not.toBeNull();
      expect(despues.aviso).not.toBe(TEXTOS_DEL_CARDIO.escribiUnaDuracion);
      expect(despues.aviso?.toLowerCase()).not.toContain('escribí cuánto duró');
    }
    // Ocupado o sin la sesión, el cronómetro queda como estaba para volver a probar.
    expect(trasRegistrarElCardio('ocupado').olvidarElCronometro).toBe(false);
    expect(trasRegistrarElCardio('sin-sesion').olvidarElCronometro).toBe(false);
  });
});

describe('DL-223 · qué ejercicio va con la tarjeta del cardio', () => {
  test('el cardio del plan: lo indicado en palabras y su serie', () => {
    expect(cardioDeLaPrescripcion(prescripcion())).toEqual({ indicado: '30 min · 5 km · zona 2', setIndex: 1 });
  });

  test('la duración sin indicar se dice así, no como cero', () => {
    const sinDuracion = prescripcion({ professionalParameters: parametrosDelCardio({ duracionMinutos: null, distancia: null, intensidad: null }) });
    expect(cardioDeLaPrescripcion(sinDuracion)?.indicado).toBe('Duración sin indicar');
  });

  test('un ejercicio de fuerza sigue con la tabla de series', () => {
    const fuerza = prescripcion({
      professionalParameters: [],
      sets: [{ setIndex: 1, note: null, target: { repetitions: { value: 8 }, rir: 2, suggestedLoad: { value: 60, unit: 'kg' }, restSeconds: 90 }, targetOrigin: { rir: 'PRESCRIPTION', suggestedLoad: 'PRESCRIPTION', restSeconds: 'PRESCRIPTION' } }],
    } as Partial<PrescripcionConObjetivos>);
    expect(cardioDeLaPrescripcion(fuerza)).toBeNull();
  });
});
