import { beforeAll, describe, expect, test } from '@jest/globals';
import { COPY_REVISIONES_PROPIAS } from '@be/domain';
import { fijarDiaDeReferencia } from './formato';
import { cambiaElPlan, primeraOracion, tarjetaDeRevision, tituloDeLaRevision, type RevisionParaLaTarjeta } from './revision-en-tarjeta';

// Como en `rutina-en-la-sesion.test.ts`: la app no tiene los tipos de Node, y la prueba lee la pantalla.
declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync } = require('fs');
const { join } = require('path');
const fuente = (ruta: string): string => readFileSync(join(__dirname, ruta), 'utf8');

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
    expect(t.enPocasPalabras).toBe('tu plan sigue igual');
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

  test('una revisión con informe («1. Título\nExplicación»): el título del primer hallazgo, no «1.»', () => {
    const informe = '1. El press de banca volvió a subir\nDel 21/5 al 23/7, tu mejor serie quedó en 41,25 kg (A).\n\n2. La sentadilla también\nDe 65 kg a 67,5 kg.';
    expect(primeraOracion(informe)).toBe('El press de banca volvió a subir');
    const t = tarjetaDeRevision(revision({ interpretation: informe, report: { version: 1, findings: 2 } }), ZONA);
    expect(t.observo).toBe('El press de banca volvió a subir');
    expect(t.paraLeer).toContain('El press de banca volvió a subir.');
    // Otros prefijos de lista, y una lista cuyo primer renglón ya es una oración.
    expect(primeraOracion('1) Registraste 6 de 7 días. Bien.')).toBe('Registraste 6 de 7 días.');
    expect(primeraOracion('2. Subiste la carga.\nY el RIR siguió en 2.')).toBe('Subiste la carga.');
    // Un número que no es un prefijo de lista queda como está.
    expect(primeraOracion('12 sesiones en el mes. Muy bien.')).toBe('12 sesiones en el mes.');
    expect(primeraOracion('1.')).toBe('1.');
  });

  test('«Con informe» solo si la revisión trae su informe', () => {
    expect(tarjetaDeRevision(revision(), ZONA).conInforme).toBe(false);
    const t = tarjetaDeRevision(revision({ report: { reportId: 'r' } }), ZONA);
    expect(t.conInforme).toBe(true);
    expect(t.paraLeer).toContain('Con informe.');
  });

  test('el lector dice todo en orden y termina en qué hace tocarla', () => {
    expect(tarjetaDeRevision(revision(), ZONA).paraLeer).toBe(
      'Revisión del 12 nov. Mantener: tu plan sigue igual. Miró del 17 oct al 11 nov. Hizo 11 de las 11 sesiones indicadas. Lic. Julieta Arce. Ver la revisión completa',
    );
  });

  test('la tarjeta y el detalle dicen lo mismo: el título sin la hora y el resultado con la misma frase', () => {
    // El detalle usa `tituloDeLaRevision`, como la tarjeta: «Revisión del 12 nov», sin «· 18:25».
    expect(tituloDeLaRevision('2026-11-12T21:25:00Z', ZONA)).toBe(tarjetaDeRevision(revision(), ZONA).titulo);
    expect(fuente('pantallas/revisiones.tsx')).toContain('<Titulo>{tituloDeLaRevision(r.recordedAt)}</Titulo>');
    // «Mantener · tu plan sigue igual» en la tarjeta; «Tu plan sigue igual.» en el detalle.
    expect(COPY_REVISIONES_PROPIAS.queSignifica.MAINTAIN).toBe('Tu plan sigue igual.');
    const resultados = Object.keys(COPY_REVISIONES_PROPIAS.enPocasPalabras) as (keyof typeof COPY_REVISIONES_PROPIAS.enPocasPalabras)[];
    for (const r of resultados) expect(COPY_REVISIONES_PROPIAS.queSignifica[r].toLocaleLowerCase('es-AR')).toContain(COPY_REVISIONES_PROPIAS.enPocasPalabras[r]);
  });

  test('ubica, no califica: sin «cumplimiento», «adherencia» ni «volumen»', () => {
    const textos = [...Object.values(COPY_REVISIONES_PROPIAS.enPocasPalabras), COPY_REVISIONES_PROPIAS.periodoMirado('1 oct', '2 oct'), COPY_REVISIONES_PROPIAS.conInforme, COPY_REVISIONES_PROPIAS.verLaRevision];
    for (const t of textos) expect(t).not.toMatch(/cumplimiento|adherencia|volumen|racha|puntaje/i);
  });
});
