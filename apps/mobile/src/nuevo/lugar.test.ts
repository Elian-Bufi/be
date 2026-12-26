/**
 * El lugar del contenido con el marco nuevo: nada queda debajo de la barra, que no flota y trae el área segura en su alto.
 */
import { describe, expect, test } from '@jest/globals';
import { AIRE_AL_FINAL, lugarDelContenido } from '../disposicion-de-la-barra';
import { AIRE_SOBRE_LA_BARRA, altoEstimadoDeLaBarraNueva, BARRA, lugarDelContenidoNuevo, quedaLibreAbajo } from './lugar';

const lugar = (extra: Partial<Parameters<typeof lugarDelContenidoNuevo>[0]> = {}) =>
  lugarDelContenidoNuevo({ conBarra: true, fija: false, altoDeLaBarra: 89, altoDeLaFila: 0, insetAbajo: 24, filas: 1, escalaDeLetra: 1, ...extra });

describe('el lugar del contenido con el marco nuevo', () => {
  test('el área termina donde empieza la barra: su alto medido ya trae el área segura, sin separación ni fundido', () => {
    expect(lugar()).toEqual({ margenAbajo: 89, rellenoAbajo: AIRE_SOBRE_LA_BARRA, fundido: false });
    expect(lugar({ altoDeLaBarra: 161, filas: 2, escalaDeLetra: 2 }).margenAbajo).toBe(161);
  });

  test('antes de medirla cuenta con su alto estimado más el área segura: el primer dibujo nunca queda debajo de la barra', () => {
    for (const escala of [1, 1.3, 2]) {
      for (const filas of [1, 2]) {
        const estimado = altoEstimadoDeLaBarraNueva(filas, escala);
        expect(estimado).toBeGreaterThanOrEqual(filas * BARRA.altoDelDestino + BARRA.borde + 2 * BARRA.aire);
        expect(lugar({ altoDeLaBarra: null, filas, escalaDeLetra: escala }).margenAbajo).toBe(estimado + 24);
      }
    }
    expect(altoEstimadoDeLaBarraNueva(1, 2)).toBeGreaterThan(altoEstimadoDeLaBarraNueva(1, 1));
    // Con la letra normal, un destino mide su mínimo: el ícono, la etiqueta y sus rellenos entran en él.
    expect(BARRA.rellenoArriba + BARRA.icono + BARRA.separacion + BARRA.interlinea + BARRA.rellenoAbajo).toBeLessThanOrEqual(BARRA.altoDelDestino);
    expect(BARRA.altoDelDestino).toBeGreaterThanOrEqual(48);
  });

  test('en la computadora, al irse el pie de la sesión se devuelve su lugar: el valor cambia y la barra lo vuelve a avisar', () => {
    const compu = { sinDibujo: false, compu: true, conPieDeLaSesion: false, conPieDeLaPantalla: false };
    expect(quedaLibreAbajo({ ...compu, conPieDeLaSesion: true })).toBe(false);
    expect(quedaLibreAbajo(compu)).toBe(true);
    expect(quedaLibreAbajo({ ...compu, conPieDeLaPantalla: true })).toBe(false);
    // En el teléfono la barra ocupa siempre, salvo que no se dibuje.
    expect(quedaLibreAbajo({ ...compu, compu: false })).toBe(false);
    expect(quedaLibreAbajo({ ...compu, compu: false, sinDibujo: true })).toBe(true);
  });

  test('oculta con el teclado abierto, o sin barra, el área llega abajo y deja el área segura y su aire', () => {
    const esperado = { margenAbajo: 0, rellenoAbajo: 2 * AIRE_AL_FINAL + 24, fundido: false };
    expect(lugar({ altoDeLaBarra: 0 })).toEqual(esperado);
    expect(lugar({ conBarra: false })).toEqual(esperado);
  });

  test('durante la sesión de entrenamiento queda afuera también la fila fija, igual que con el marco de siempre', () => {
    const caso = { conBarra: true, fija: true, altoDeLaBarra: 90, altoDeLaFila: 64, insetAbajo: 24, filas: 1, escalaDeLetra: 1 };
    expect(lugarDelContenidoNuevo(caso)).toEqual({ margenAbajo: 90 + 64, rellenoAbajo: AIRE_AL_FINAL, fundido: false });
    expect(lugarDelContenidoNuevo(caso)).toEqual(lugarDelContenido(caso));
    // Con el teclado abierto la barra se oculta y la fila sigue: el contenido le deja su lugar.
    expect(lugarDelContenidoNuevo({ ...caso, altoDeLaBarra: 0 }).margenAbajo).toBe(64);
  });
});
