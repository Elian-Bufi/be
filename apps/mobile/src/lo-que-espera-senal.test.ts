import { expect, test } from '@jest/globals';
import { losQueEsperanSenal } from './sesion-en-curso';

test('se vuelve a mandar solo lo que no salió por falta de señal; un conflicto o un error del servidor lo resuelve la persona', () => {
  expect(
    losQueEsperanSenal([
      { draftId: 'sin-senal', problema: { tipo: 'error', sinConexion: true } },
      { draftId: 'servidor', problema: { tipo: 'error', sinConexion: false } },
      { draftId: 'conflicto', problema: { tipo: 'conflicto', de: 'tiempos', motivo: 'X' } },
      { draftId: 'al-dia', problema: null },
    ]),
  ).toEqual(['sin-senal']);
  expect(losQueEsperanSenal([])).toEqual([]);
});
