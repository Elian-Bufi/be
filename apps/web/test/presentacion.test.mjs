/**
 * La portada para profesionales (pedido de Dirección del 2026-12-02, para la presentación del 4/12; desde la noche del
 * 2/12, la de alta gama de la maqueta A). Sin React ni navegador:
 *  1. los precios del dominio son los decididos por Dirección el 13/12 (más IVA), con su unidad, y ninguna pantalla de la
 *     portada los escribe a mano; el ahorro de cada pack sale de los precios y el destacado es el que más ahorra;
 *  2. cada imagen existe, es WebP, pesa menos de 250 KB y la página declara su tamaño real; solo la esfera de arriba se
 *     pide enseguida;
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
/** Todo lo de la portada: la página y sus piezas (`components/presentacion`). */
const PIEZAS = readdirSync(join(WEB, 'src/components/presentacion'))
  .filter((n) => /\.tsx?$/.test(n))
  .map((n) => [n, leer(`src/components/presentacion/${n}`)]);
const TODA_LA_PORTADA = [['page.tsx', PORTADA], ...PIEZAS];

test('los precios del dominio son los decididos por Dirección el 13/12: por mes, cada 10 personas, precio final sin IVA, con Antropometría incluida', () => {
  assert.deepEqual(P.PRECIO_POR_AREA, { NUTRICION: 40_000, ENTRENAMIENTO: 40_000 });
  assert.deepEqual(P.AREAS_QUE_SE_CONTRATAN, ['NUTRICION', 'ENTRENAMIENTO']);
  assert.equal(P.AREA_INCLUIDA, 'ANTROPOMETRIA');
  assert.deepEqual(P.PRECIOS_DE_LOS_PACKS.map((p) => [p.pack, p.pesosPorMes]), [['NUTRICION_Y_ENTRENAMIENTO', 70_000]]);
  // 15/12, ratificado por Elián el 21/12: BE factura como monotributista, el precio es final y no suma IVA.
  assert.equal(P.PRECIOS_MAS_IVA, false);
  assert.equal(P.PERSONAS_POR_BLOQUE, 10);
  assert.equal(P.ANIO_DE_LOS_PRECIOS, 2027);
});

test('el ahorro de cada pack sale de los precios, y el destacado es el que más ahorra', () => {
  assert.deepEqual(
    P.PRECIOS_DE_LOS_PACKS.map((p) => [p.pack, P.precioPorSeparado(p), P.ahorroDelPack(p)]),
    [['NUTRICION_Y_ENTRENAMIENTO', 80_000, 10_000]],
  );
  assert.equal(P.packQueMasConviene().pack, 'NUTRICION_Y_ENTRENAMIENTO');
  assert.equal(P.importeEnPesos(40_000), '40.000');
  assert.equal(P.importeEnPesos(5_000), '5.000', 'con el punto también en cuatro cifras');
  assert.equal(P.importeEnPesos(110_000), '110.000');
  assert.equal(P.importeEnPesos(800), '800');
  // Lo que cobra el profesional (21/12): lo escrito, en pesos.
  assert.equal(P.pesosEscritos('80.000'), 80_000);
  assert.equal(P.pesosEscritos('$ 1.500'), 1_500);
  assert.equal(P.pesosEscritos(''), null);
  assert.equal(P.pesosEscritos('abc'), null);
  assert.equal(P.pesosEscritos('99999999999'), P.COBRO_MAXIMO_POR_PERSONA);
  assert.equal(P.conIvaDeBe, undefined, 'sin IVA: no hay cuenta con IVA');
  assert.equal(P.IVA_DE_BE, undefined);
});
test('ningún precio se escribe a mano en la portada: salen del dominio, siempre en «pesos» y sin el signo', () => {
  for (const [nombre, texto] of TODA_LA_PORTADA) {
    assert.doesNotMatch(texto, /\b\d{1,3}\.000\b|\b\d{2}_000\b|\$\s?\d|ARS/, nombre);
  }
  // Precio final, sin IVA (15/12, ratificado el 21/12): ningún «+ IVA» en la portada.
  for (const [nombre, texto] of TODA_LA_PORTADA) assert.doesNotMatch(texto.replace(/\/\*[\s\S]*?\*\//g, ''), /\+ IVA|más IVA|conIvaDeBe/, nombre);
  assert.match(PRECIOS, /importeEnPesos\(PRECIO_POR_AREA\[a\]\)\} <small>pesos<\/small>/);
  assert.match(PRECIOS, /importeEnPesos\(p\.pesosPorMes\)\} <small>pesos<\/small>/);
  assert.match(PRECIOS, /importeEnPesos\(ahorroDelPack\(p\)\)\} pesos menos que por separado/);
  assert.match(PRECIOS, /por mes, cada \{PERSONAS_POR_BLOQUE\} personas/);
  assert.match(PRECIOS, /Precios del programa piloto \{ANIO_DE_LOS_PRECIOS\}, en pesos argentinos, precio final, sin IVA\./);
  // El «desde» de la portada es el área más barata, del dominio.
  assert.match(PORTADA, /importeEnPesos\(Math\.min\(\.\.\.AREAS_QUE_SE_CONTRATAN\.map\(\(a\) => PRECIO_POR_AREA\[a\]\)\)\)/);
  // Antropometría va incluida: lo dicen el tarifario y la cuenta, sin precio propio.
  assert.match(PRECIOS, /\{incluida\} va incluida en cualquier suscripción/);
  assert.doesNotMatch(PRECIOS, /PRECIO_POR_AREA\[AREA_INCLUIDA\]/);
  assert.match(PORTADA, /Desde \{desde\} pesos por mes, cada \{PERSONAS_POR_BLOQUE\} personas/);
  // «Hacé la cuenta»: los precios, los bloques y los packs, del dominio.
  const cuenta = PIEZAS.find(([n]) => n === 'calculo-de-precios.tsx')[1];
  assert.match(cuenta, /Math\.ceil\(personas \/ PERSONAS_POR_BLOQUE\)/);
  assert.match(cuenta, /pack \? pack\.pesosPorMes : areas\.reduce\(\(s, a\) => s \+ PRECIO_POR_AREA\[a\], 0\)/);
  assert.match(cuenta, /const costo = porBloque \* bloques;/);
  assert.match(cuenta, /<b>\{importeEnPesos\(costo\)\}<\/b> pesos por mes/);
  // Lo que cobra por persona (pedido de Elián, 21/12): lo cobrado en el mes y lo que queda después de BE, sin inventar un precio.
  assert.match(cuenta, /const cobrado = cobro === null \? null : cobro \* personas;/);
  assert.match(cuenta, /importeEnPesos\(cobrado - costo\)/);
  assert.match(cuenta, /useState\(''\)/);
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

test('cada imagen existe, es WebP, pesa menos de 250 KB y la página declara su tamaño real', () => {
  const imagenes = [];
  for (const [, texto] of TODA_LA_PORTADA) {
    for (const m of texto.matchAll(/archivo="([^"]+)"\s+ancho=\{(\d+)\}\s+alto=\{(\d+)\}/g)) imagenes.push({ archivo: m[1], ancho: Number(m[2]), alto: Number(m[3]) });
    // El recorte para el teléfono de una captura del escritorio (`<picture>`).
    for (const m of texto.matchAll(/angosta="([^"]+)"\s+anchoAngosta=\{(\d+)\}\s+altoAngosta=\{(\d+)\}/g)) imagenes.push({ archivo: m[1], ancho: Number(m[2]), alto: Number(m[3]) });
    // La esfera, escrita en su lugar.
    for (const m of texto.matchAll(/src="\/presentacion\/([^"]+)"\s+width=\{(\d+)\}\s+height=\{(\d+)\}/g)) imagenes.push({ archivo: m[1], ancho: Number(m[2]), alto: Number(m[3]) });
  }
  // 19 desde el 22/12: se suman las tres salidas de una revisión (la presentación, el PDF y una imagen).
  assert.equal(imagenes.length, 19);
  const carpeta = join(WEB, 'public/presentacion');
  assert.deepEqual(readdirSync(carpeta).sort(), imagenes.map((c) => c.archivo).sort(), 'ninguna imagen de más ni de menos');
  for (const c of imagenes) {
    const ruta = join(carpeta, c.archivo);
    assert.ok(statSync(ruta).size < 250 * 1024, `${c.archivo} pesa menos de 250 KB`);
    assert.deepEqual(tamanoDelWebp(readFileSync(ruta)), [c.ancho, c.alto], c.archivo);
  }
  // Nada embebido: ni data URI ni base64.
  for (const [nombre, texto] of TODA_LA_PORTADA) assert.doesNotMatch(texto, /data:image|base64/, nombre);
  // Solo la esfera de arriba se pide enseguida; las demás, al acercarse.
  const astro = PIEZAS.find(([n]) => n === 'astro.tsx')[1];
  assert.match(astro, /loading=\{arriba \? 'eager' : 'lazy'\}/);
  assert.match(astro, /fetchPriority=\{arriba \? 'high' : 'auto'\}/);
  assert.equal((PORTADA.match(/<Astro [^>]*\barriba\b/g) ?? []).length, 1, 'una sola esfera arriba');
  for (const [nombre, texto] of TODA_LA_PORTADA) {
    for (const m of texto.matchAll(/<img\b[^>]*>/g)) {
      if (/src=\{`\/presentacion\/|src=\{ruta\(/.test(m[0])) assert.match(m[0], /loading="lazy"/, `${nombre}: ${m[0].slice(0, 80)}`);
    }
  }
  // Cada imagen con su descripción: nada de «captura» o «imagen» a secas.
  const descripciones = TODA_LA_PORTADA.flatMap(([, texto]) => [...texto.matchAll(/descripcion="([^"]+)"/g)].map((m) => m[1]));
  assert.equal(descripciones.length, 14);
  for (const d of descripciones) assert.ok(d.length > 60, d);
});

test('las láminas son imágenes con su título y su resumen, y las que tienen tabla la muestran', () => {
  const lamina = PIEZAS.find(([n]) => n === 'lamina-de-muestra.tsx')[1];
  assert.match(lamina, /role="img"\s+aria-labelledby=\{`\$\{id\}-titulo \$\{id\}-resumen`\}/);
  assert.match(lamina, /<title id=\{`\$\{id\}-titulo`\}>\{titulo\}<\/title>/);
  assert.match(lamina, /<desc id=\{`\$\{id\}-resumen`\}>\{resumen\}<\/desc>/);
  const resumenes = [...PORTADA.matchAll(/resumen=(?:"([^"]+)"|\{`([^`]+)`\})/g)].map((m) => m[1] ?? m[2]);
  assert.equal(resumenes.length, 5, 'las cinco láminas con su resumen');
  for (const r of resumenes) assert.ok(r.length > 60, r);
  assert.equal((PORTADA.match(/^\s+datos$/gm) ?? []).length, 3, 'tres láminas con su tabla');
  // El instrumento: sus tres paneles con su título y la semana con el teclado.
  assert.match(MUESTRA, /role="img"\s+aria-labelledby=\{`pt-panel-\$\{p\.clave\}`\}/);
  assert.match(MUESTRA, /aria-pressed=\{i === sel\}/);
  assert.match(MUESTRA, /<div className="pt-lectura" aria-live="polite">/);
});

test('las revisiones: lo que la persona se lleva, con las tres salidas del informe, y ninguna promesa que BE no cumpla', () => {
  assert.match(PORTADA, /id="revisiones"[\s\S]*Tu trabajo, como lo ve/);
  assert.match(PORTADA, /href="#revisiones"/, 'se llega desde el menú');
  const salidas = PIEZAS.find(([n]) => n === 'salidas-de-la-revision.tsx')[1];
  for (const que of ['La presentación.', 'El PDF.', 'Las imágenes.']) assert.ok(salidas.includes(`<b>${que}</b>`), que);
  assert.doesNotMatch(salidas + PORTADA, /más pacientes|vas a cobrar más|te garantiza/i);
});

test('la fuerza estimada de la muestra usa la cuenta de BE: Epley con las repeticiones más el RIR (DL-171)', () => {
  // 55 kg × 6 con RIR 1 son 7 repeticiones equivalentes: 67,8 kg. Sin el RIR daba 66,0, y no coincidía con BE.
  assert.equal(P.epley(55, 6 + 1).toFixed(1), '67.8');
  assert.match(leer('src/components/presentacion/muestra.ts'), /fuerzaEstimada = \(carga: number, repeticiones: number, rir: number\) => epley\(carga, repeticiones \+ rir\)/);
  for (const [nombre, texto] of TODA_LA_PORTADA) assert.doesNotMatch(texto, /\/ 30\b/, nombre + ': la cuenta sale del dominio, no se escribe acá');
  assert.match(MUESTRA, /fuerzaEstimada\(c, r, D\.rir\[sel\]!\)/);
  assert.match(PORTADA, /fuerzaEstimada\(carga, repeticiones, rir\)/);
});

test('lo que ya servía sigue: el acceso, la descarga de la app con su ancla y los avisos de prueba', () => {
  assert.match(PORTADA, /<PortadaConSesion>/);
  assert.match(PORTADA, /<DescargaDeLaApp textoDelBoton=\{AVISOS_DE_PRUEBA_VISIBLES \? AVISOS_DE_PRUEBA\.descargarLaApk : COPY_DESCARGA\.bajar\} \/>/);
  assert.match(PORTADA, /<div id="la-app" className="presentacion__descarga">\s*<DescargaDeLaApp/);
  assert.ok((PORTADA.match(/href="#la-app"/g) ?? []).length >= 2, 'la persona llega a la descarga desde arriba y desde el cierre');
  assert.match(PORTADA, /href="\/nuevo\/entrar\/cuenta"/);
  assert.match(PORTADA, /href="\/nuevo\/entrar"/);
  assert.match(PORTADA, /<Link href="\/help">Ayuda y contacto<\/Link>/);
  assert.match(PORTADA, /<Precios \/>/);
  assert.match(PRECIOS, /id="precios"/);
});

test('los textos: presente, sin «en desarrollo» ni la IA, sin el lema retirado, y la muestra sin vocabulario prohibido', () => {
  const todo = TODA_LA_PORTADA.map(([, texto]) => texto).join('\n');
  assert.doesNotMatch(todo, /en desarrollo|próximamente|versión beta|inteligencia artificial|\bIA\b|ubica, nunca califica|cumplimiento|adherencia|asesorad/i);
  assert.doesNotMatch(todo, /testimonio|miles de profesionales|garantiza/i);
  // La muestra del gráfico: la frase de la coincidencia y nada que un gráfico de las tres áreas no pueda decir.
  assert.match(MUESTRA, /\{FRASE_DE_LA_COINCIDENCIA\}/);
  const frases = [...MUESTRA.matchAll(/'([^'\n]*[ \t][^'\n]*)'|>([^<>{}=;]+)</g)].map((m) => (m[1] ?? m[2]).trim()).filter((f) => /[a-záéíóú]/i.test(f));
  for (const f of frases) assert.deepEqual(P.terminosProhibidosEnUnGrafico(f, ['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA']), [], f);
  assert.match(MUESTRA, /inventad/, 'la muestra dice que los datos son inventados');
});
