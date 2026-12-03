import { describe, expect, test } from '@jest/globals';
import { ayudaVigente, registrarAyuda, suscribirseALaAyuda } from './ayuda-en-la-cabecera';

/** 0.36 · A (Dirección, 2026-12-03): la ayuda de la pantalla donde está la persona, para el (?) de la cabecera. */
const pasos = [
  { titulo: 'Uno', texto: 'Primero.' },
  { titulo: 'Dos', texto: 'Después.' },
];

describe('la ayuda de la pantalla, para la cabecera', () => {
  test('sin ninguna registrada, no hay ayuda (y la cabecera no muestra el (?))', () => {
    expect(ayudaVigente()).toBeNull();
  });

  test('la última registrada es la que se ve; al irse, vuelve la de abajo; avisa cada cambio', () => {
    let avisos = 0;
    const dejar = suscribirseALaAyuda(() => avisos++);
    const quitarLaDeLaPantalla = registrarAyuda(() => ({ titulo: 'Cómo ver tu evolución', pasos }));
    expect(ayudaVigente()?.titulo).toBe('Cómo ver tu evolución');
    const quitarLaDeLaTabla = registrarAyuda(() => ({ titulo: 'Cómo se registra', pasos }));
    expect(ayudaVigente()?.titulo).toBe('Cómo se registra');
    quitarLaDeLaTabla();
    expect(ayudaVigente()?.titulo).toBe('Cómo ver tu evolución');
    quitarLaDeLaPantalla();
    expect(ayudaVigente()).toBeNull();
    expect(avisos).toBe(4);
    dejar();
  });

  test('se lee al abrir: lo que cambió en la pantalla está al día; una que no tiene en este momento no tapa a la de abajo', () => {
    let notacion = 'RIR';
    const quitarA = registrarAyuda(() => ({ titulo: 'A', pasos }));
    const quitarB = registrarAyuda(() => (notacion === 'RPE' ? { titulo: `B con ${notacion}`, pasos } : null));
    expect(ayudaVigente()?.titulo).toBe('A');
    notacion = 'RPE';
    expect(ayudaVigente()?.titulo).toBe('B con RPE');
    quitarB();
    quitarA();
  });
});
