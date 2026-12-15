import { describe, expect, test } from '@jest/globals';
import { LETRA_MINIMA_DEL_ROTULO, letraDelRotulo, MAPA } from './composicion-de-la-figura';
import { rotuloDeLaFila } from './medidas-en-el-mismo-tiempo';

declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; join(...partes: string[]): string };
declare const __dirname: string;
const leer = (...partes: string[]) => require('node:fs').readFileSync(require('node:path').join(__dirname, ...partes), 'utf8');

/**
 * Críticas de Dirección del 2026-12-03 a «Mi evolución»: los nombres de los sitios no parten una palabra por la mitad
 * («Subesca pular»), el título va en la cabecera, la ayuda detrás del (?), sin «Figura: Mujer» y la fecha de la toma chica.
 */
const ANCHO_UTIL = MAPA.anchoDeTarjeta - 2 * MAPA.relleno.horizontal;

describe('los nombres de los sitios en las tarjetas del mapa', () => {
  test('una palabra que entra conserva la letra de siempre', () => {
    expect(letraDelRotulo('Bíceps', ANCHO_UTIL)).toBe(MAPA.letra.nombre);
    expect(letraDelRotulo('Muslo medio', ANCHO_UTIL)).toBe(MAPA.letra.nombre);
  });

  test('«Subescapular» y «Supraespinal» no entran enteras a 12 sp: se achica la letra, no se parten', () => {
    for (const rotulo of ['Subescapular', 'Supraespinal']) {
      const letra = letraDelRotulo(rotulo, ANCHO_UTIL);
      expect(letra).toBeLessThan(MAPA.letra.nombre);
      expect(letra).toBeGreaterThanOrEqual(LETRA_MINIMA_DEL_ROTULO);
      // Con esa letra, la palabra entra en el ancho (con la estimación conservadora del ancho de cada letra).
      expect(rotulo.length * 0.6 * letra).toBeLessThanOrEqual(ANCHO_UTIL);
    }
  });

  test('con la letra del teléfono más grande se achica más, hasta un mínimo; nunca agranda', () => {
    expect(letraDelRotulo('Subescapular', ANCHO_UTIL, 1.3)).toBeLessThan(letraDelRotulo('Subescapular', ANCHO_UTIL, 1));
    expect(letraDelRotulo('Subescapularísimamente', ANCHO_UTIL, 2)).toBe(LETRA_MINIMA_DEL_ROTULO);
    expect(letraDelRotulo('Bíceps', ANCHO_UTIL, 0.85)).toBe(MAPA.letra.nombre);
  });

  test('la tarjeta usa esa letra y, si ni así entra, parte con guion', () => {
    const figura = leer('pantallas', 'figura-de-la-toma.tsx');
    expect(figura).toContain('const letra = letraDelRotulo(sitio.rotulo, tarjeta.ancho - 2 * MAPA.relleno.horizontal, fontScale);');
    expect(figura).toContain('android_hyphenationFrequency="normal"');
  });
});

describe('«Mi evolución», la pantalla', () => {
  test('el título en la cabecera, la ayuda en el (?) de la cabecera, sin elegir la figura y la toma en texto chico', () => {
    const pantalla = leer('pantallas', 'antropometria.tsx');
    expect(pantalla).toContain('<TituloSoloEnLaCabecera>{COPY_ANTROPOMETRIA.miEvolucion}</TituloSoloEnLaCabecera>');
    expect(pantalla).not.toMatch(/<AyudaPorPasos /);
    expect(pantalla).toContain('<AyudaEnLaCabecera titulo={AYUDA_DE_MI_EVOLUCION.titulo} pasos={AYUDA_DE_MI_EVOLUCION.pasos} />');
    expect(pantalla).toContain("fechaDeLaToma: { fontSize: 13, lineHeight: 18, color: COLOR.tenue },");
    const figura = leer('pantallas', 'figura-de-la-toma.tsx');
    // Sin elección de la persona: el perfil y, si no lo dice, el sexo de las fórmulas de las tomas (nada guardado en el teléfono).
    expect(figura).toContain('figuraQueSeDibuja({ delPerfil: sexoDelPerfil, deLaToma: sexoDeLaToma })');
    expect(figura).not.toMatch(/AsyncStorage/);
    expect(pantalla).toContain('const sexoDeLaToma = sexoDeLasFormulas(');
  });
});

describe('«Varias medidas en el mismo tiempo»: el nombre una vez y la fórmula abajo', () => {
  test('una suma con el mismo nombre que su método: solo el nombre', () => {
    expect(rotuloDeLaFila({ nombre: 'Suma de 6 pliegues (ISAK)', metodo: 'Suma de 6 pliegues (ISAK)' })).toEqual({ nombre: 'Suma de 6 pliegues (ISAK)', detalle: null });
  });

  test('el % de grasa: el título sin el paréntesis que el método dice entero, y la fórmula completa abajo', () => {
    expect(rotuloDeLaFila({ nombre: 'Grasa corporal (Durnin y Womersley, Siri)', metodo: 'Durnin y Womersley, hombres · Siri' })).toEqual({ nombre: 'Grasa corporal', detalle: 'Durnin y Womersley, hombres · Siri' });
  });

  test('si el paréntesis dice algo que el método no, queda; sin método, sin detalle', () => {
    expect(rotuloDeLaFila({ nombre: 'Grasa corporal (Faulkner)', metodo: 'Yuhasz-Carter, hombres' })).toEqual({ nombre: 'Grasa corporal (Faulkner)', detalle: 'Yuhasz-Carter, hombres' });
    expect(rotuloDeLaFila({ nombre: 'Peso', metodo: null })).toEqual({ nombre: 'Peso', detalle: null });
  });
});

describe('0.36 · C: las palabras no se parten sin guion, en toda la app', () => {
  test('cada texto de las piezas comunes lleva el guion de Android', () => {
    const ui = leer('ui.tsx');
    // Crítica de Elián del 15/12: la única excepción es el párrafo para leer de corrido (`Parrafo lectura`: la revisión y
    // su informe), que va sin guiones. Todo lo demás sigue con el corte con guion.
    expect(ui.match(/<Text\b(?! android_hyphenationFrequency=(?:"normal"|\{lectura \? 'none' : 'normal'\}))/g) ?? []).toEqual([]);
    expect(ui.match(/android_hyphenationFrequency=\{/g) ?? []).toHaveLength(1);
  });

  test('Indicadores: una palabra que no entra en media pantalla lleva la tarjeta a todo el ancho; con el gráfico, sin el motivo', () => {
    const indicadores = leer('pantallas', 'indicadores.tsx');
    expect(indicadores).toContain('noEntraEnLaMitad(m, marca(m)) ? ancho : anchoDeTarjeta');
    // Maqueta del 2026-12-03: la tarjeta dice su cambio desde la primera toma o «Una sola toma · fecha»; el motivo
    // «Sin una toma anterior comparable en el período» ya no va en la tarjeta.
    expect(indicadores).toContain('Una sola toma · ${fechaCorta(medida.actual.fecha)}');
    expect(indicadores).not.toContain('<ValorYCambio');
    expect(leer('pantallas', 'progreso-de-una-medida.tsx')).toMatch(/\) : sinMotivo \? null : \(/);
  });
});