/**
 * La versión nueva de la app convive con la de siempre (Dirección, 2026-12-24: la de la tesis se guarda, con su acceso).
 * Estas reglas cuidan que una no se meta en la otra:
 *
 * - **La de siempre no depende de la nueva.** Lo nuevo vive en `apps/mobile/src/nuevo/`, y fuera de esa carpeta solo
 *   App.tsx lo importa, por una sola puerta (`nuevo/marco.ts`). Borrar la carpeta deja a la de siempre como estaba.
 * - **La nueva no se pinta con los colores de la de siempre.** Sus piezas no importan la paleta ni los estilos viejos; lo
 *   poco que todavía toman prestado con el aspecto de siempre está listado acá, pieza por pieza: es lo que falta pasar.
 * - **El marco es uno solo.** Las dos versiones entregan las mismas piezas, con los mismos nombres, y App.tsx elige un
 *   juego o el otro: la nueva, solo si es la que está a la vista y hay sesión.
 * - **Arranca en la de siempre**, y la persona la cambia en Perfil.
 * - **Las piezas nuevas respetan las trampas ya conocidas de la app** (`para-el-lector`, `preguntas`, `fondo-dibujado`).
 *
 * Uso: node --test scripts/version-nueva-de-la-app.test.cjs
 */
const assert = require('node:assert/strict');
const { readFileSync, readdirSync, statSync } = require('node:fs');
const { join, relative } = require('node:path');
const test = require('node:test');

const APK = join(__dirname, '..', 'apps/mobile');
const SRC = join(APK, 'src');
const NUEVO = join(SRC, 'nuevo');

const archivos = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? archivos(join(dir, n)) : [join(dir, n)]));
const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const codigo = (ruta) => sinComentarios(readFileSync(ruta, 'utf8'));
const corto = (ruta) => relative(APK, ruta).replaceAll('\\', '/');
const esFuente = (r) => /\.tsx?$/.test(r);
const DE_SIEMPRE = archivos(SRC).filter((r) => esFuente(r) && !r.startsWith(NUEVO));
const NUEVAS = archivos(NUEVO).filter((r) => esFuente(r) && !/\.test\.ts$/.test(r));
const APP = codigo(join(APK, 'App.tsx'));

/** Lo que importa un archivo: [de dónde, qué nombres]. */
function importaciones(t) {
  return [...t.matchAll(/import\s+(?:type\s+)?([\s\S]*?)\s+from\s+'([^']+)';/g)].map((m) => ({
    de: m[2],
    nombres: m[1].replace(/[{}]/g, ' ').split(',').map((n) => n.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]).filter(Boolean),
  }));
}

test('fuera de src/nuevo, solo App.tsx importa lo nuevo, y por una sola puerta', () => {
  for (const ruta of DE_SIEMPRE) {
    for (const { de } of importaciones(codigo(ruta))) assert.doesNotMatch(de, /(^|\/)nuevo(\/|$)/, `${corto(ruta)} importa ${de}`);
    assert.doesNotMatch(codigo(ruta), /require\([^)]*\/nuevo\//, `${corto(ruta)} lee algo de src/nuevo`);
  }
  const deLoNuevo = importaciones(APP).filter((i) => /\/nuevo\//.test(i.de));
  assert.deepEqual(deLoNuevo, [{ de: './src/nuevo/marco', nombres: ['MARCO_NUEVO', 'useVersionALaVista'] }]);
});

/** Lo que las piezas nuevas todavía toman de la de siempre con su aspecto de siempre. Achicar esta lista es el trabajo. */
const PRESTADO = {
  '../ui': ['HojaDeAyuda'],
  '../estados': ['LineaDeActualizacion'],
};

test('las piezas nuevas no se pintan con la paleta ni los estilos de siempre', () => {
  assert.ok(NUEVAS.length >= 10, `se leyeron ${NUEVAS.length} piezas`);
  const prestado = {};
  for (const ruta of NUEVAS) {
    for (const { de, nombres } of importaciones(codigo(ruta))) {
      const modulo = de.replace(/^(\.\.\/)+/, '../');
      if (modulo === '../tema') {
        // De `tema.ts` se toman las paletas nuevas, sus tipos y el tema vigente: nunca `COLOR`, `PALETAS` ni los estilos viejos.
        for (const n of nombres) assert.match(n, /^(PALETAS_NUEVAS|PaletaNueva|Tema|temaVigente|TEMAS)$/, `${corto(ruta)} toma ${n} de tema.ts`);
      }
      if (modulo === '../ui' || modulo === '../estados' || modulo === '../receta-de-vidrio' || modulo === '../fondo-de-la-app') {
        (prestado[modulo] ??= new Set()).add(...nombres);
      }
      if (modulo === '../icono') for (const n of nombres) assert.match(n, /^(DibujoDeIcono|NombreDeIcono|TamanoDeIcono)$/, `${corto(ruta)} toma ${n} de icono.tsx: el ícono nuevo es nuevo/icono.tsx`);
    }
  }
  assert.deepEqual(Object.fromEntries(Object.entries(prestado).map(([m, s]) => [m, [...s].sort()])), PRESTADO);
});

test('el marco es uno solo: las dos versiones entregan las mismas piezas, y App.tsx elige el juego', () => {
  const piezas = (t, nombre) => {
    const m = new RegExp(`${nombre} = \\{([^}]*)\\}`).exec(t);
    assert.ok(m, `falta ${nombre}`);
    return m[1].split(',').map((p) => p.trim().split(':')[0].trim()).filter(Boolean).sort();
  };
  const deSiempre = piezas(APP, 'const MARCO_DE_SIEMPRE');
  assert.deepEqual(deSiempre, ['BarraDeZonas', 'Cabecera', 'DesvanecidoDeLaCabecera', 'FondoDeLaApp', 'FundidoSobreLaBarra', 'lugarDelContenido']);
  assert.deepEqual(piezas(codigo(join(NUEVO, 'marco.ts')), 'export const MARCO_NUEVO'), deSiempre);
  // El juego nuevo, solo con la versión nueva a la vista y la sesión abierta; con cualquier otra cosa, el de siempre.
  assert.match(APP, /const marco: typeof MARCO_DE_SIEMPRE = versionALaVista === 'nueva' && conSesion \? MARCO_NUEVO : MARCO_DE_SIEMPRE;/);
  assert.match(APP, /const \{ Cabecera, DesvanecidoDeLaCabecera, FondoDeLaApp, BarraDeZonas, FundidoSobreLaBarra, lugarDelContenido \} = marco;/);
  // Las piezas se eligen antes de usarlas, y el armado no pregunta por la versión en ningún otro lado.
  assert.ok(APP.indexOf('} = marco;') < APP.indexOf('const lugar = lugarDelContenido('));
  assert.equal((APP.match(/versionALaVista === /g) ?? []).length, 1, 'App.tsx mira la versión en un solo lugar');
});

test('la app arranca en la versión de siempre, y la nueva espera a sus letras', () => {
  const version = codigo(join(SRC, 'version.ts'));
  assert.match(version, /export const VERSION_PREDETERMINADA: Version = 'tesis';/);
  assert.match(version, /export const VERSIONES = \['tesis', 'nueva'\] as const;/);
  assert.match(APP, /const eleccion = useVersionGuardada\(\);\s*const aLaVista = useVersionALaVista\(eleccion\.version, eleccion\.lista\);/);
  assert.match(APP, /if \(!apariencia\.lista \|\| !aLaVista\.lista\) return <View style=\{\[estilos\.raiz, estilos\.raizLisa\]\} \/>;/, 'hasta saber la versión y tener sus letras, solo el fondo');
  assert.match(APP, /<ProveedorDeVersion value=\{eleccion\}>/);
  assert.match(APP, /<Contenido versionALaVista=\{aLaVista\.version\} \/>/);
  const marco = codigo(join(NUEVO, 'marco.ts'));
  assert.match(marco, /version: versionALaVista\(elegida, letrasListas\)/, 'con la app abierta, la de siempre sigue a la vista hasta que estén las letras');
});

test('la versión se cambia en Perfil, al lado de la apariencia, y queda guardada en el teléfono', () => {
  const perfil = codigo(join(SRC, 'pantallas/perfil.tsx'));
  assert.match(perfil, /\{a === 'apariencia' \? <FilaDeLaVersion \/> : null\}/);
  assert.match(perfil, /function FilaDeLaVersion\(\)[\s\S]*?<SelectorDeVersion \/>/);
  const eleccion = codigo(join(SRC, 'version-de-la-app.tsx'));
  assert.match(eleccion, /AsyncStorage\.getItem\(CLAVE_DE_VERSION\)/);
  assert.match(eleccion, /AsyncStorage\.setItem\(CLAVE_DE_VERSION, nueva\)\.catch\(\(\) => undefined\)/, 'si el teléfono no deja guardar, el cambio vale igual mientras la app está abierta');
  assert.doesNotMatch(eleccion, /from '\.\/nuevo\//, 'el interruptor es de la app de siempre: no depende de lo nuevo');
});

test('las piezas nuevas respetan las trampas conocidas de la app', () => {
  for (const ruta of NUEVAS) {
    const t = codigo(ruta);
    const donde = corto(ruta);
    assert.doesNotMatch(t, /accessibilityState=/, `${donde}: el estado para el lector va con estadoParaElLector (en la web, accessibilityState no llega)`);
    assert.doesNotMatch(t, /\bAlert\b/, `${donde}: las preguntas van por src/preguntas.ts (Alert no hace nada en la web)`);
    assert.doesNotMatch(t, /experimental_background|elevation:/, `${donde}: los degradés van por fondoDibujado y las sombras por boxShadow`);
    assert.doesNotMatch(t, /from 'expo-haptics'/, `${donde}: los toques van por src/haptica.ts`);
    assert.doesNotMatch(t, /#[0-9a-fA-F]{6}\b|rgba?\(|hsla?\(/, `${donde}: los colores viven en tema.ts`);
  }
});
