/** Las cuentas de la guía de la primera vez de la versión nueva, y que cada paso señale algo que existe. */
import { describe, expect, test } from '@jest/globals';
import { AIRE, cortinaConHueco, loQueSeVe, lugarDelGlobo, pasosQueEntran } from './lugar';
import { claveGuardada, PASOS, type ClaveDeGuia } from './pasos';

declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; readdirSync(ruta: string): string[]; join(...partes: string[]): string };
declare const __dirname: string;
const { readdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');

const TELEFONO = { ancho: 412, alto: 860 };
const GLOBO = { ancho: 372, alto: 190 };
const seTocan = (a: { x: number; y: number; ancho: number; alto: number }, b: typeof a) => a.x < b.x + b.ancho && b.x < a.x + a.ancho && a.y < b.y + b.alto && b.y < a.y + a.alto;

describe('lo que se ve de un sector', () => {
  const ventana = { ancho: 412, desde: 80, hasta: 780 };
  test('se recorta entre la cabecera y la barra', () => {
    expect(loQueSeVe({ x: 0, y: 700, ancho: 412, alto: 300 }, ventana)).toEqual({ x: 0, y: 700, ancho: 412, alto: 80 });
    expect(loQueSeVe({ x: 0, y: 20, ancho: 412, alto: 300 }, ventana)).toEqual({ x: 0, y: 80, ancho: 412, alto: 240 });
  });
  test('lo que casi no asoma, o quedó afuera, no se señala', () => {
    expect(loQueSeVe({ x: 0, y: 760, ancho: 412, alto: 300 }, ventana)).toBeNull();
    expect(loQueSeVe({ x: 0, y: 900, ancho: 412, alto: 300 }, ventana)).toBeNull();
    expect(loQueSeVe(null, ventana)).toBeNull();
  });
  test('algo bajo se señala solo si se ve entero', () => {
    expect(loQueSeVe({ x: 0, y: 100, ancho: 200, alto: 30 }, ventana)).not.toBeNull();
    expect(loQueSeVe({ x: 0, y: 60, ancho: 200, alto: 30 }, ventana)).toBeNull();
  });
});

describe('los pasos que entran', () => {
  test('salen en su orden, sin los que no están; con uno solo la guía espera', () => {
    const [aro, centro, semana] = PASOS.inicio;
    expect(pasosQueEntran(PASOS.inicio, new Set([semana!.objetivo, aro!.objetivo]))).toEqual([aro, semana]);
    expect(pasosQueEntran(PASOS.inicio, new Set([centro!.objetivo]))).toEqual([]);
    expect(pasosQueEntran(PASOS.inicio, new Set())).toEqual([]);
  });
});

describe('dónde va el globo', () => {
  test('debajo del sector; si no entra, arriba. No lo tapa', () => {
    const arriba = { x: 20, y: 100, ancho: 372, alto: 200 };
    const abajo = { x: 20, y: 560, ancho: 372, alto: 200 };
    expect(lugarDelGlobo(arriba, GLOBO, TELEFONO).y).toBe(300 + AIRE);
    expect(lugarDelGlobo(abajo, GLOBO, TELEFONO).y).toBe(560 - AIRE - GLOBO.alto);
    for (const foco of [arriba, abajo]) expect(seTocan(foco, { ...lugarDelGlobo(foco, GLOBO, TELEFONO), ...GLOBO })).toBe(false);
  });
  test('en una computadora, al costado de un sector alto', () => {
    const foco = { x: 500, y: 90, ancho: 520, alto: 540 };
    const globo = { ancho: 380, alto: 190 };
    const lugar = lugarDelGlobo(foco, globo, { ancho: 1480, alto: 665 });
    expect(lugar.x).toBe(1020 + AIRE);
    expect(seTocan(foco, { ...lugar, ...globo })).toBe(false);
  });
  test('si el sector ocupa casi todo, contra el borde que menos tapa, siempre adentro de la ventana', () => {
    const foco = { x: 0, y: 90, ancho: 412, alto: 690 };
    const { x, y } = lugarDelGlobo(foco, GLOBO, TELEFONO);
    expect(x).toBeGreaterThanOrEqual(AIRE);
    expect(y).toBe(AIRE);
    expect(lugarDelGlobo({ ...foco, y: 40 }, GLOBO, TELEFONO).y).toBe(TELEFONO.alto - AIRE - GLOBO.alto);
  });
  test('sin sector, al medio; con la letra enorme no se va para arriba', () => {
    expect(lugarDelGlobo(null, GLOBO, TELEFONO)).toEqual({ x: 20, y: 335 });
    expect(lugarDelGlobo(null, { ancho: 372, alto: 1200 }, TELEFONO).y).toBe(AIRE);
  });
});

test('la cortina tapa todo, y con un sector lleva un segundo trazo: el hueco', () => {
  expect(cortinaConHueco(TELEFONO, null, 20)).toBe('M0 0H412V860H0Z');
  const conHueco = cortinaConHueco(TELEFONO, { x: 10, y: 20, ancho: 100, alto: 24 }, 20);
  expect(conHueco.match(/M/g)).toHaveLength(2);
  // Las esquinas nunca son más que la mitad del alto.
  expect(conHueco).toContain('A12 12');
});

describe('lo que dice la guía', () => {
  const claves = Object.keys(PASOS) as ClaveDeGuia[];
  const pantallas = ['inicio', 'nutricion', 'entrenamiento', 'evolucion', 'perfil']
    .flatMap((c) => readdirSync(join(__dirname, '..', c)).map((f) => join(__dirname, '..', c, f)))
    .filter((f) => f.endsWith('.tsx'))
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n');
  test('cada paso señala un sector que alguna pantalla marca, y cada guía está puesta', () => {
    for (const clave of claves) {
      expect([clave, pantallas.includes(`<Guia de="${clave}" />`)]).toEqual([clave, true]);
      for (const { objetivo } of PASOS[clave]) expect([objetivo, pantallas.includes(`sector('${objetivo}')`)]).toEqual([objetivo, true]);
    }
  });
  test('son pocos pasos, cortos y sin palabras que juzguen', () => {
    for (const clave of claves) {
      expect(PASOS[clave].length).toBeLessThanOrEqual(3);
      for (const { titulo, texto } of PASOS[clave]) {
        expect(texto.length).toBeLessThanOrEqual(110);
        expect(`${titulo} ${texto}`).not.toMatch(/cumplimiento|adherencia|racha|puntaje|asesorad|correcto|\bmal\b/i);
      }
    }
  });
  test('se guarda aparte de las guías de la versión de siempre', () => {
    expect(claves.map(claveGuardada)).toEqual(['nuevo:inicio', 'nuevo:nutricion', 'nuevo:entrenamiento', 'nuevo:evolucion', 'nuevo:perfil']);
  });
});
