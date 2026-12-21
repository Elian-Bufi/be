/**
 * Las fotos de chequeo reales en el informe de revisión (pedido de Dirección del 2026-12-10). Las reglas, sin React
 * (`informe/fotos-del-informe-reglas.ts`); las pantallas, leyendo los componentes, como el resto de las pruebas del website:
 * - IF-01: en el armado, un hallazgo con fotos nace de dos chequeos de una misma pose, y sin dos no hay qué sumar;
 * - IF-02: en las salidas, cada foto dice cómo viene: retirada («foto retirada»), no disponible (sin el permiso, como si no
 *   hubiera chequeos) o para bajar; nunca otra en su lugar;
 * - IF-03: se bajan con la sesión (blob, data URL), nunca con `<img src>` contra la API, y vencen con su enlace;
 * - IF-04: van en el armado (el comparador con la cortina), en la presentación y en el PDF (lado a lado); en el recap no
 *   (DL-237, regla 3).
 * Cada prueba dice la mutación que la pone en rojo.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import test from 'node:test';

const gancho = `export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@be/domain') return siguiente(new URL('../../../packages/domain/dist/index.js', ${JSON.stringify(import.meta.url)}).href, contexto);
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(gancho), import.meta.url);

const R = await import('../src/app/pro/advisees/informe/fotos-del-informe-reglas.ts');
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const SALIDAS = leer('app/pro/advisees/informe/salidas.tsx');
const FOTOS = leer('app/pro/advisees/informe/fotos-del-informe.tsx');
const RECAP = leer('app/pro/advisees/informe/recap.tsx');
const ARMADO = leer('app/pro/advisees/informe/armado-del-informe.tsx');
const HOOK = leer('lib/use-fotos-para-comparar.ts');
const COMPARADOR = leer('components/comparador-de-fotos.tsx');

const chequeo = (id, fecha, poses) => ({ id, fecha, fotos: poses.map((pose, i) => ({ pose, fotoId: `${id}-${i}` })) });

test('IF-01 · el hallazgo con fotos nace de dos chequeos de una misma pose; sin dos, nada', () => {
  // Mutación: elegir una pose con un solo chequeo (o el mismo chequeo dos veces) la pone en rojo.
  assert.equal(R.comparacionParaAgregar([chequeo('a', '2026-11-01', ['FRONT'])]), null);
  assert.equal(R.comparacionParaAgregar([chequeo('a', '2026-11-01', ['FRONT']), chequeo('b', '2026-12-01', ['SIDE'])]), null);
  const par = R.comparacionParaAgregar([chequeo('a', '2026-11-01', ['FRONT', 'SIDE']), chequeo('b', '2026-12-01', ['SIDE']), chequeo('c', '2026-12-10', ['SIDE'])]);
  assert.equal(par.pose, 'SIDE');
  assert.notEqual(par.checkAId, par.checkBId);
  assert.ok(['a', 'b', 'c'].includes(par.checkAId) && ['a', 'b', 'c'].includes(par.checkBId));
  // El botón «Fotos» del armado agrega el hallazgo con la cortina, y el comparador guarda lo que se elige.
  assert.match(ARMADO, /evidence: \{ kind: 'PHOTOS', \.\.\.par, mode: 'CURTAIN' \}/);
  assert.match(ARMADO, /<FotosEnElArmado evidencia=\{h\.evidence\} fotos=\{fotos\} onCambiar=\{onCambiar\} \/>/);
  assert.match(ARMADO, /<ComparadorDeFotos[\s\S]*?alCambiar=\{alCambiar\}/);
  assert.doesNotMatch(ARMADO, /que llega en su propia entrega/);
});

test('IF-02 · cada foto dice cómo viene: retirada, no disponible o para bajar; nunca otra en su lugar', () => {
  // Mutación: mostrar una no disponible como «cargando» (o una retirada como no disponible) la pone en rojo.
  const informe = {
    findings: [
      { number: 1, evidence: { kind: 'CHARTS' } },
      { number: 2, evidence: { kind: 'PHOTOS', checkA: { state: 'WITHDRAWN', imagePath: null }, checkB: { state: 'AVAILABLE', imagePath: '/advisees/x/check-in-photos/content/t' } } },
      { number: 3, evidence: { kind: 'PHOTOS', checkA: { state: 'UNAVAILABLE', imagePath: null }, checkB: { state: 'AVAILABLE', imagePath: null } } },
    ],
  };
  const fotos = R.fotosDelInforme(informe);
  assert.deepEqual(
    fotos.map((f) => [f.clave, R.estadoSinBajar(f).estado]),
    [
      ['2-A', 'retirada'],
      ['2-B', 'cargando'],
      ['3-A', 'no-disponible'],
      ['3-B', 'no-disponible'],
    ],
  );
  assert.deepEqual(R.MODO_EN_EL_COMPARADOR, { SIDE_BY_SIDE: 'lado-a-lado', CURTAIN: 'cortina' });
});

test('IF-03 · se bajan con la sesión y vencen con su enlace: nada de <img src> contra la API', () => {
  // Mutación: volver a `<img src={c.imagePath}` en las salidas, o bajarlas sin la sesión, la pone en rojo.
  assert.doesNotMatch(SALIDAS, /<img src=\{c\.imagePath\}/);
  assert.doesNotMatch(SALIDAS + FOTOS, /src=\{[^}]*imagePath/);
  assert.match(FOTOS, /bajarFotoConLaSesion\(token, \{ estado: 'disponible', url: api\.urlDe\(f\.ruta\)/);
  assert.match(HOOK, /headers: \{ Authorization: `Bearer \$\{token\}` \}/);
  assert.match(HOOK, /leerComoDataUrl\(await r\.blob\(\)\)/);
  // Vencen con su enlace: un minuto antes de los 15, se olvidan y se vuelve a leer el informe.
  assert.equal(R.VIDA_DE_LAS_FOTOS_MS, 14 * 60_000);
  assert.match(FOTOS, /setTimeout\(\(\) => \{\n\s+setFotos\(new Map\(lista\.map\(\(f\) => \[f\.clave, estadoSinBajar\(f\)\] as const\)\)\);\n\s+releer\(\);/);
  assert.match(SALIDAS, /const releer = useCallback\(\(\) => void leer\(true\), \[leer\]\);/);
});

test('IF-04 · en la presentación (lado a lado o cortina) y en el PDF (lado a lado); en el recap, nunca', () => {
  // Mutación: volver a dibujar las fotos en el recap, o una cortina en el PDF, la pone en rojo.
  assert.match(SALIDAS, /<ProveedorDeFotosDelInforme token=\{l\.token\} informe=\{l\.informe\} releer=\{releer\}>/);
  assert.match(SALIDAS, /<FotosDelHallazgo hallazgo=\{h\} \/>/);
  assert.match(SALIDAS, /<FotosDelHallazgo hallazgo=\{h\} paraImprimir \/>/);
  assert.match(FOTOS, /modo=\{paraImprimir \? 'lado-a-lado' : MODO_EN_EL_COMPARADOR\[e\.mode\]\}/);
  assert.doesNotMatch(RECAP, /FotosDelHallazgo|e\.kind === 'PHOTOS'/);
  assert.match(RECAP, /const dibujable = e\.kind === 'CHARTS' \|\| e\.kind === 'FIGURE';/);
});

test('IF-05 · revisión del PR 397: la comparación guardada, tal cual; el lado que ya no está es «foto retirada»', () => {
  // Mutación: completar el lado que falta con otro chequeo (el más viejo o el más nuevo) la pone en rojo.
  const lista = [chequeo('a', '2026-11-01', ['FRONT']), chequeo('b', '2026-12-01', ['FRONT', 'SIDE'])];
  const entera = R.comparacionGuardada(lista, { pose: 'FRONT', checkAId: 'a', checkBId: 'b' });
  assert.deepEqual(entera, { antes: { fotoId: 'a-0', fecha: '2026-11-01' }, despues: { fotoId: 'b-0', fecha: '2026-12-01' }, completa: true });
  // El chequeo «c» se borró (o quedó afuera): ese lado no tiene foto, y no se reemplaza.
  const sinUno = R.comparacionGuardada(lista, { pose: 'FRONT', checkAId: 'c', checkBId: 'b' });
  assert.deepEqual(sinUno, { antes: { fotoId: null, fecha: '' }, despues: { fotoId: 'b-0', fecha: '2026-12-01' }, completa: false });
  // Con la pose que el chequeo no tiene, tampoco.
  assert.equal(R.comparacionGuardada(lista, { pose: 'SIDE', checkAId: 'a', checkBId: 'b' }).completa, false);
});

test('IF-06 · revisión del PR 397: el armado no reescribe solo, lee las fotos cuando hacen falta y separa el error del permiso', () => {
  // Mutación: que el comparador avise lo que acomodó al abrirse, o leer las fotos en cada armado, la pone en rojo.
  assert.match(COMPARADOR, /if \(avisarSoloAlTocar && !tocado\.current\) return;/);
  assert.match(ARMADO, /alCambiar=\{alCambiar\}\n\s+avisarSoloAlTocar/);
  assert.match(ARMADO, /if \(!guardada\.completa && !eligiendo\)/);
  assert.match(ARMADO, /useFotosParaComparar\(conFotos \? persona\.token : null,/);
  assert.match(ARMADO, /useState\(\(\) => informe\.findings\.some\(\(h\) => h\.evidence\?\.kind === 'PHOTOS'\)\)/);
  assert.match(ARMADO, /if \(fotos\.lectura\.tipo === 'error'\) return <NoSeLeyeronLasFotos fotos=\{fotos\} \/>;/);
  // El recap no pide las fotos.
  assert.match(SALIDAS, /api\.informeParaLasSalidas\(token, reviewId, \{ sinFotos: salida === 'recap' \}\)/);
});

test('IF-07 · las fotos de un hallazgo usan todo el ancho de la caja, en la presentación y en el PDF (mutación: la grilla de dos columnas)', () => {
  const css = leer('app/pro/advisees/informe/salidas.css');
  const bloque = (selector) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))?.[1] ?? '';
  // `DosFotos` es una sola pieza: una grilla de dos columnas la dejaba en la mitad izquierda.
  assert.doesNotMatch(bloque('.salida__fotos'), /grid-template-columns/);
  assert.match(bloque('.salida__fotos > figure'), /width: 100%/);
  // Cada marco abraza su foto (3:4) y el par va centrado; en la diapositiva, las fotos llenan la caja a lo alto.
  assert.match(bloque('.salida__fotos .comparador-de-fotos__marco'), /aspect-ratio: 3 \/ 4/);
  assert.match(bloque('.salida__fotos .comparador-de-fotos__escena'), /margin-inline: auto/);
  assert.match(bloque('.hallazgo__evidencia:has(.salida__fotos)'), /align-self: stretch/);
  // En la hoja, un alto fijo en milímetros: el del comparador, en vh, no sirve para imprimir.
  assert.match(bloque('.pdf .salida__fotos .comparador-de-fotos__marco'), /height: \d+mm/);
  // Revisión del PR 421: con la foto, el marco la abraza exacta (sin franjas de relleno): la foto lleva el alto.
  const abrazo = bloque('.pdf .salida__fotos .comparador-de-fotos__marco:has(> .comparador-de-fotos__imagen)');
  assert.match(abrazo, /aspect-ratio: auto/);
  assert.match(abrazo, /height: auto/);
  assert.match(abrazo, /background: none/);
  assert.match(bloque('.pdf .salida__fotos .comparador-de-fotos__imagen'), /height: \d+mm;\s*width: auto/);
});