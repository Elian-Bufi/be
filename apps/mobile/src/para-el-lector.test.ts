/**
 * Lo que la app web dice de sí misma: el estado de los controles para el lector de pantalla, dónde queda lo guardado y si
 * le llegan avisos. Se prueban las dos versiones de cada pieza, la del teléfono y la de la web.
 *
 * react-native-web descarta `accessibilityState` sin avisar. Lo que se comprueba es que en la web el estado llegue en los
 * atributos del navegador, que en el teléfono siga siendo el de siempre, y que nadie lo declare por fuera de la función.
 */
import { describe, expect, test } from '@jest/globals';
import { AVISOS_SEGUN_DONDE } from './avisos-segun-donde';
import { AVISOS_SEGUN_DONDE as AVISOS_EN_LA_WEB } from './avisos-segun-donde.web';
import { accesibilidadDelDesplegable } from './desplegable';
import { DONDE_SE_GUARDA } from './donde-se-guarda';
import { DONDE_SE_GUARDA as EN_LA_WEB } from './donde-se-guarda.web';
import { estadoParaElLector } from './para-el-lector';
import { estadoParaElLector as enLaWeb } from './para-el-lector.web';

declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; readdirSync(ruta: string): string[]; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const leer = (...partes: string[]): string => readFileSync(join(__dirname, ...partes), 'utf8');

/** Los archivos de la app, sin las pruebas. */
const ARCHIVOS = [...readdirSync(__dirname), ...readdirSync(join(__dirname, 'pantallas')).map((f) => join('pantallas', f)), join('..', 'App.tsx')].filter((f) => /\.tsx?$/.test(f) && !/\.test\.ts$/.test(f));
/** Una frase, o la que arma una función con datos de ejemplo. */
const dicha = (v: string | ((serie: number, ejercicio: string) => string)): string => (typeof v === 'function' ? v(2, 'Sentadilla') : v);

describe('El estado de un control', () => {
  test('en el teléfono es el accessibilityState de siempre, sin tocarlo', () => {
    const estado = { checked: true, disabled: false, busy: false };
    expect(estadoParaElLector(estado)).toEqual({ accessibilityState: estado });
    expect(estadoParaElLector({ selected: true }, 'button')).toEqual({ accessibilityState: { selected: true } });
  });

  test.each([
    ['una casilla o un interruptor prendido', { checked: true, disabled: false }, undefined, { 'aria-checked': true, 'aria-disabled': false }],
    ['una casilla a medias', { checked: 'mixed' as const }, undefined, { 'aria-checked': 'mixed' }],
    ['una pestaña sin elegir: se dice que no', { selected: false }, undefined, { 'aria-selected': false }],
    ['un botón que queda elegido', { selected: true }, 'button' as const, { 'aria-pressed': true }],
    ['un botón de opción con las dos cosas: alcanza con una', { checked: true, selected: true, disabled: false }, undefined, { 'aria-checked': true, 'aria-disabled': false }],
    ['un botón ocupado', { disabled: true, busy: true }, undefined, { 'aria-disabled': true, 'aria-busy': true }],
    ['un desplegable abierto', { expanded: true }, 'button' as const, { 'aria-expanded': true }],
    ['nada que decir', {}, undefined, {}],
  ])('en la web, %s', (_que, estado, papel, atributos) => {
    expect(enLaWeb(estado, papel)).toEqual(atributos);
  });

  test('un desplegable dice si está abierto con la misma función', () => {
    expect(accesibilidadDelDesplegable(true, 'Qué incluye')).toEqual({ accessibilityRole: 'button', accessibilityState: { expanded: true }, accessibilityLabel: 'Qué incluye' });
  });

  test('toda la app lo declara con la función: por fuera, en la web se perdería', () => {
    const porFuera = ARCHIVOS.filter((f) => !/^para-el-lector(\.web)?\.ts$/.test(f)).filter((f) => /accessibilityState\s*[=:]/.test(leer(f)));
    expect(ARCHIVOS.length).toBeGreaterThan(100);
    expect(porFuera).toEqual([]);
  });
});

describe('El dibujo del interruptor', () => {
  test('en la web no deja nada para recorrer: sin la casilla del navegador, y fuera del lector', () => {
    const web = leer('dibujo-del-interruptor.web.tsx');
    expect(web).toContain('aria-hidden');
    expect(web).not.toMatch(/<Switch|\bSwitch\b.*from 'react-native'/);
    expect(web).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });

  test('ninguna pantalla usa el interruptor de React Native por su cuenta', () => {
    expect(ARCHIVOS.filter((f) => f !== 'dibujo-del-interruptor.tsx' && /<Switch\b/.test(leer(f)))).toEqual([]);
  });
});

describe('Dónde queda lo guardado', () => {
  test('en la web no se promete el teléfono: vive mientras la pestaña esté abierta', () => {
    expect(Object.keys(EN_LA_WEB)).toEqual(Object.keys(DONDE_SE_GUARDA));
    for (const [clave, valor] of Object.entries(EN_LA_WEB)) {
      const frase = dicha(valor);
      expect(`${clave}: ${frase}`).not.toMatch(/tel[eé]fono|\bla app\b/i);
      expect(`${clave}: ${frase}`).toMatch(/pestaña|navegador|página|Todavía no está guardada/);
      expect(frase.trim()).toBe(frase);
    }
    // Lo que se pierde si se recarga, lo dice.
    for (const clave of ['siSeCierra', 'sinLeer', 'formularioSinGuardar'] as const) expect(EN_LA_WEB[clave]).toMatch(/recarg.*se pierde/i);
  });

  test('en el teléfono, las frases de siempre', () => {
    expect(DONDE_SE_GUARDA.guardada).toBe('Guardada en el teléfono');
    expect(DONDE_SE_GUARDA.loQueEscribis).toBe('Lo que escribís queda guardado en el teléfono: podés ir a otra pantalla y volver sin perderlo.');
    expect(DONDE_SE_GUARDA.siSeCierra).toBe('Lo que registraste sigue en la app, pero todavía no está protegido: si la cerrás, se pierde.');
    expect(DONDE_SE_GUARDA.laSerieQueSeDescarta(2, 'Sentadilla')).toBe('Se descarta la serie 2 de Sentadilla guardada en este teléfono.');
    for (const valor of Object.values(DONDE_SE_GUARDA)) expect(dicha(valor)).not.toMatch(/pestaña|navegador|página/);
  });

  test('ninguna pantalla dice por su cuenta que algo queda en el teléfono', () => {
    // «Ajustes del teléfono», «con el teléfono bloqueado» y el número de teléfono de la persona son otra cosa.
    const DICE = /(guardad|guarda|registrand|marcad|sigue|queda)[a-zñáéíóú]*( de forma segura)? en (el|este) teléfono[^:]/i;
    const sinComentarios = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    expect(ARCHIVOS.filter((f) => f !== 'donde-se-guarda.ts' && DICE.test(sinComentarios(leer(f))))).toEqual([]);
  });
});

describe('Los avisos', () => {
  test('en la web no llegan: no se ofrecen, y se dice dónde se ve lo nuevo', () => {
    expect(AVISOS_EN_LA_WEB.llegan).toBe(false);
    expect(AVISOS_EN_LA_WEB.sinAvisos?.texto).toContain('en la campana');
    expect(AVISOS_EN_LA_WEB.vibraSoloAlaVista).not.toMatch(/permiso|Perfil/);
    const presentacion = leer('pantallas', 'presentacion.tsx');
    // La tercera tarjeta los pide solo donde llegan; donde no, se entra. Nadie queda sin salida.
    expect(presentacion).toContain('{enLosAvisos && AVISOS_SEGUN_DONDE.llegan ? (');
    expect(presentacion).toMatch(/\{enLosAvisos && !AVISOS_SEGUN_DONDE\.llegan \? <Boton texto=\{T\.entrar\}/);
    expect(leer('pantallas', 'cuenta-avisos-y-nombre.tsx')).toContain('if (!sin) return <AvisosQueLlegan {...props} />;');
    expect(leer('pantallas', 'sesion-enfocada.tsx')).toContain('{ajustes.vibrar && AVISOS_SEGUN_DONDE.llegan ? <CasillaSimple marcada={ajustes.tambienBloqueado}');
  });

  test('en el teléfono, todo como estaba', () => {
    expect(AVISOS_SEGUN_DONDE).toEqual({ llegan: true, detalleDeLaFila: 'Comidas y entrenamiento', sinAvisos: null, vibraSoloAlaVista: 'Vibra solo con la app abierta. Podés dar el permiso de avisos en Perfil, en «Avisos».' });
  });
});
