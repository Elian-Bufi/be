/**
 * La línea de la sesión en curso en Inicio («Sentadilla trasera con barra · serie 2») usa el número efectivo, igual que la
 * sesión: con dos series de calentamiento antes, la cuarta posición es la serie 2, no la «serie 4» (crítica del 14/12).
 */
import { describe, expect, test } from '@jest/globals';
import { lineaDeLaSerie } from './sesion-en-curso';

type Local = Parameters<typeof lineaDeLaSerie>[0];

function corrida(setIndex: number): Local {
  return {
    foco: { prescriptionId: 'p1', setIndex },
    sesion: {
      prescriptions: [
        {
          prescriptionId: 'p1',
          exerciseName: 'Sentadilla trasera con barra',
          sets: [
            { setIndex: 1, setKind: 'WARM_UP' },
            { setIndex: 2, setKind: 'WARM_UP' },
            { setIndex: 3, setKind: 'WORKING' },
            { setIndex: 4, setKind: 'WORKING' },
            { setIndex: 5, setKind: 'WORKING' },
          ],
        },
      ],
    },
  } as unknown as Local;
}

describe('la serie de la sesión en curso, en Inicio', () => {
  test('una de calentamiento se nombra como tal', () => {
    expect(lineaDeLaSerie(corrida(2))).toBe('Sentadilla trasera con barra · calentamiento');
  });

  test('las efectivas se numeran sin contar el calentamiento', () => {
    expect(lineaDeLaSerie(corrida(3))).toBe('Sentadilla trasera con barra · serie 1');
    expect(lineaDeLaSerie(corrida(4))).toBe('Sentadilla trasera con barra · serie 2');
  });

  test('sin calentamiento, el número es la posición, como antes', () => {
    const local = corrida(2) as unknown as { sesion: { prescriptions: { sets: { setKind: string }[] }[] } };
    for (const s of local.sesion.prescriptions[0]!.sets) s.setKind = 'WORKING';
    expect(lineaDeLaSerie(local as unknown as Local)).toBe('Sentadilla trasera con barra · serie 2');
  });
});
