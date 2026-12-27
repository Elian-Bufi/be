/**
 * Las letras de la versión nueva de la app viajan adentro de la app (`apps/mobile/assets/letra`): no se bajan de ningún
 * servicio, cada una tiene su licencia al lado y un solo archivo del código las lee (`src/nuevo/letra.ts`).
 *
 * - Cada familia que `letra.ts` declara tiene su archivo, y no queda ningún archivo de letra sin usar.
 * - Cada archivo es una letra TrueType de verdad y el conjunto no engorda la app: tiene un tope de peso.
 * - Ninguna pieza nueva usa `fontWeight` ni escribe el nombre de una letra a mano: Android elige el archivo por el nombre
 *   de la familia, y con un peso aparte engrosaría la letra en lugar de usar la que corresponde.
 * - `expo-font` está declarado con la misma versión exacta que instala el lockfile.
 *
 * Uso: node --test scripts/letra-de-la-app.test.cjs
 */
const assert = require('node:assert/strict');
const { readFileSync, readdirSync, statSync } = require('node:fs');
const { join, relative } = require('node:path');
const test = require('node:test');

const RAIZ = join(__dirname, '..');
const APK = join(RAIZ, 'apps/mobile');
const LETRAS = join(APK, 'assets/letra');
const NUEVO = join(APK, 'src/nuevo');

const archivos = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? archivos(join(dir, n)) : [join(dir, n)]));
const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const codigo = (ruta) => sinComentarios(readFileSync(ruta, 'utf8'));
const corto = (ruta) => relative(APK, ruta).replaceAll('\\', '/');
const FUENTES = [...archivos(join(APK, 'src')), join(APK, 'App.tsx')].filter((r) => /\.tsx?$/.test(r));

const LETRA_TS = codigo(join(NUEVO, 'letra.ts'));
const DECLARADAS = [...LETRA_TS.matchAll(/'(be-[a-z0-9-]+)': require\('\.\.\/\.\.\/assets\/letra\/([a-z0-9-]+\.ttf)'\)/g)].map((m) => ({ familia: m[1], archivo: m[2] }));

test('cada familia de letra tiene su archivo en la app, y no sobra ninguno', () => {
  assert.equal(DECLARADAS.length, 7, 'las siete letras del kit: dos de Poppins, dos de Inter, dos de IBM Plex Mono y la cursiva de Instrument Serif');
  assert.equal(new Set(DECLARADAS.map((d) => d.familia)).size, DECLARADAS.length, 'cada familia se declara una sola vez');
  const enLaCarpeta = readdirSync(LETRAS).filter((n) => /\.(ttf|otf|woff2?)$/i.test(n)).sort();
  assert.deepEqual(DECLARADAS.map((d) => d.archivo).sort(), enLaCarpeta);
});

test('cada archivo es una letra TrueType, y entre todas no pasan los 700 KB', () => {
  let total = 0;
  for (const { archivo } of DECLARADAS) {
    const bytes = readFileSync(join(LETRAS, archivo));
    assert.deepEqual([...bytes.subarray(0, 4)], [0, 1, 0, 0], `${archivo} no empieza como un TrueType`);
    assert.ok(bytes.length > 10_000 && bytes.length < 200_000, `${archivo} pesa ${bytes.length} bytes`);
    total += bytes.length;
  }
  assert.ok(total < 700_000, `las siete pesan ${total} bytes`);
});

test('cada letra tiene su licencia al lado, y es la SIL Open Font License 1.1', () => {
  const licencias = readdirSync(LETRAS).filter((n) => /^LICENCIA-.*\.txt$/.test(n));
  for (const tipo of ['poppins', 'inter', 'ibm-plex-mono', 'instrument-serif']) {
    assert.ok(DECLARADAS.some((d) => d.archivo.startsWith(tipo)), `falta la letra ${tipo}`);
    const licencia = licencias.find((n) => n.toLowerCase() === `licencia-${tipo}.txt`);
    assert.ok(licencia, `falta la licencia de ${tipo}`);
    const texto = readFileSync(join(LETRAS, licencia), 'utf8');
    assert.match(texto, /SIL OPEN FONT LICENSE/i, licencia);
    assert.match(texto, /Version 1\.1/i, licencia);
    assert.match(texto, /Copyright/i, `${licencia} conserva el aviso de quién la hizo`);
  }
  assert.equal(licencias.length, 4, 'una licencia por tipo de letra');
});

test('un solo archivo del código lee las letras, y ninguna se baja de la red', () => {
  for (const ruta of FUENTES) {
    const t = codigo(ruta);
    // La prueba de los anchos abre los archivos para medirlos: no viaja en la app.
    if (corto(ruta) !== 'src/nuevo/letra.ts' && corto(ruta) !== 'src/nuevo/revisiones/compartir/anchos-de-letra.test.ts') {
      assert.doesNotMatch(t, /assets\/letra|from 'expo-font'/, `${corto(ruta)}: las letras se leen solo en src/nuevo/letra.ts`);
    }
    assert.doesNotMatch(t, /fonts\.googleapis|fonts\.gstatic|https?:\/\/[^'"`\s]*\.(ttf|otf|woff2?)/i, `${corto(ruta)}: una letra no se baja de la red`);
  }
  assert.match(LETRA_TS, /import \{ isLoaded, loadAsync \} from 'expo-font';/);
});

test('las piezas nuevas no usan fontWeight ni escriben el nombre de una letra a mano', () => {
  const piezas = archivos(NUEVO).filter((r) => /\.tsx?$/.test(r) && !/\.test\.ts$/.test(r));
  assert.ok(piezas.length >= 8, `se leyeron ${piezas.length} piezas`);
  for (const ruta of piezas) {
    const t = codigo(ruta);
    assert.doesNotMatch(t, /fontWeight/, `${corto(ruta)}: el peso se elige con la familia (LETRA.titulo, LETRA.textoFuerte…)`);
    if (corto(ruta) === 'src/nuevo/letra.ts') continue;
    assert.doesNotMatch(t, /fontFamily:\s*['"`]/, `${corto(ruta)}: la letra se nombra con LETRA.titulo, LETRA.texto…, no con su nombre escrito`);
    assert.doesNotMatch(t, /['"`]be-(titulo|texto|dato|realce)|Poppins|Inter\b|Plex|Instrument/, `${corto(ruta)}: el nombre de una familia de letra solo se escribe en letra.ts`);
  }
});

test('expo-font está declarado con la versión exacta del lockfile', () => {
  const declarada = JSON.parse(readFileSync(join(APK, 'package.json'), 'utf8')).dependencies['expo-font'];
  const candado = JSON.parse(readFileSync(join(RAIZ, 'package-lock.json'), 'utf8')).packages;
  assert.match(declarada, /^\d+\.\d+\.\d+$/, 'sin ^ ni ~: la misma versión en cada instalación');
  assert.equal(candado['apps/mobile'].dependencies['expo-font'], declarada);
  assert.equal(candado['node_modules/expo-font'].version, declarada);
  assert.equal(candado['node_modules/expo-font'].license, 'MIT');
});
