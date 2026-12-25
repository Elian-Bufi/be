import { describe, expect, test } from '@jest/globals';
import type { ChequeoPropio } from '@be/domain';
import { dosFotos, fotosDeLaPose, posesConFotos } from './comparar-fotos';

const chequeo = (takenOn: string, poses: readonly ('FRONT' | 'SIDE' | 'BACK')[]) => ({ checkInId: `ch-${takenOn}`, takenOn, photos: poses.map((pose) => ({ photoId: `${takenOn}-${pose}`, pose, thumbnail: 't', image: 'i' })) }) as unknown as ChequeoPropio;
// La API los trae del más nuevo al más viejo.
const CHEQUEOS = [chequeo('2026-11-27', ['FRONT', 'SIDE']), chequeo('2026-10-02', ['FRONT']), chequeo('2026-08-01', ['FRONT', 'BACK'])];

describe('Antes y ahora', () => {
  test('cada pose por fecha, y solo las que tienen fotos', () => {
    expect(fotosDeLaPose(CHEQUEOS, 'FRONT').map((f) => f.fecha)).toEqual(['2026-08-01', '2026-10-02', '2026-11-27']);
    expect(posesConFotos(CHEQUEOS)).toHaveLength(3);
    expect(posesConFotos([CHEQUEOS[1]!])).toEqual(['FRONT']);
  });

  test('sin elegir, la primera y la última; con una sola foto no hay comparación', () => {
    const f = fotosDeLaPose(CHEQUEOS, 'FRONT');
    expect(dosFotos(f, null, null)).toEqual({ antes: 0, ahora: 2 });
    expect(dosFotos(f.slice(0, 1), null, null)).toBeNull();
  });

  test('nunca son la misma foto ni se dan vuelta', () => {
    const f = fotosDeLaPose(CHEQUEOS, 'FRONT');
    expect(dosFotos(f, '2026-11-27-FRONT', null)).toEqual({ antes: 1, ahora: 2 });
    expect(dosFotos(f, '2026-10-02-FRONT', '2026-08-01-FRONT')).toEqual({ antes: 1, ahora: 2 });
    expect(dosFotos(f, 'borrada', 'borrada')).toEqual({ antes: 0, ahora: 2 });
  });
});
