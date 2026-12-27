/**
 * Los anchos de letra son los de los archivos que lleva la app: si cambia una letra, esta prueba lo dice.
 *
 * Uso: cd apps/mobile && npx jest src/nuevo/revisiones/compartir --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import { ANCHOS, anchoDe, LETRAS_MEDIDAS, type NombreDeLetra } from './anchos-de-letra';

declare const require: (m: string) => any;
declare const __dirname: string;
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const ARCHIVO: Readonly<Record<NombreDeLetra, string>> = {
  tituloFino: 'poppins-300.ttf',
  titulo: 'poppins-500.ttf',
  texto: 'inter-400.ttf',
  textoFuerte: 'inter-500.ttf',
  dato: 'ibm-plex-mono-400.ttf',
  realce: 'instrument-serif-400-italica.ttf',
};

/** El ancho de cada letra según el archivo, en milésimas; `null` si la familia no la tiene. */
function delArchivo(archivo: string): (number | null)[] {
  const b = readFileSync(join(__dirname, '../../../../assets/letra', archivo));
  const tablas: Record<string, number> = {};
  for (let i = 0; i < b.readUInt16BE(4); i++) tablas[b.toString('latin1', 12 + i * 16, 16 + i * 16)] = b.readUInt32BE(20 + i * 16);
  const unidades = b.readUInt16BE(tablas['head']! + 18);
  const medidas = b.readUInt16BE(tablas['hhea']! + 34);
  let mapa = -1;
  for (let i = 0; i < b.readUInt16BE(tablas['cmap']! + 2); i++) {
    const lugar = tablas['cmap']! + b.readUInt32BE(tablas['cmap']! + 8 + i * 8);
    if (b.readUInt16BE(lugar) === 4) mapa = lugar;
  }
  const n = b.readUInt16BE(mapa + 6) / 2;
  const [finales, principios] = [mapa + 14, mapa + 16 + n * 2];
  const [corrimientos, saltos] = [principios + n * 2, principios + n * 4];
  const dibujoDe = (c: number): number => {
    for (let i = 0; i < n; i++) {
      if (c > b.readUInt16BE(finales + i * 2)) continue;
      const principio = b.readUInt16BE(principios + i * 2);
      if (c < principio) return 0;
      const [corre, salto] = [b.readInt16BE(corrimientos + i * 2), b.readUInt16BE(saltos + i * 2)];
      if (salto === 0) return (c + corre) & 65535;
      const g = b.readUInt16BE(saltos + i * 2 + salto + (c - principio) * 2);
      return g ? (g + corre) & 65535 : 0;
    }
    return 0;
  };
  return [...LETRAS_MEDIDAS].map((l) => {
    const g = dibujoDe(l.codePointAt(0)!);
    return g ? Math.round((b.readUInt16BE(tablas['hmtx']! + Math.min(g, medidas - 1) * 4) / unidades) * 1000) : null;
  });
}

describe('los anchos de letra', () => {
  test.each(Object.keys(ARCHIVO) as NombreDeLetra[])('%s mide lo que dice su archivo', (letra) => {
    const leidos = delArchivo(ARCHIVO[letra]);
    expect(ANCHOS[letra]).toHaveLength(leidos.length);
    leidos.forEach((v, i) => {
      if (v !== null) expect([[...LETRAS_MEDIDAS][i], ANCHOS[letra][i]]).toEqual([[...LETRAS_MEDIDAS][i], v]);
    });
  });

  test('un signo sin medir cuenta como el más ancho: nunca queda corto', () => {
    expect(anchoDe('☂', 'texto', 100)).toBe(100);
    expect(anchoDe('i', 'texto', 100)).toBeLessThan(anchoDe('m', 'texto', 100));
  });
});
