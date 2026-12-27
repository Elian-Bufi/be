import { describe, expect, test } from '@jest/globals';
import { llevaDiscos, loQueCarga, loQueLlevaLaBarra, textoDeLaBarra } from './barra';

describe('Los discos de cada lado', () => {
  const dice = (kilos: number, barra: 20 | 15 | 10 = 20) => textoDeLaBarra(kilos, barra)?.replace(/\u00a0/g, ' ') ?? null;

  test('la cuenta del gimnasio, con la menor cantidad de discos', () => {
    expect(dice(65)).toBe('20 + 2,5 por lado · barra de 20 kg');
    expect(dice(60)).toBe('20 por lado · barra de 20 kg');
    expect(dice(100)).toBe('2 de 20 por lado · barra de 20 kg');
    expect(dice(182.5)).toBe('4 de 20 + 1,25 por lado · barra de 20 kg');
    expect(dice(22.5)).toBe('1,25 por lado · barra de 20 kg');
    expect(dice(20)).toBe('La barra sola, de 20 kg');
    expect(dice(65, 15)).toBe('20 + 5 por lado · barra de 15 kg');
  });

  test('si no da justo, o pesa menos que la barra, no se dice nada', () => {
    expect(dice(66)).toBeNull();
    expect(loQueLlevaLaBarra(66, 20)).toEqual({ porLado: [20, 2.5], justo: false });
    expect(dice(12)).toBeNull();
    expect(dice(Number.NaN)).toBeNull();
  });

  test('solo con una barra larga y recta', () => {
    for (const si of ['Sentadilla trasera con barra', 'Remo inclinado con barra, agarre prono', 'Peso muerto convencional', 'Hip thrust con barra']) expect(llevaDiscos(si)).toBe(true);
    for (const no of ['Press francés con barra Z', 'Peso muerto con barra hexagonal', 'Muscle-up en barra', 'Pies a la barra', 'Sentadilla en máquina Smith', 'Curl de bíceps con mancuernas', 'Peso muerto rumano con mancuernas']) expect(llevaDiscos(no)).toBe(false);
  });
});

describe('Lo que se dibuja', () => {
  const base = { unidad: 'kg', conMancuernas: false, esLaSuma: false, barra: 20 } as const;

  test('la barra, con sus discos; sin carga indicada, sola', () => {
    expect(loQueCarga({ ...base, nombre: 'Hip thrust con barra', valor: 65 })).toEqual({ discos: [20, 2.5] });
    expect(loQueCarga({ ...base, nombre: 'Hip thrust con barra', valor: null })).toEqual({ discos: [] });
    expect(loQueCarga({ ...base, nombre: 'Hip thrust con barra', valor: 135, unidad: 'lb' })).toEqual({ discos: [20] });
  });

  test('las mancuernas, si se sabe lo que pesa cada una', () => {
    expect(loQueCarga({ ...base, nombre: 'Curl de bíceps con mancuernas', valor: 7.5, conMancuernas: true })).toEqual({ kg: 8 });
    expect(loQueCarga({ ...base, nombre: 'Curl de bíceps con mancuernas', valor: 24, conMancuernas: true, esLaSuma: true })).toBeNull();
    expect(loQueCarga({ ...base, nombre: 'Prensa de piernas', valor: 120 })).toBeNull();
  });
});
