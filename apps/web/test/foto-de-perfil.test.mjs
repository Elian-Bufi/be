/**
 * DL-219 (pedido de Dirección del 2026-12-03) · la foto de perfil en el website, sin React:
 *  1. el encuadre cuadrado (`apps/web/src/lib/encuadre.ts`): cubre siempre el cuadrado, el zoom y la posición no dejan
 *     bordes vacíos, y arrastrar mueve la foto hacia donde va el dedo;
 *  2. la cuenta monta «Tu foto» con una sola línea, arriba de todo, y la tarjeta dice quién la ve;
 *  3. las listas del Espacio profesional, la ficha y los vínculos de la persona pasan la identidad al avatar.
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const { arrastrar, dondeDibujar, ENCUADRE_INICIAL, ZOOM_MAXIMO } = await import('../src/lib/encuadre.ts');

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (r) => readFileSync(join(WEB, r), 'utf8');
const cerca = (a, b) => Math.abs(a - b) < 1e-9;

test('el encuadre inicial centra la foto y la cubre justo, apaisada o vertical', () => {
  const apaisada = dondeDibujar(1200, 900, 640, ENCUADRE_INICIAL);
  assert.ok(cerca(apaisada.dh, 640));
  assert.ok(cerca(apaisada.dw, (1200 * 640) / 900));
  assert.ok(cerca(apaisada.dx, (640 - apaisada.dw) / 2));
  assert.equal(apaisada.dy, 0);
  const vertical = dondeDibujar(900, 1600, 280, ENCUADRE_INICIAL);
  assert.ok(cerca(vertical.dw, 280));
  assert.equal(vertical.dx, 0);
  assert.ok(vertical.dy < 0);
});

test('en los extremos de la posición, la foto toca el borde y nunca deja un hueco', () => {
  for (const zoom of [1, 1.7, ZOOM_MAXIMO, 10]) {
    for (const x of [-1, -0.3, 0, 0.6, 1, 5]) {
      for (const y of [-1, 0, 1, -7]) {
        const d = dondeDibujar(1000, 700, 640, { zoom, x, y });
        assert.ok(d.dx <= 1e-9 && d.dx + d.dw >= 640 - 1e-9, `x ${zoom} ${x}`);
        assert.ok(d.dy <= 1e-9 && d.dy + d.dh >= 640 - 1e-9, `y ${zoom} ${y}`);
      }
    }
  }
  assert.ok(cerca(dondeDibujar(1000, 700, 640, { zoom: 2, x: -1, y: 0 }).dx, 0));
  const derecha = dondeDibujar(1000, 700, 640, { zoom: 2, x: 1, y: 0 });
  assert.ok(cerca(derecha.dx + derecha.dw, 640));
  // El zoom no pasa del máximo ni baja de 1.
  assert.deepEqual(dondeDibujar(1000, 700, 640, { zoom: 10, x: 0, y: 0 }), dondeDibujar(1000, 700, 640, { zoom: ZOOM_MAXIMO, x: 0, y: 0 }));
  assert.deepEqual(dondeDibujar(1000, 700, 640, { zoom: 0.2, x: 0, y: 0 }), dondeDibujar(1000, 700, 640, ENCUADRE_INICIAL));
});

test('arrastrar hacia la derecha muestra más de la izquierda; en el eje sin margen, queda centrada', () => {
  const desde = { zoom: 1, x: 0, y: 0 };
  const a = arrastrar(1200, 900, 280, desde, 40, 30);
  assert.ok(a.x < 0);
  assert.equal(a.y, 0);
  assert.equal(arrastrar(1200, 900, 280, desde, 10_000, 0).x, -1);
  assert.equal(arrastrar(1200, 900, 280, desde, -10_000, 0).x, 1);
  const conZoom = arrastrar(1200, 900, 280, { zoom: 2, x: 0, y: 0 }, 0, -30);
  assert.ok(conZoom.y > 0);
});

test('la cuenta monta «Tu foto» arriba de todo, con una sola línea, y la tarjeta dice quién la ve', () => {
  const cuenta = leer('src/app/account/cuenta.tsx');
  assert.match(cuenta, /<div className="secciones[^"]*">\s*\{\/\*[^]*?\*\/\}\s*<FotoDePerfil \/>/);
  const tarjeta = leer('src/components/foto-de-perfil.tsx');
  assert.match(tarjeta, /Subir una foto/);
  assert.match(tarjeta, /quienLaVe:/);
  assert.match(tarjeta, /finalidad: 'PROFILE_PHOTO', procedencia: 'PERSON_PROVIDED', autoria: null/);
  assert.match(tarjeta, /olvidarFotoDePerfil\(identidad\)/);
  // Sin librerías de afuera: el recorte es un canvas propio.
  assert.doesNotMatch(tarjeta, /from '(react-easy-crop|cropperjs|react-image-crop)'/);
});

test('las listas, la ficha, los vínculos de la persona y el menú pasan la identidad al avatar', () => {
  const casos = [
    ['src/app/pro/asesorados.tsx', 'identidad={persona.identityId}'],
    ['src/app/pro/te-toca-a-vos.tsx', 'identidad={p.advisee.identityId}'],
    ['src/app/pro/esperan-respuesta.tsx', 'identidad={p.advisee.identityId}'],
    ['src/app/pro/tu-semana-en-pantalla.tsx', 'identidad={f.advisee.identityId}'],
    ['src/app/pro/advisees/workspace.tsx', 'identidad={id}'],
    ['src/app/account/relationships/vinculos.tsx', 'identidad={v.professional.identityId}'],
    ['src/components/menu-de-cuenta.tsx', 'identidad={sesion?.identidadId}'],
  ];
  for (const [archivo, uso] of casos) assert.ok(leer(archivo).includes(uso), `${archivo} no pasa ${uso}`);
});

test('una lista hace una sola lectura de fotos, de a 100, y no muestra lo que no vino', () => {
  const lib = leer('src/lib/fotos-de-perfil.tsx');
  assert.match(lib, /const POR_LECTURA = 100;/);
  assert.match(lib, /api\.fotosDePerfil\(token, ids\)/);
  assert.match(lib, /apiAdministrativa\.fotosDePerfil\(token, ids\)/);
  // Las imágenes de la API se muestran como data URL (la CSP solo admite `self` y `data:`).
  assert.match(lib, /leerComoDataUrl/);
});
