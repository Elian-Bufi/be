/**
 * Con el interruptor apagado (`revisiones-en-la-app.ts`), ningún camino lleva a una pantalla de revisiones: los botones
 * de Nutrición y de Entrenamiento, la novedad de una revisión y su aviso, los enlaces que abren la app y «Atrás». Si igual
 * se llega a esa ruta, se muestra Inicio. Con el interruptor prendido, todo vuelve como estaba.
 *
 * Uso: cd apps/mobile && npx jest src/revisiones-en-la-app.test.ts --runInBand (después de construir @be/domain).
 */
import { describe, expect, test } from '@jest/globals';
import { NovedadSchema, type Novedad } from '@be/domain';
import { crearPedidoPendiente, olvidarElEnlaceInicial } from './enlaces-al-abrir';
import { anterior, INICIO, navegar, type Ruta } from './navegacion';
import { rutaDeNovedad } from './novedades-en-el-telefono';
import { REVISIONES_EN_LA_APP, rutaQueSePuedeMostrar } from './revisiones-en-la-app';

// El jest de la APK compila sin los tipos de Node: lo poco que usa la lectura del código se declara acá.
declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; readdirSync(ruta: string): string[]; join(...partes: string[]): string };
declare const __dirname: string;
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const fuente = (ruta: string): string => readFileSync(join(__dirname, ruta), 'utf8');

const esDeRevisiones = (r: Ruta | null): boolean => r !== null && (r.nombre === 'revisiones' || r.nombre === 'revision');
const LISTA: Ruta = { nombre: 'revisiones', area: 'NUTRICION' };
const UNA: Ruta = { nombre: 'revision', area: 'ENTRENAMIENTO', id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' };

function novedad(view: 'NUTRITION_REVIEW' | 'TRAINING_REVIEW', referenceId: string | null): Novedad {
  return NovedadSchema.parse({
    newsId: '99999999-9999-4999-8999-999999999999',
    kind: 'REVIEW_RECORDED',
    scope: view === 'NUTRITION_REVIEW' ? 'NUTRICION' : 'ENTRENAMIENTO',
    source: { identityId: '11111111-1111-4111-8111-111111111111', displayName: 'Lucía' },
    title: 'Revisión de nutrición',
    body: 'Lucía registró una revisión de nutrición.',
    date: null,
    occurredAt: '2026-12-15T12:00:00.000Z',
    recordedAt: '2026-12-15T12:00:00.000Z',
    readAt: null,
    open: { view, referenceId },
  });
}
const NOVEDADES = [novedad('NUTRITION_REVIEW', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), novedad('NUTRITION_REVIEW', null), novedad('TRAINING_REVIEW', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), novedad('TRAINING_REVIEW', null)];

describe('con el interruptor apagado, ningún camino lleva a las revisiones', () => {
  test('el interruptor está apagado', () => {
    expect(REVISIONES_EN_LA_APP).toBe(false);
  });

  test('la novedad de una revisión se queda en Novedades', () => {
    for (const n of NOVEDADES) expect(rutaDeNovedad(n)).toBeNull();
  });

  test('el aviso del teléfono abre Novedades, nunca una revisión', () => {
    const app = fuente('../App.tsx');
    const manejo = app.slice(app.indexOf('escucharAvisosTocados((datos)'), app.indexOf('escucharAvisosTocados((datos)') + 300);
    expect(manejo).toContain("ir({ nombre: 'novedades' })");
    expect(manejo).not.toMatch(/revision/);
  });

  test('los enlaces que abren la app no llevan a las revisiones, ni los que las nombran', () => {
    for (const url of ['be://abrir', 'be://abrir/nutricion', 'be://abrir/entrenamiento', 'https://be.example/abrir/revisiones', 'be://abrir/revision', 'be://revisiones', 'https://be.example/revision/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa']) {
      olvidarElEnlaceInicial();
      const pendiente = crearPedidoPendiente();
      expect(esDeRevisiones(pendiente.recibir(url, true))).toBe(false);
      pendiente.recibir(url, false);
      expect(esDeRevisiones(pendiente.alIniciarSesion())).toBe(false);
    }
  });

  test('si igual se llega a la ruta, se muestra Inicio: al navegar, al volver y al mostrar', () => {
    const hoy: Ruta = { nombre: 'hoy' };
    // App.tsx muestra lo que resuelve `navegar` pasado por `rutaQueSePuedeMostrar`.
    const mostrada = (actual: Ruta, destino: Ruta, modo?: 'ir' | 'reemplazar') => rutaQueSePuedeMostrar(navegar(actual, destino, modo));
    expect(mostrada(hoy, LISTA)).toEqual(INICIO);
    expect(mostrada(hoy, UNA)).toEqual(INICIO);
    expect(mostrada({ nombre: 'novedades' }, UNA, 'reemplazar')).toEqual(INICIO);
    expect(rutaQueSePuedeMostrar(LISTA)).toEqual(INICIO);
    expect(rutaQueSePuedeMostrar(UNA)).toEqual(INICIO);
    // Una revisión que quedara en la cadena de «Atrás» también termina en Inicio al mostrarse.
    const conOrigen = { ...UNA, desde: LISTA } as Ruta;
    const atras = anterior(conOrigen);
    expect(atras && rutaQueSePuedeMostrar(atras)).toEqual(INICIO);
    // Las demás pantallas no cambian.
    expect(rutaQueSePuedeMostrar(hoy)).toEqual(hoy);
  });

  test('en el código, toda entrada a las revisiones pasa por el interruptor (Nutrición, Entrenamiento, Inicio y el resto)', () => {
    const pantallas = readdirSync(join(__dirname, 'pantallas')).filter((a) => a.endsWith('.tsx') && a !== 'revisiones.tsx');
    const archivos = [...pantallas.map((a) => `pantallas/${a}`), '../App.tsx'];
    const sinInterruptor: string[] = [];
    for (const a of archivos) {
      for (const linea of fuente(a).split('\n')) {
        if (/ir\(\{ nombre: 'revision(es)?'/.test(linea) && !linea.includes('REVISIONES_EN_LA_APP')) sinInterruptor.push(`${a}: ${linea.trim()}`);
      }
    }
    expect(sinInterruptor).toEqual([]);
    // Las dos entradas de siempre siguen en el código, detrás del interruptor, para volver a prenderlo.
    expect(fuente('pantallas/nutricion.tsx')).toContain("REVISIONES_EN_LA_APP ? <Boton texto={COPY_REVISIONES_PROPIAS.entrada}");
    // App.tsx pasa por el interruptor cada pantalla que muestra.
    expect(fuente('../App.tsx')).toContain('const r = rutaQueSePuedeMostrar(pedida);');
    expect(fuente('pantallas/entrenamiento.tsx')).toContain("REVISIONES_EN_LA_APP && vista !== 'HOY' ? <Boton texto={COPY_REVISIONES_PROPIAS.entrada}");
  });
});

describe('con el interruptor prendido, todo vuelve como estaba', () => {
  test('la novedad abre la revisión y la ruta se muestra', () => {
    expect(rutaDeNovedad(NOVEDADES[0]!, true)).toEqual({ nombre: 'revision', area: 'NUTRICION', id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' });
    expect(rutaDeNovedad(NOVEDADES[3]!, true)).toEqual({ nombre: 'revisiones', area: 'ENTRENAMIENTO' });
    expect(rutaQueSePuedeMostrar(UNA, true)).toEqual(UNA);
    expect(esDeRevisiones(rutaQueSePuedeMostrar(navegar({ nombre: 'hoy' }, LISTA), true))).toBe(true);
  });
});
