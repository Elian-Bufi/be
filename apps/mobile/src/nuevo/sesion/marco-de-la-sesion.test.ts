import { describe, expect, test } from '@jest/globals';
import { crearMarcoDeLaSesion, type AccionesDelMarco, type DatosDelMarco, type LoPublicado } from './marco-de-la-sesion';

const datos = (texto: string, tiempo = '3 min'): DatosDelMarco => ({
  pie: { tramos: ['hecha', 'actual', 'falta'], cuenta: '1 de 3 series registradas en la sesión', boton: { texto }, nota: null, ocupado: false, deshabilitado: false },
  mando: { tiempo, paraLeer: `Tiempo de la sesión: ${tiempo}`, pausada: false, conTerminar: true },
});
const acciones = (): { current: AccionesDelMarco } => ({ current: { principal: () => undefined, pausa: () => undefined, terminar: () => undefined } });
const publicado = (d: DatosDelMarco, a: LoPublicado['acciones']): LoPublicado => ({ datos: d, acciones: a });

describe('lo que la sesión pone en el marco', () => {
  test('avisa solo si cambia lo que se ve: la sesión se dibuja una vez por segundo y el marco no la sigue', () => {
    const marco = crearMarcoDeLaSesion();
    let avisos = 0;
    marco.suscribir(() => (avisos += 1));
    const a = acciones();
    marco.poner(publicado(datos('Serie 1 hecha'), a));
    const primero = marco.leer();
    marco.poner(publicado(datos('Serie 1 hecha'), a));
    marco.poner(publicado(datos('Serie 1 hecha'), a));
    expect(avisos).toBe(1);
    expect(marco.leer()).toBe(primero);
    marco.poner(publicado(datos('Serie 2 hecha'), a));
    marco.poner(publicado(datos('Serie 2 hecha', '4 min'), a));
    expect(avisos).toBe(3);
  });

  test('un toque usa siempre la última acción, aunque el marco no se haya vuelto a dibujar', () => {
    const marco = crearMarcoDeLaSesion();
    const a = acciones();
    marco.poner(publicado(datos('Serie 1 hecha'), a));
    const enLaBarra = marco.leer()!;
    let tocada = '';
    a.current = { ...a.current, principal: () => (tocada = 'la nueva') };
    marco.poner(publicado(datos('Serie 1 hecha'), a));
    enLaBarra.acciones.current.principal();
    expect(tocada).toBe('la nueva');
  });

  test('al irse una sesión retira lo suyo, y no lo de la que ya entró', () => {
    const marco = crearMarcoDeLaSesion();
    const una = acciones();
    const otra = acciones();
    marco.poner(publicado(datos('Serie 1 hecha'), una));
    marco.poner(publicado(datos('Serie 1 hecha'), otra));
    marco.retirar(una);
    expect(marco.leer()?.acciones).toBe(otra);
    marco.retirar(otra);
    expect(marco.leer()).toBeNull();
  });
});
