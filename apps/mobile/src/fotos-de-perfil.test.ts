import { describe, expect, test } from '@jest/globals';
import type { FotoDePerfil } from '@be/domain';
import { crearFotosDePerfil, cuadradoDelCentro } from './fotos-de-perfil';

/**
 * DL-219 · las fotos de perfil en la APK, sin teléfono: una lectura para los avatares del mismo momento, lo que no vino
 * es «sin foto», y la propia se vuelve a pedir al cambiarla.
 */
const A = '0b6f1c1e-1111-4a2b-8c3d-00000000000a';
const B = '0b6f1c1e-1111-4a2b-8c3d-00000000000b';
const foto = (identityId: string, expiresAt: string): FotoDePerfil => ({
  identityId,
  mediaId: `m-${identityId.slice(-1)}`,
  thumbnail: `/media/content/chica.${identityId.slice(-1)}`,
  medium: `/media/content/grande.${identityId.slice(-1)}`,
  expiresAt,
  updatedAt: '2026-12-03T10:00:00.000Z',
});

function preparar(respuesta: (ids: readonly string[]) => FotoDePerfil[] | null) {
  let ahora = Date.parse('2026-12-03T12:00:00.000Z');
  const pedidos: (readonly string[])[] = [];
  const pendientes: (() => void)[] = [];
  const fotos = crearFotosDePerfil({
    pedir: async (_token, ids) => {
      pedidos.push(ids);
      const r = respuesta(ids);
      return r ? { ok: true, datos: { data: r } } : { ok: false };
    },
    urlDe: (ruta) => `https://api.example/api/v1${ruta}`,
    ahoraMs: () => ahora,
    esperar: (listo) => pendientes.push(listo),
  });
  const soltar = async () => {
    for (const p of pendientes.splice(0)) p();
    await new Promise<void>((r) => setImmediate(() => r()));
  };
  return { fotos, pedidos, soltar, pasar: (ms: number) => (ahora += ms) };
}

describe('las fotos de perfil en la APK', () => {
  test('los avatares del mismo momento hacen una sola lectura; lo que no vino es «sin foto»', async () => {
    const { fotos, pedidos, soltar } = preparar(() => [foto(A, '2026-12-03T12:15:00.000Z')]);
    fotos.pedir('t', A);
    fotos.pedir('t', B);
    fotos.pedir('t', A);
    expect(fotos.estado('t', A)).toEqual({ tipo: 'cargando' });
    await soltar();
    expect(pedidos).toEqual([[A, B]]);
    expect(fotos.estado('t', A)).toEqual({ tipo: 'lista', url: 'https://api.example/api/v1/media/content/chica.a', urlGrande: 'https://api.example/api/v1/media/content/grande.a', mediaId: 'm-a' });
    expect(fotos.estado('t', B)).toEqual({ tipo: 'sin-foto' });
    // Recordada: pedirla de nuevo no hace otra lectura.
    fotos.pedir('t', A);
    await soltar();
    expect(pedidos).toHaveLength(1);
  });

  test('con el reloj del teléfono adelantado, la foto se ve y no se vuelve a pedir sin parar', async () => {
    // La ruta vence a las 12:15 del servidor, y el teléfono dice 15:00: para él ya venció.
    const { fotos, pedidos, soltar, pasar } = preparar(() => [foto(A, '2026-12-03T12:15:00.000Z')]);
    pasar(3 * 60 * 60_000);
    fotos.pedir('t', A);
    await soltar();
    expect(fotos.estado('t', A).tipo).toBe('lista');
    for (let i = 0; i < 20; i++) {
      fotos.pedir('t', A);
      await soltar();
    }
    expect(pedidos).toHaveLength(1);
    // Pasado el medio minuto, otra sola vez.
    pasar(31_000);
    fotos.pedir('t', A);
    fotos.pedir('t', A);
    await soltar();
    expect(pedidos).toHaveLength(2);
  });

  test('un minuto antes de que venza la ruta, se vuelve a pedir; una lectura que falló, al rato', async () => {
    let falla = true;
    const { fotos, pedidos, soltar, pasar } = preparar(() => (falla ? null : [foto(A, '2026-12-03T12:15:00.000Z')]));
    fotos.pedir('t', A);
    await soltar();
    expect(fotos.estado('t', A)).toEqual({ tipo: 'sin-foto' });
    falla = false;
    pasar(31_000);
    expect(fotos.estado('t', A)).toEqual({ tipo: 'cargando' });
    fotos.pedir('t', A);
    await soltar();
    expect(fotos.estado('t', A).tipo).toBe('lista');
    pasar(14 * 60_000);
    expect(fotos.estado('t', A).tipo).toBe('cargando');
    expect(pedidos).toHaveLength(2);
  });

  test('olvidar la propia la vuelve a pedir y avisa a quien la muestra', async () => {
    const { fotos, pedidos, soltar } = preparar(() => []);
    let avisos = 0;
    fotos.suscribir(() => avisos++);
    fotos.pedir('t', A);
    await soltar();
    const antes = avisos;
    fotos.olvidar(A.toUpperCase());
    expect(avisos).toBe(antes + 1);
    expect(fotos.estado('t', A)).toEqual({ tipo: 'cargando' });
    fotos.pedir('t', A);
    await soltar();
    expect(pedidos).toHaveLength(2);
  });

  test('el cuadrado del centro, para cuando el teléfono no recortó', () => {
    expect(cuadradoDelCentro(1200, 900)).toEqual({ originX: 150, originY: 0, width: 900, height: 900 });
    expect(cuadradoDelCentro(900, 1601)).toEqual({ originX: 0, originY: 350, width: 900, height: 900 });
    expect(cuadradoDelCentro(640, 640)).toEqual({ originX: 0, originY: 0, width: 640, height: 640 });
  });
});

declare const require: (modulo: string) => { readFileSync(ruta: string, codificacion: string): string; join(...partes: string[]): string };
declare const __dirname: string;
const leerFuente = (...partes: string[]) => require('node:fs').readFileSync(require('node:path').join(__dirname, ...partes), 'utf8');

describe('DL-166 · la foto de perfil, solo en Perfil (decisión de Dirección del 2026-12-03)', () => {
  test('la cabecera no lleva tu foto: ni la importa ni App.tsx se la pasa', () => {
    expect(leerFuente('cabecera.tsx')).not.toMatch(/foto-de-perfil|fotoPropia|TuFoto/);
    expect(leerFuente('..', 'App.tsx')).not.toMatch(/fotoPropia/);
    expect(leerFuente('foto-de-perfil.tsx')).not.toMatch(/export function TuFotoEnLaCabecera/);
  });
});
