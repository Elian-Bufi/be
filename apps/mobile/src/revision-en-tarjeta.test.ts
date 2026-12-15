import { beforeAll, describe, expect, test } from '@jest/globals';
import { COPY_REVISIONES_PROPIAS } from '@be/domain';
import { fijarDiaDeReferencia } from './formato';
import { cambiaElPlan, primeraOracion, tarjetaDeRevision, type RevisionParaLaTarjeta } from './revision-en-tarjeta';

/** Crítica de Elián del 15/12 (Carolina R., en test): las tarjetas de «Tus revisiones» dicen de un vistazo qué pasó. */
const ZONA = 'America/Argentina/Buenos_Aires';
const APLICACION = { appliedAt: '2026-11-12T21:30:00Z', eventId: 'e', type: 'CONTINUIDAD' as const, processId: 'p', processStateAfter: 'ABIERTO' as const, createdPlanId: null, createdObjectiveVersionId: null };

const revision = (o: Partial<RevisionParaLaTarjeta> = {}): RevisionParaLaTarjeta => ({
  recordedAt: '2026-11-12T21:25:00Z',
  result: 'MAINTAIN',
  period: { start: '2026-10-17', end: '2026-11-11', timeZone: ZONA },
  interpretation: 'Hizo 11 de las 11 sesiones indicadas. Las cargas se mantienen: el peso muerto rumano sigue en 45 kg.',
  author: { identityId: 'a', displayName: 'Lic. Julieta Arce' },
  application: APLICACION,
  ...o,
});

describe('la tarjeta de una revisión', () => {
  // El año se escribe solo si no es el del día de la API: la prueba fija ese día.
  beforeAll(() => fijarDiaDeReferencia('2026-12-15'));
  test('la fecha sin la hora, el resultado con su significado corto y el período mirado', () => {
    const t = tarjetaDeRevision(revision(), ZONA);
    expect(t.titulo).toBe('Revisión del 12 nov');
    expect(t.titulo).not.toMatch(/\d{2}:\d{2}/);
    expect(t.resultado).toBe('Mantener');
    expect(t.enPocasPalabras).toBe('tu plan siguió igual');
    expect(t.periodo).toBe('Miró del 17 oct al 11 nov');
    expect(t.profesional).toBe('Lic. Julieta Arce');
  });

  test('con Mantener no dice «Se aplicó», aunque la revisión esté aplicada; tampoco con otra fecha de revisión', () => {
    for (const result of ['MAINTAIN', 'RESCHEDULE_REVIEW'] as const) {
      const t = tarjetaDeRevision(revision({ result }), ZONA);
      expect(t.aplicacion).toBeNull();
      expect(t.paraLeer).not.toMatch(/aplic/i);
      expect(cambiaElPlan(result)).toBe(false);
    }
  });

  test('si el resultado cambia el plan, dice desde cuándo se aplicó o que todavía no', () => {
    expect(tarjetaDeRevision(revision({ result: 'ADJUST' }), ZONA).aplicacion).toBe('Se aplicó el 12 nov.');
    expect(tarjetaDeRevision(revision({ result: 'ADJUST', application: null }), ZONA).aplicacion).toBe(COPY_REVISIONES_PROPIAS.sinAplicar);
    for (const result of ['ADJUST', 'REPLACE', 'CHANGE_OBJECTIVE', 'FINALIZE'] as const) expect(cambiaElPlan(result)).toBe(true);
    expect(tarjetaDeRevision(revision({ result: 'ADJUST' }), ZONA).enPocasPalabras).toBe('una versión ajustada de tu plan');
  });

  test('de «Qué observó», solo la primera oración', () => {
    expect(tarjetaDeRevision(revision(), ZONA).observo).toBe('Hizo 11 de las 11 sesiones indicadas.');
    expect(tarjetaDeRevision(revision({ interpretation: '   ' }), ZONA).observo).toBeNull();
  });

  test('la primera oración no se corta en una abreviatura, en un decimal ni sin un final', () => {
    expect(primeraOracion('La Lic. Arce vio 47.5 kg en la sentadilla. Después bajó.')).toBe('La Lic. Arce vio 47.5 kg en la sentadilla.');
    expect(primeraOracion('¿Cómo dormiste? Anotaste poco.')).toBe('¿Cómo dormiste?');
    expect(primeraOracion('Registró todas las comidas\nde la semana')).toBe('Registró todas las comidas de la semana');
    expect(primeraOracion('Subió la carga… Y el RIR siguió en 2.')).toBe('Subió la carga…');
  });

  test('«Con informe» solo si la revisión trae su informe', () => {
    expect(tarjetaDeRevision(revision(), ZONA).conInforme).toBe(false);
    const t = tarjetaDeRevision(revision({ report: { reportId: 'r' } }), ZONA);
    expect(t.conInforme).toBe(true);
    expect(t.paraLeer).toContain('Con informe.');
  });

  test('el lector dice todo en orden y termina en qué hace tocarla', () => {
    expect(tarjetaDeRevision(revision(), ZONA).paraLeer).toBe(
      'Revisión del 12 nov. Mantener: tu plan siguió igual. Miró del 17 oct al 11 nov. Hizo 11 de las 11 sesiones indicadas. Lic. Julieta Arce. Ver la revisión completa',
    );
  });

  test('ubica, no califica: sin «cumplimiento», «adherencia» ni «volumen»', () => {
    const textos = [...Object.values(COPY_REVISIONES_PROPIAS.enPocasPalabras), COPY_REVISIONES_PROPIAS.periodoMirado('1 oct', '2 oct'), COPY_REVISIONES_PROPIAS.conInforme, COPY_REVISIONES_PROPIAS.verLaRevision];
    for (const t of textos) expect(t).not.toMatch(/cumplimiento|adherencia|volumen|racha|puntaje/i);
  });
});
