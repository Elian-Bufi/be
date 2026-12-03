import { describe, expect, test } from '@jest/globals';
import { zonasDeLaSesion, type ZonasDelEjercicio } from './zonas-de-la-sesion';

/** Rediseño de Entrenamiento (maqueta aprobada el 2026-12-03): la silueta de la sesión con las zonas que trabaja. */
const fichas = (pares: Record<string, ZonasDelEjercicio['muscleZones']>): ReadonlyMap<string, ZonasDelEjercicio> => new Map(Object.entries(pares).map(([id, muscleZones]) => [id, { muscleZones }]));

describe('las zonas de una sesión', () => {
  test('se juntan las de sus ejercicios: cada zona una vez, principal si lo es en alguno', () => {
    const z = zonasDeLaSesion(
      [{ exerciseId: 'sentadilla' }, { exerciseId: 'peso-muerto' }],
      fichas({
        sentadilla: [
          { zoneId: 'cuadriceps', role: 'PRIMARY' },
          { zoneId: 'gluteos', role: 'SECONDARY' },
        ],
        'peso-muerto': [
          { zoneId: 'gluteos', role: 'PRIMARY' },
          { zoneId: 'isquios', role: 'PRIMARY' },
          { zoneId: 'erectores', role: 'SECONDARY' },
        ],
      }),
    );
    expect(z?.principales).toEqual(['gluteos', 'cuadriceps', 'isquios']);
    // Cada vista dibuja las suyas: cuádriceps de frente; glúteos e isquiotibiales de espalda.
    expect(z?.porVista).toEqual({ ANTERIOR: ['cuadriceps'], POSTERIOR: ['gluteos', 'isquios'] });
    expect(z?.paraLeer).toBe('Zonas que trabaja: Glúteos, Cuádriceps y Isquiotibiales. Secundarias: Erectores espinales (capa profunda).');
    expect(z?.ejerciciosSinZonas).toBe(0);
  });

  test('deltoides y antebrazo se dibujan en las dos vistas', () => {
    const z = zonasDeLaSesion([{ exerciseId: 'press' }], fichas({ press: [{ zoneId: 'deltoides', role: 'PRIMARY' }] }));
    expect(z?.porVista).toEqual({ ANTERIOR: ['deltoides'], POSTERIOR: ['deltoides'] });
  });

  test('sin principales, sin silueta (una vacía diría que no trabaja nada); lo desconocido no se dibuja', () => {
    expect(zonasDeLaSesion([{ exerciseId: 'a' }], fichas({ a: [{ zoneId: 'gemelos', role: 'SECONDARY' }] }))).toBeNull();
    expect(zonasDeLaSesion([{ exerciseId: 'a' }], fichas({ a: [{ zoneId: 'no-es-una-zona', role: 'PRIMARY' }] }))).toBeNull();
    expect(zonasDeLaSesion([{ exerciseId: 'a' }], new Map())).toBeNull();
  });

  test('cuenta los ejercicios sin zonas o sin ficha', () => {
    const z = zonasDeLaSesion([{ exerciseId: 'a' }, { exerciseId: 'b' }, { exerciseId: 'c' }], fichas({ a: [{ zoneId: 'pectoral', role: 'PRIMARY' }], b: [] }));
    expect(z?.ejerciciosSinZonas).toBe(2);
    expect(z?.paraLeer).toBe('Zonas que trabaja: Pectoral.');
  });
});
