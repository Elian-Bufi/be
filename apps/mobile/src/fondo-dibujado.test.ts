/**
 * Los degradés de la receta de vidrio también se dibujan en la web (fondo-dibujado.web.ts). react-native-web descarta
 * `experimental_background*` sin avisar: faltaban el fondo con sus luces, el brillo de las tarjetas, el degradé del botón
 * principal y el desvanecido de la cabecera, y en Claro la letra oscura quedaba sobre la página oscura.
 */
import { afterEach, describe, expect, it } from '@jest/globals';
import { fondoDibujado as enLaApk, pintarLaPagina as pintarEnLaApk } from './fondo-dibujado';
import { fondoDibujado as enLaWeb, pintarLaPagina } from './fondo-dibujado.web';
import { botonPrincipal, desvanecidoDeLaCabecera, recetaDelFondo, superficieDeVidrio } from './receta-de-vidrio';
import type { Paleta } from './tema';

// Los tipos de Node no están en la app: lo justo para leer el código (mismo recurso que en toques.test.ts).
declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; readdirSync(ruta: string): string[]; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

/** Un color de prueba: el mismo dígito seis veces y su alfa. No es de la app: solo importa que cada uno llegue a su lugar. */
const tono = (digito: string, alfa = ''): string => `#${digito.repeat(6)}${alfa}`;
const COLOR = {
  fondoArriba: tono('1'),
  fondo: tono('2'),
  fondoAbajo: tono('3'),
  destello: tono('4', '66'),
  destelloAzul: tono('5', '77'),
  vidrio: tono('6', '88'),
  vidrioFilo: tono('7', '99'),
  vidrioFiloArriba: tono('8', 'aa'),
  sombraVidrio: tono('9', 'bb'),
  vidrioLuz: tono('a', 'cc'),
  vidrioBrillo: tono('b', '33'),
  botonFondo: tono('c'),
  botonFondoFin: tono('d'),
  resplandorPrimario: tono('e', '44'),
  cabeceraFondo: tono('f', 'ee'),
} as unknown as Paleta;
const PRENDIDO = { activo: true, altoContraste: false } as const;

describe('los degradés de la receta, en la web', () => {
  it('el fondo: las dos luces arriba y el degradé debajo, con las medidas de la ventana', () => {
    expect(enLaWeb({ width: 400, height: 800, experimental_backgroundImage: recetaDelFondo(COLOR, 'claro', 400, 800) })).toEqual({
      width: 400,
      height: 800,
      backgroundImage: [
        `radial-gradient(ellipse 360px 256px at 0px 0px, ${tono('4', '66')} 0%, ${tono('4', '00')} 100%)`,
        `radial-gradient(ellipse 380px 272px at 400px 800px, ${tono('5', '77')} 0%, ${tono('5', '00')} 100%)`,
        `linear-gradient(to bottom, ${tono('1')} 0%, ${tono('2')} 50%, ${tono('3')} 100%)`,
      ].join(', '),
    });
  });

  it('la tarjeta: el brillo pinta solo su franja, y lo demás no cambia', () => {
    const receta = superficieDeVidrio(COLOR, 'azul-noche', 1, PRENDIDO);
    const { experimental_backgroundImage: brillo, experimental_backgroundSize, experimental_backgroundRepeat, ...resto } = receta;
    expect(brillo).toBeDefined();
    expect(enLaWeb(receta)).toEqual({ ...resto, backgroundImage: brillo, backgroundSize: '100% 12px', backgroundRepeat: 'no-repeat' });
    expect([experimental_backgroundSize, experimental_backgroundRepeat]).toEqual(['100% 12px', 'no-repeat']);
  });

  it('el botón principal y el desvanecido de la cabecera', () => {
    expect(enLaWeb(botonPrincipal(COLOR, { ...PRENDIDO, habilitado: true })!)).toMatchObject({ backgroundImage: `linear-gradient(to bottom, ${tono('c')}, ${tono('d')})`, borderRadius: 14 });
    expect(enLaWeb({ experimental_backgroundImage: desvanecidoDeLaCabecera(COLOR, false)! })).toEqual({ backgroundImage: `linear-gradient(to bottom, ${tono('f', 'ee')}, ${tono('f', '00')})` });
  });

  it('una superficie sin degradé queda igual, y no sobra nada que el navegador no entienda', () => {
    const interior = superficieDeVidrio(COLOR, 'claro', 2, PRENDIDO);
    expect(enLaWeb(interior)).toBe(interior);
    const todo = [recetaDelFondo(COLOR, 'azul-noche', 390, 844), recetaDelFondo(COLOR, 'claro', 1280, 800)].map((imagen) => JSON.stringify(enLaWeb({ experimental_backgroundImage: imagen }))).join('');
    expect(todo).not.toMatch(/experimental_|undefined|null|NaN|\[object/);
  });
});

describe('en la APK no cambia nada', () => {
  it('el estilo es el mismo objeto', () => {
    const receta = superficieDeVidrio(COLOR, 'azul-noche', 1, PRENDIDO);
    expect(enLaApk(receta)).toBe(receta);
    expect(() => pintarEnLaApk(COLOR.fondo)).not.toThrow();
  });
});

describe('la página acompaña al tema', () => {
  afterEach(() => {
    delete (globalThis as { document?: unknown }).document;
  });

  it('el color de atrás y el de la barra del navegador', () => {
    const meta = { content: COLOR.fondoAbajo, setAttribute(nombre: 'content', valor: string) { this[nombre] = valor; } };
    const pagina = { documentElement: { style: { backgroundColor: '' } }, body: { style: { backgroundColor: '' } }, querySelector: (s: string) => (s === 'meta[name="theme-color"]' ? meta : null) };
    (globalThis as { document?: unknown }).document = pagina;
    pintarLaPagina(COLOR.fondo);
    expect([pagina.documentElement.style.backgroundColor, pagina.body.style.backgroundColor, meta.content]).toEqual([COLOR.fondo, COLOR.fondo, COLOR.fondo]);
  });

  it('`public/index.html` trae esa etiqueta: sin ella, la barra del navegador no cambiaría', () => {
    expect(readFileSync(join(__dirname, '..', 'public', 'index.html'), 'utf8')).toMatch(/<meta\s+name="theme-color"\s+content="/);
  });
});

describe('ningún degradé se escribe directo en una vista', () => {
  const sinComentarios = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const archivos = [
    join('..', 'App.tsx'),
    ...readdirSync(__dirname).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f)),
    ...readdirSync(join(__dirname, 'pantallas'))
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f))
      .map((f) => join('pantallas', f)),
  ].filter((f) => !/^(receta-de-vidrio|fondo-dibujado(\.web)?)\.ts$/.test(f));

  it('pasa por `fondoDibujado`: suelto, en la web no se ve', () => {
    expect(archivos.length).toBeGreaterThan(100);
    const sueltos = archivos.flatMap((f) =>
      sinComentarios(readFileSync(join(__dirname, f), 'utf8'))
        .split('\n')
        .filter((renglon) => /experimental_background|(?<!function )\b(superficieDeVidrio|recetaDelFondo)\(/.test(renglon) && !renglon.includes('fondoDibujado('))
        .map((renglon) => `${f}: ${renglon.trim()}`),
    );
    expect(sueltos).toEqual([]);
    expect(sinComentarios(readFileSync(join(__dirname, 'vidrio.tsx'), 'utf8'))).toMatch(/const estilo = botonPrincipal\([^;]+\);\s*botones\.set\(clave, estilo && fondoDibujado\(estilo\)\);/);
  });
});
