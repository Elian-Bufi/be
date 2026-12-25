/**
 * DL-235 (ratificada por Dirección el 2026-12-10) · las fotos de chequeo en el website, sin React:
 *  1. lo que se pide a la API y lo que se dibuja (`src/lib/fotos-de-chequeo.ts`): una foto retirada nunca se reemplaza,
 *     un 404 deja todas como retiradas, y se vuelve a pedir una ruta antes de que venza;
 *  2. `ComparadorDeFotos` se maneja con teclado (pestañas, opciones y una cortina que es un deslizador) y dice cada foto en
 *     texto; su hoja de estilos usa solo tokens;
 *  3. la sección de Antropometría aparece solo si la persona se las compartió (sin eso, nada nuevo se ve).
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// Los archivos de la web se importan entre ellos sin extensión: acá se la agrega.
const gancho = `export async function resolve(especificador, contexto, siguiente) {
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const { chequeosParaElComparador, fotosDeLaRespuesta, fotosQueFaltan, MARGEN_ANTES_DE_VENCER_MS } = await import('../src/lib/fotos-de-chequeo.ts');
const { LO_QUE_DURA_LA_RUTA_MS, LO_RECIEN_LEIDO_VALE_MS, venceLaRuta } = await import('../src/lib/vence-la-ruta.ts');

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (r) => readFileSync(join(WEB, r), 'utf8');
const urlDe = (ruta) => `https://api.example.invalid/api/v1${ruta}`;
const AL_LEER = Date.parse('2026-12-07T12:00:00.000Z');

test('los chequeos de API-FCH-05 llegan al comparador con su fecha y la foto de cada pose', () => {
  const datos = { sharedSince: '2026-12-01T12:00:00.000Z', checkIns: [{ checkInId: 'c1', takenOn: '2026-11-06', photos: [{ photoId: 'f1', pose: 'FRONT' }, { photoId: 'f2', pose: 'SIDE' }] }] };
  assert.deepEqual(chequeosParaElComparador(datos), [{ id: 'c1', fecha: '2026-11-06', fotos: [{ pose: 'FRONT', fotoId: 'f1' }, { pose: 'SIDE', fotoId: 'f2' }] }]);
});

test('una foto retirada queda «retirada», sin ruta y sin otra foto en su lugar; un 404 retira todas; otra falla es un error que se reintenta', () => {
  const ok = { ok: true, datos: { data: { expiresAt: '2026-12-07T12:15:00.000Z', photos: [{ photoId: 'f1', status: 'AVAILABLE', pose: 'FRONT', takenOn: '2026-12-01', width: 600, height: 900, image: '/media/content/a.b', thumbnail: '/media/content/c.d' }, { photoId: 'f2', status: 'WITHDRAWN' }] } } };
  const fotos = fotosDeLaRespuesta(['f1', 'f2', 'f3'], ok, urlDe, AL_LEER);
  assert.deepEqual(fotos.get('f1'), { estado: 'disponible', url: 'https://api.example.invalid/api/v1/media/content/a.b', ancho: 600, alto: 900, venceMs: Date.parse('2026-12-07T12:15:00.000Z') });
  assert.deepEqual(fotos.get('f2'), { estado: 'retirada' });
  assert.deepEqual(fotos.get('f3'), { estado: 'retirada' }, 'una que no volvió no se inventa');
  const sinPermiso = fotosDeLaRespuesta(['f1'], { ok: false, tipo: 'API', codigo: 'RESOURCE_NOT_FOUND' }, urlDe, AL_LEER);
  assert.deepEqual(sinPermiso.get('f1'), { estado: 'retirada' });
  const sinRed = fotosDeLaRespuesta(['f1'], { ok: false, tipo: 'RED' }, urlDe, AL_LEER);
  assert.deepEqual(sinRed.get('f1'), { estado: 'error' });
});

test('se piden solo las fotos que faltan, las que fallaron y las que vencen pronto; las retiradas no se vuelven a pedir', () => {
  const ahora = Date.parse('2026-12-07T12:00:00.000Z');
  const cargadas = new Map([
    ['vigente', { estado: 'disponible', url: 'x', ancho: 1, alto: 1, venceMs: ahora + 10 * 60_000 }],
    ['por-vencer', { estado: 'disponible', url: 'x', ancho: 1, alto: 1, venceMs: ahora + MARGEN_ANTES_DE_VENCER_MS - 1 }],
    ['retirada', { estado: 'retirada' }],
    ['fallida', { estado: 'error' }],
  ]);
  assert.deepEqual(fotosQueFaltan(['vigente', 'por-vencer', 'retirada', 'fallida', 'nueva', 'nueva', null, undefined], cargadas, ahora), ['por-vencer', 'fallida', 'nueva']);
});

test('con la hora de la computadora adelantada, la foto recién leída se ve y no se vuelve a pedir enseguida', () => {
  const expiresAt = '2026-12-07T12:15:00.000Z';
  const ok = { ok: true, datos: { data: { expiresAt, photos: [{ photoId: 'f1', status: 'AVAILABLE', pose: 'FRONT', takenOn: '2026-12-01', width: 600, height: 900, image: '/media/content/a.b', thumbnail: '/media/content/c.d' }] } } };
  for (const minutos of [0, 14, 15, 180]) {
    const ahora = AL_LEER + minutos * 60_000;
    const fotos = fotosDeLaRespuesta(['f1'], ok, urlDe, ahora);
    assert.ok(fotos.get('f1').venceMs > ahora, `${minutos} minutos: se puede mostrar`);
    assert.deepEqual(fotosQueFaltan(['f1'], fotos, ahora), [], `${minutos} minutos: no se vuelve a pedir`);
    assert.deepEqual(fotosQueFaltan(['f1'], fotos, ahora + 15 * 60_000), ['f1'], `${minutos} minutos: se renueva antes de los quince`);
  }
  // En hora, manda lo que dice la API; el piso es menor que lo que dura la ruta. Una fecha que no se entiende no la deja sin vencer.
  assert.equal(venceLaRuta(expiresAt, AL_LEER), Date.parse(expiresAt));
  assert.equal(LO_QUE_DURA_LA_RUTA_MS, 15 * 60_000);
  assert.ok(LO_RECIEN_LEIDO_VALE_MS < LO_QUE_DURA_LA_RUTA_MS);
  assert.equal(venceLaRuta('no es una fecha', AL_LEER), AL_LEER + LO_RECIEN_LEIDO_VALE_MS);
});

test('con la hora de la computadora atrasada, la foto no vale más que su ruta: a los quince minutos se vuelve a decidir el acceso', () => {
  const expiresAt = '2026-12-07T12:15:00.000Z';
  const ok = { ok: true, datos: { data: { expiresAt, photos: [{ photoId: 'f1', status: 'AVAILABLE', pose: 'FRONT', takenOn: '2026-12-01', width: 600, height: 900, image: '/media/content/a.b', thumbnail: '/media/content/c.d' }] } } };
  for (const minutos of [1, 30, 180, 60 * 24 * 365]) {
    const ahora = AL_LEER - minutos * 60_000;
    const fotos = fotosDeLaRespuesta(['f1'], ok, urlDe, ahora);
    assert.equal(fotos.get('f1').venceMs, ahora + LO_QUE_DURA_LA_RUTA_MS, `${minutos} minutos`);
    assert.deepEqual(fotosQueFaltan(['f1'], fotos, ahora + 13 * 60_000), [], `${minutos} minutos: mientras dura, no se vuelve a pedir`);
    assert.deepEqual(fotosQueFaltan(['f1'], fotos, ahora + 14 * 60_000), ['f1'], `${minutos} minutos: se renueva a los catorce`);
  }
});

test('si la lectura de las fotos falla, se reintenta cada medio minuto y no en el momento: pedirFotos no depende de las fotos', () => {
  const h = leer('src/lib/use-fotos-para-comparar.ts');
  const pedir = /const pedirFotos = useCallback\(([\s\S]*?)\n  \);/.exec(h)?.[1] ?? '';
  assert.match(pedir, /\n    \[token, asesoradoId, sesionPerdida, tanda\],$/);
  assert.match(pedir, /fotosQueFaltan\(ids, fotosDeAhora\.current, Date\.now\(\)\)/);
  // Otra tanda empieza al volver a leer y al olvidar las vencidas: son los dos momentos en que hay que pedirlas ya.
  assert.equal((h.match(/setTanda\(\(t\) => t \+ 1\);/g) ?? []).length, 2);
  const c = leer('src/components/comparador-de-fotos.tsx');
  assert.equal((c.match(/setInterval\(\(\) => pedirFotos\(/g) ?? []).length, 2);
  assert.match(leer('src/lib/fotos-de-perfil.tsx'), /const hasta = foto \? venceLaRuta\(foto\.expiresAt, ahora\) - MARGEN_DE_LA_RUTA_MS :/);
});

test('ComparadorDeFotos: pestañas de pose, «Lado a lado» y «Cortina», y una cortina que es un deslizador manejable con teclado', () => {
  const c = leer('src/components/comparador-de-fotos.tsx');
  assert.match(c, /role="tablist"/);
  assert.match(c, /role="tab"/);
  assert.match(c, /aria-selected=\{pose === p\}/);
  assert.match(c, /role="radiogroup"/);
  assert.match(c, /role="radio"/);
  assert.match(c, /role="slider"/);
  assert.match(c, /aria-valuetext=\{C\.cortinaValor\(valor\)\}/);
  assert.match(c, /aria-valuemin=\{0\}/);
  assert.match(c, /aria-valuemax=\{100\}/);
  assert.match(c, /tabIndex=\{0\}/);
  assert.match(c, /moverLaCortina\(valor, e\.key\)/);
  assert.match(c, /aria-pressed=\{elegida\}/);
  // Cada foto dice qué es; la retirada lo dice en texto y nunca muestra otra foto.
  assert.match(c, /alt=\{alt\}/);
  assert.match(c, /C\.fotoRetirada/);
  // Las rutas firmadas vencen: se vuelven a pedir.
  assert.match(c, /setInterval\(\(\) => pedirFotos/);
  // El informe de la revisión vuelve a dibujar una comparación guardada (la pose, dos fotos y sus fechas), sin elegir nada.
  assert.match(c, /export function DosFotos/);
  assert.match(c, /antes\.fotoId \? foto\(antes\.fotoId\) : \(\{ estado: 'retirada' \} as const\)/);
});

test('la hoja de estilos del comparador usa solo tokens: ningún color escrito', () => {
  const css = leer('src/components/comparador-de-fotos.css');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i);
  assert.doesNotMatch(css, /rgba?\(/i);
  assert.match(css, /var\(--navy\)/);
});

test('la sección «Fotos de chequeo» de Antropometría aparece solo si la persona se las compartió (API-FCH-05 responde)', () => {
  const a = leer('src/app/pro/advisees/anthropometry/antropometria.tsx');
  assert.match(a, /const conFotos = fotosDeChequeo\.lectura\.tipo === 'lista'/);
  assert.match(a, /conFotos \? \[\.\.\.SECCIONES, SECCION_DE_FOTOS\] : SECCIONES/);
  assert.match(a, /pedida === 'fotos' && fotosDeChequeo\.lectura\.tipo === 'no-disponible' \? 'resumen'/);
  const h = leer('src/lib/use-fotos-para-comparar.ts');
  assert.match(h, /r\.codigo === 'RESOURCE_NOT_FOUND'\) setLectura\(\{ tipo: 'no-disponible' \}\)/);
  // La política de contenido solo deja imágenes 'self' y data: (render.yaml): las fotos se bajan sin guardarse y se
  // muestran como data URL, en la memoria de la pestaña.
  // Revisión del PR 381: la ruta no es al portador (va con la sesión del profesional), la foto en memoria vence con su
  // enlace (nada de «para siempre») y un 403 o un 404 la deja como retirada.
  assert.match(h, /fetch\(foto\.url, \{ credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', headers: \{ Authorization: `Bearer \$\{token\}` \} \}\)/);
  assert.match(h, /leerComoDataUrl\(await r\.blob\(\)\)/);
  assert.doesNotMatch(h, /Infinity/);
  assert.match(h, /r\.status === 404 \|\| r\.status === 403 \? \{ estado: 'retirada' \}/);
  assert.match(h, /f\.venceMs <= Date\.now\(\)/);
  assert.match(leer('../../render.yaml'), /img-src 'self' data:/);
  // El website no declara la capacidad de la APK: la persona comparte sus fotos solo desde la app.
  assert.doesNotMatch(leer('src/lib/api.ts'), /CAPACIDAD_FOTOS_DE_CHEQUEO/);
});
