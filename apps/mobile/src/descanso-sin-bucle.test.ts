import { describe, expect, it } from '@jest/globals';
import { filaDeAcciones } from './descanso-automatico';
import { crearAlmacenDeLaFila } from './almacen-de-la-fila';

// 0.38.0-candidata.1: tildar una serie empezaba el descanso y la sesión se caía con «Maximum update depth exceeded».
// Cada dibujo leía el reloj con otros milisegundos, la barra del descanso cambiaba su llenado, la fila publicada cambiaba,
// App.tsx volvía a dibujar la sesión y así sin fin. Dentro de un mismo segundo, la fila tiene que ser la misma.
const base = { pausada: false, abierta: null, prescriptionId: 'p1', siguienteSinRegistrar: 2, siguiente: null, quedaPorRegistrar: true } as const;
const conDescanso = (ms: number) => filaDeAcciones({ ...base, descanso: { ms, recomendadoS: 90, numero: 1 } });

describe('la línea del descanso no arma un bucle de dibujos', () => {
  it('dentro de un mismo segundo da la misma fila', () => {
    expect(JSON.stringify(conDescanso(42_013))).toBe(JSON.stringify(conDescanso(42_987)));
  });

  it('el almacén avisa una sola vez por segundo aunque la sesión se dibuje muchas veces', () => {
    const almacen = crearAlmacenDeLaFila<{ datos: unknown; ocupado: boolean; acciones: unknown }>();
    const acciones = { current: {} };
    let avisos = 0;
    almacen.suscribir(() => avisos++);
    for (let ms = 42_000; ms < 43_000; ms += 7) almacen.fijar({ datos: conDescanso(ms), ocupado: false, acciones });
    expect(avisos).toBe(1);
    almacen.fijar({ datos: conDescanso(43_001), ocupado: false, acciones });
    expect(avisos).toBe(2);
  });

  it('la barra sigue llenándose por segundo', () => {
    expect(conDescanso(45_500).descanso?.llenado).toBeCloseTo(45 / 90);
  });
});
