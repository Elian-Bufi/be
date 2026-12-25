import { describe, expect, test } from '@jest/globals';
import { FIGURAS_DE_LA_LAMINA, TARJETAS_DE_PERIMETROS, TARJETAS_DE_PLIEGUES } from '@be/domain';
import { anchoDelNombre } from './ancho-del-nombre';
import { componerLaLamina, LAMINA, lugaresDeLaFamilia, type LaminaCompuesta } from './lamina';

const DE_VALERIA = ['perimetro-brazo-relajado', 'perimetro-brazo-flexionado', 'perimetro-muslo', 'perimetro-pantorrilla', 'perimetro-cintura', 'perimetro-cadera'];
const PLIEGUES = ['pliegue-triceps', 'pliegue-biceps', 'pliegue-subescapular', 'pliegue-cresta-iliaca', 'pliegue-supraespinal', 'pliegue-abdominal', 'pliegue-muslo-frontal', 'pliegue-pantorrilla'];
const TODOS_LOS_PERIMETROS = TARJETAS_DE_PERIMETROS.ENTERO.flat();
const TODOS_LOS_PLIEGUES = TARJETAS_DE_PLIEGUES.ENTERO.flat();
const de = (claves: readonly string[]) => claves.map((metrica) => ({ metrica }));
const cuerpo = (l: LaminaCompuesta, sexo: 'MUJER' | 'HOMBRE') => {
  const c = FIGURAS_DE_LA_LAMINA[sexo].ENTERO.cuerpo;
  return { izquierda: l.imagen.x + (l.imagen.ancho * (c.centroX - c.ancho / 2)) / 100, derecha: l.imagen.x + (l.imagen.ancho * (c.centroX + c.ancho / 2)) / 100 };
};
const sinPisarse = (l: LaminaCompuesta): boolean =>
  l.tarjetas.every((a) => l.tarjetas.every((b) => a === b || a.lado !== b.lado || a.y + a.alto <= b.y + 0.5 || b.y + b.alto <= a.y + 0.5));

describe('La lámina de Medidas', () => {
  for (const ancho of [335, 372, 560]) {
    for (const sexo of ['MUJER', 'HOMBRE'] as const) {
      for (const [familia, claves] of [['PERIMETROS', DE_VALERIA], ['PLIEGUES', PLIEGUES], ['PERIMETROS', TODOS_LOS_PERIMETROS], ['PLIEGUES', TODOS_LOS_PLIEGUES]] as const) {
        test(`${ancho} de ancho, ${sexo}, ${claves.length} de ${familia}: nada se pisa, nada se sale y el cuerpo entra entre las columnas`, () => {
          const l = componerLaLamina({ ancho, sexo, familia, medidas: de(claves) })!;
          expect(l.tarjetas).toHaveLength(claves.length);
          expect(sinPisarse(l)).toBe(true);
          for (const t of l.tarjetas) {
            expect(t.x).toBeGreaterThanOrEqual(0);
            expect(t.x + t.ancho).toBeLessThanOrEqual(ancho);
            expect(t.y).toBeGreaterThanOrEqual(0);
            expect(t.y + t.alto).toBeLessThanOrEqual(l.alto + 1);
          }
          const c = cuerpo(l, sexo);
          const tarjeta = l.tarjetas[0]!.ancho;
          expect(c.izquierda).toBeGreaterThanOrEqual(tarjeta);
          expect(c.derecha).toBeLessThanOrEqual(ancho - tarjeta);
        });
      }
    }
  }

  test('un nombre nunca se parte: cada palabra entra en su tarjeta, o van los números', () => {
    for (const claves of [TODOS_LOS_PERIMETROS, TODOS_LOS_PLIEGUES]) {
      const familia = claves === TODOS_LOS_PERIMETROS ? 'PERIMETROS' : 'PLIEGUES';
      for (const ancho of [280, 320, 335, 350, 372, 390, 440]) {
        for (const escalaDeLetra of [1, 1.15, 1.29]) {
          const l = componerLaLamina({ ancho, sexo: 'HOMBRE', familia, medidas: de(claves), escalaDeLetra })!;
          if (l.modo === 'NUMEROS') continue;
          for (const t of l.tarjetas) for (const palabra of t.rotulo.split(' ')) expect(anchoDelNombre(palabra, LAMINA.letra.nombre * escalaDeLetra)).toBeLessThanOrEqual(t.ancho - 2 * LAMINA.relleno.horizontal - 2);
        }
      }
      // Con la letra de siempre, en un teléfono de 360 van las tarjetas; en uno muy angosto, los números.
      expect(componerLaLamina({ ancho: 320, sexo: 'MUJER', familia, medidas: de(claves) })!.modo).toBe('TARJETAS');
      expect(componerLaLamina({ ancho: 280, sexo: 'MUJER', familia, medidas: de(claves) })!.modo).toBe('NUMEROS');
    }
  });

  test('un nombre que entra va en un renglón', () => {
    const l = componerLaLamina({ ancho: 372, sexo: 'MUJER', familia: 'PERIMETROS', medidas: de(DE_VALERIA) })!;
    expect(l.tarjetas.filter((t) => t.renglonesDelRotulo === 2).map((t) => t.rotulo)).toEqual(['Brazo contraído']);
  });

  test('las cintas no se mueven: el lugar sale de la figura, a cualquier tamaño', () => {
    const s = FIGURAS_DE_LA_LAMINA.MUJER.ENTERO.perimetros['perimetro-cintura']!;
    for (const ancho of [335, 372, 560]) {
      const l = componerLaLamina({ ancho, sexo: 'MUJER', familia: 'PERIMETROS', medidas: de(DE_VALERIA) })!;
      const cintura = l.lugares.find((x) => x.clave === 'perimetro-cintura')!;
      expect((cintura.cy - l.imagen.y) / l.imagen.alto).toBeCloseTo(s.y / 100, 6);
      expect((cintura.cx - l.imagen.x) / l.imagen.ancho).toBeCloseTo(0.5 + s.x / 100, 6);
    }
  });

  test('los miembros a la izquierda, el tronco a la derecha, y cada hilo llega al borde de su lugar', () => {
    const l = componerLaLamina({ ancho: 372, sexo: 'MUJER', familia: 'PERIMETROS', medidas: de(DE_VALERIA) })!;
    expect(l.tarjetas.filter((t) => t.lado === 'IZQUIERDA').map((t) => t.clave)).toEqual(['perimetro-brazo-relajado', 'perimetro-brazo-flexionado', 'perimetro-muslo', 'perimetro-pantorrilla']);
    expect(l.tarjetas.filter((t) => t.lado === 'DERECHA').map((t) => t.clave)).toEqual(['perimetro-cintura', 'perimetro-cadera']);
    for (const h of l.hilos) {
      const lugar = l.lugares.find((x) => x.clave === h.clave)!;
      const t = l.tarjetas.find((x) => x.clave === h.clave)!;
      expect(Math.abs(h.hasta.x - lugar.cx)).toBeCloseTo(lugar.anillo!.rx, 6);
      expect(h.desde.y).toBeGreaterThanOrEqual(t.y);
      expect(h.desde.y).toBeLessThanOrEqual(t.y + t.alto);
    }
  });

  test('con muchas medidas en una columna, las tarjetas van sin la línea chica', () => {
    expect(componerLaLamina({ ancho: 372, sexo: 'MUJER', familia: 'PERIMETROS', medidas: de(DE_VALERIA) })!.conLinea).toBe(true);
    expect(componerLaLamina({ ancho: 372, sexo: 'MUJER', familia: 'PERIMETROS', medidas: de(TODOS_LOS_PERIMETROS) })!.conLinea).toBe(false);
  });

  test('con la letra grande, cada lugar lleva un número, seguido y sin repetir', () => {
    const l = componerLaLamina({ ancho: 335, sexo: 'MUJER', familia: 'PLIEGUES', medidas: de(PLIEGUES), escalaDeLetra: 1.6 })!;
    expect(l.modo).toBe('NUMEROS');
    expect(l.tarjetas.map((t) => t.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(l.tarjetas.every((t) => t.ancho === LAMINA.numero)).toBe(true);
    expect(sinPisarse(l)).toBe(true);
  });

  test('una medida sin lugar en la figura no va, y sin ninguna no hay lámina', () => {
    expect(lugaresDeLaFamilia('PERIMETROS', de(['peso', 'perimetro-cintura']))).toEqual(['perimetro-cintura']);
    expect(componerLaLamina({ ancho: 372, sexo: 'MUJER', familia: 'PLIEGUES', medidas: de(['perimetro-cintura']) })).toBeNull();
  });
});
