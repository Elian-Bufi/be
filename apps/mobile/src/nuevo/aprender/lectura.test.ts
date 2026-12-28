/** Aprender en la app: los temas que hay son los que se pueden contar, están enteros y se encuentran. */
import { describe, expect, test } from '@jest/globals';
import { elQueSigue, enTramos, estaEnLaLista, losQueVan, type Indice } from './lectura';

declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; readdirSync(ruta: string): string[]; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

const EN = join(__dirname, '..', '..', '..', 'public', 'aprender');
const leer = (ruta: string) => JSON.parse(readFileSync(join(EN, ruta), 'utf8')) as Record<string, unknown>;
const indice = leer('indice.json') as unknown as Indice;
const ids = indice.bloques.flatMap((b) => b.temas.map((t) => t.id));

describe('los temas de la app', () => {
  test('ninguno espera que alguien lo lea antes de contarlo', () => {
    for (const f of readdirSync(join(EN, 'temas'))) expect([f, leer(`temas/${f}`).espera]).toEqual([f, undefined]);
  });
  test('la lista y los archivos dicen lo mismo', () => {
    expect(readdirSync(join(EN, 'temas')).sort()).toEqual(ids.map((id) => `${id}.json`).sort());
    for (const t of indice.bloques.flatMap((b) => b.temas)) expect(leer(`temas/${t.id}.json`)).toMatchObject({ id: t.id, n: t.n, pregunta: t.pregunta, certeza: t.certeza });
  });
  test('las lecciones solo usan dibujos de temas que están', () => {
    const usan = [...readFileSync(join(EN, 'motor.js'), 'utf8').matchAll(/delTemario: \['([^']+)', (\d+)\]/g)];
    expect(usan.length).toBeGreaterThan(0);
    for (const [, id, n] of usan) {
      expect(estaEnLaLista(indice, id!)).toBe(true);
      expect((leer(`temas/${id}.json`).partes as { datos?: unknown }[])[Number(n)]?.datos).toBeTruthy();
    }
  });
});

describe('buscar y seguir', () => {
  const uno = { bloques: [{ id: 'a', n: 'A', temas: [{ id: 'fibra', n: 'Fibra', pregunta: '¿Qué hace *la fibra* en el intestino?', certeza: 'firme' as const }, { id: 'sueno', n: 'Sueño', pregunta: '¿Cuánto dormir?', certeza: 'estudio' as const }] }] };
  test('se busca sin tildes, con palabras sueltas y adentro de la pregunta', () => {
    expect(losQueVan(uno, null, 'SUENO')[0]!.temas.map((t) => t.id)).toEqual(['sueno']);
    expect(losQueVan(uno, null, 'intestino fibra')[0]!.temas.map((t) => t.id)).toEqual(['fibra']);
    expect(losQueVan(uno, 'b', '')).toEqual([]);
    expect(losQueVan(uno, null, 'nada de esto')).toEqual([]);
  });
  test('después del último no sigue ninguno', () => {
    expect(elQueSigue(uno, 'fibra')?.id).toBe('sueno');
    expect(elQueSigue(uno, 'sueno')).toBeNull();
    expect(elQueSigue(uno, 'otro')).toBeNull();
  });
  test('lo que va entre asteriscos se destaca', () => {
    expect(enTramos('¿Qué hace *la fibra*?')).toEqual([{ texto: '¿Qué hace ', destacado: false }, { texto: 'la fibra', destacado: true }, { texto: '?', destacado: false }]);
  });
});
