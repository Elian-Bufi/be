/**
 * La portada para profesionales (pedido de Dirección del 2026-12-02, para la presentación del 4/12). Sin React ni navegador:
 *  1. los precios del dominio son los del documento 24 (§2.2, Tabla 2 bis), con su unidad, y ninguna pantalla los escribe
 *     a mano; el ahorro de cada pack sale de los precios y el destacado es el que más ahorra;
 *  2. cada captura existe, es WebP, pesa menos de 250 KB y la página declara su tamaño real; solo la de arriba se pide
 *     enseguida;
 *  3. lo que ya servía sigue: el acceso, la descarga de la app (con su ancla) y los avisos de prueba;
 *  4. los textos: en presente, sin «en desarrollo» ni foco en la IA, sin el lema retirado, sin vocabulario prohibido en
 *     la muestra del gráfico y con «pesos» escrito.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const P = await import('@be/domain');

const WEB = fileURLToPath(new URL('..', import.meta.url));
const RAIZ = join(WEB, '..', '..');
/** Sin comentarios: lo que se mira es lo que se ve, no lo que explica el código. */
const sinComentarios = (codigo) => codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const leer = (ruta) => sinComentarios(readFileSync(join(WEB, ruta), 'utf8'));
const PORTADA = leer('src/app/page.tsx');
const PRECIOS = leer('src/components/presentacion/precios.tsx');
const MUESTRA = leer('src/components/presentacion/muestra-en-el-tiempo.tsx');

test('los precios del dominio son los de la Tabla 2 bis del documento 24, por mes y cada 10 personas', () => {
  const doc = readFileSync(join(RAIZ, 'docs/entrega/fuentes/24-analisis-de-viabilidad.md'), 'utf8');
  const tabla = doc.slice(doc.indexOf('**Tabla 2 bis.**'), doc.indexOf('**Tabla 3.**'));
  const filas = Object.fromEntries([...tabla.matchAll(/^\| ([^|]+?) \| ARS ([\d.]+)/gm)].map((m) => [m[1], Number(m[2].replace(/\./g, ''))]));
  assert.deepEqual(filas, {
    Nutrición: P.PRECIO_POR_AREA.NUTRICION,
    Entrenamiento: P.PRECIO_POR_AREA.ENTRENAMIENTO,
    Antropometría: P.PRECIO_POR_AREA.ANTROPOMETRIA,
    'Nutrición y Entrenamiento': P.PRECIOS_DE_LOS_PACKS[0].pesosPorMes,
    'Nutrición o Entrenamiento, con Antropometría': P.PRECIOS_DE_LOS_PACKS[1].pesosPorMes,
    'Las tres áreas': P.PRECIOS_DE_LOS_PACKS[2].pesosPorMes,
  });
  assert.match(doc, /por mes y por área, cada 10 personas acompañadas/);
  assert.equal(P.PERSONAS_POR_BLOQUE, 10);
  assert.equal(P.ANIO_DE_LOS_PRECIOS, 2027);
});

test('el ahorro de cada pack sale de los precios, y el destacado es el que más ahorra', () => {
  assert.deepEqual(
    P.PRECIOS_DE_LOS_PACKS.map((p) => [p.pack, P.precioPorSeparado(p), P.ahorroDelPack(p)]),
    [
      ['NUTRICION_Y_ENTRENAMIENTO', 90_000, 20_000],
      ['UNA_CON_ANTROPOMETRIA', 65_000, 5_000],
      ['LAS_TRES', 110_000, 30_000],
    ],
  );
  assert.equal(P.packQueMasConviene().pack, 'LAS_TRES');
  assert.equal(P.importeEnPesos(45_000), '45.000');
  assert.equal(P.importeEnPesos(5_000), '5.000', 'con el punto también en cuatro cifras');
  assert.equal(P.importeEnPesos(110_000), '110.000');
  assert.equal(P.importeEnPesos(800), '800');
});

test('ningún precio se escribe a mano en la portada: salen del dominio, siempre en «pesos» y sin el signo', () => {
  for (const [nombre, texto] of [
    ['page.tsx', PORTADA],
    ['precios.tsx', PRECIOS],
  ]) {
    assert.doesNotMatch(texto, /\b\d{1,3}\.000\b|\b\d{2}_000\b|\$\s?\d|ARS/, nombre);
  }
  assert.match(PRECIOS, /importeEnPesos\(PRECIO_POR_AREA\[a\]\)\}<\/span> pesos/);
  assert.match(PRECIOS, /importeEnPesos\(p\.pesosPorMes\)\}<\/span> pesos/);
  assert.match(PRECIOS, /por mes, cada \{PERSONAS_POR_BLOQUE\} personas/);
  assert.match(PRECIOS, /Precios del programa piloto \{ANIO_DE_LOS_PRECIOS\}, en pesos argentinos\./);
  // El documento 24 no dice si incluyen IVA: la portada no lo afirma ni lo niega.
  assert.doesNotMatch(PRECIOS + PORTADA, /IVA/);
});

/** El ancho y el alto de un WebP, de su cabecera (VP8, VP8L o VP8X). */
function tamanoDelWebp(b) {
  assert.equal(b.toString('ascii', 0, 4), 'RIFF');
  assert.equal(b.toString('ascii', 8, 12), 'WEBP');
  const tipo = b.toString('ascii', 12, 16);
  if (tipo === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (tipo === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  if (tipo === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  throw new Error(`WebP desconocido: ${tipo}`);
}

test('cada captura existe, es WebP, pesa menos de 250 KB y la página declara su tamaño real', () => {
  const capturas = [...PORTADA.matchAll(/archivo="([^"]+)"\s+ancho=\{(\d+)\}\s+alto=\{(\d+)\}/g)].map((m) => ({ archivo: m[1], ancho: Number(m[2]), alto: Number(m[3]) }));
  assert.equal(capturas.length, 5);
  const carpeta = join(WEB, 'public/presentacion');
  assert.deepEqual(readdirSync(carpeta).sort(), capturas.map((c) => c.archivo).sort(), 'ninguna captura de más ni de menos');
  for (const c of capturas) {
    const ruta = join(carpeta, c.archivo);
    assert.ok(statSync(ruta).size < 250 * 1024, `${c.archivo} pesa menos de 250 KB`);
    assert.deepEqual(tamanoDelWebp(readFileSync(ruta)), [c.ancho, c.alto], c.archivo);
  }
  // Solo la de arriba se pide enseguida; las demás, al acercarse.
  assert.match(PORTADA, /loading=\{arriba \? 'eager' : 'lazy'\}/);
  assert.equal((PORTADA.match(/^\s+arriba$/gm) ?? []).length, 1, 'una sola captura arriba');
  // Cada captura con su descripción: nada de «captura» o «imagen» a secas.
  for (const m of PORTADA.matchAll(/descripcion="([^"]+)"/g)) assert.ok(m[1].length > 60, m[1]);
});

test('lo que ya servía sigue: el acceso, la descarga de la app con su ancla y los avisos de prueba', () => {
  assert.match(PORTADA, /<PortadaConSesion>/);
  assert.match(PORTADA, /<DescargaDeLaApp textoDelBoton=\{AVISOS_DE_PRUEBA_VISIBLES \? AVISOS_DE_PRUEBA\.descargarLaApk : COPY_DESCARGA\.bajar\} \/>/);
  assert.match(PORTADA, /<div id="la-app" className="presentacion__descarga">\s*<DescargaDeLaApp/);
  assert.ok((PORTADA.match(/href="#la-app"/g) ?? []).length >= 2, 'la persona llega a la descarga desde arriba y desde el cierre');
  assert.match(PORTADA, /href="\/register"/);
  assert.match(PORTADA, /href="\/login"/);
  assert.match(PORTADA, /<Link href="\/help">Ayuda y contacto<\/Link>/);
  assert.match(PORTADA, /<Precios \/>/);
  assert.match(PRECIOS, /id="precios"/);
});

test('los textos: presente, sin «en desarrollo» ni la IA, sin el lema retirado, y la muestra sin vocabulario prohibido', () => {
  const todo = PORTADA + PRECIOS + MUESTRA;
  assert.doesNotMatch(todo, /en desarrollo|próximamente|versión beta|inteligencia artificial|\bIA\b|ubica, nunca califica|cumplimiento|adherencia|asesorad/i);
  assert.doesNotMatch(todo, /testimonio|miles de profesionales|garantiza/i);
  // La muestra del gráfico: la frase de la coincidencia y nada que un gráfico de las tres áreas no pueda decir.
  assert.match(MUESTRA, /\{FRASE_DE_LA_COINCIDENCIA\}/);
  const frases = [...MUESTRA.matchAll(/'([^'\n]*[ \t][^'\n]*)'|>([^<>{}=;]+)</g)].map((m) => (m[1] ?? m[2]).trim()).filter((f) => /[a-záéíóú]/i.test(f));
  for (const f of frases) assert.deepEqual(P.terminosProhibidosEnUnGrafico(f, ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']), [], f);
  assert.match(MUESTRA, /inventad/, 'la muestra dice que los datos son inventados');
});
