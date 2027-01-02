/**
 * La portada para profesionales (maqueta «La web de BE», aprobada el 29/12/2026). Sin navegador:
 *  1. los precios del dominio son los decididos por Dirección el 13/12, precio final sin IVA, y ninguna pantalla de la portada los
 *     escribe a mano; el ahorro de cada pack sale de los precios y el destacado es el que más ahorra;
 *  2. cada imagen existe, es WebP, pesa menos de 250 KB, la página declara su tamaño real y se pide al acercarse;
 *  3. las cuentas de la muestra: lo que se marca, lo que se dice de cada área y lo que cambia entre dos tomas;
 *  4. lo que ya servía sigue: el acceso, la descarga de la app (con su ancla) y los avisos de prueba;
 *  5. los textos: en presente, sin foco en la IA, sin el lema retirado y sin vocabulario prohibido en los gráficos.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const P = await import('@be/domain');

const WEB = fileURLToPath(new URL('..', import.meta.url));
const RAIZ = join(WEB, '..', '..');
/** Sin comentarios: lo que se mira es lo que se ve, no lo que explica el código. */
const sinComentarios = (codigo) => codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const leer = (ruta) => sinComentarios(readFileSync(join(WEB, ruta), 'utf8'));
const PORTADA = leer('src/app/page.tsx');
const PRECIOS = leer('src/components/portada/precios.tsx');
const MUESTRA = leer('src/components/portada/tiempo-y-revisiones.tsx');
/** Todo lo de la portada: la página y sus piezas (`components/portada`). */
const PIEZAS = readdirSync(join(WEB, 'src/components/portada'))
  .filter((n) => /\.tsx?$/.test(n))
  .map((n) => [n, leer(`src/components/portada/${n}`)]);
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

const DATOS = JSON.parse(readFileSync(join(WEB, 'src/components/portada/muestra.json'), 'utf8'));

test('cada imagen existe, es WebP, pesa menos de 250 KB, la página declara su tamaño real y se pide al acercarse', () => {
  const carpeta = join(WEB, 'public/portada');
  const usadas = new Map();
  const suma = (archivo, ancho, alto) => usadas.set(archivo, [Number(ancho), Number(alto)]);
  for (const [nombre, texto] of TODA_LA_PORTADA) {
    for (const m of texto.matchAll(/<img\b[^>]*>/g)) {
      if (!/\/portada\//.test(m[0])) continue;
      assert.match(m[0], /loading="lazy"/, `${nombre}: ${m[0].slice(0, 80)}`);
      assert.match(m[0], /width=\{\d+\}\s+height=\{\d+\}/, nombre);
    }
    for (const m of texto.matchAll(/src="\/portada\/([^"]+)"\s+width=\{(\d+)\}\s+height=\{(\d+)\}/g)) suma(m[1], m[2], m[3]);
    for (const m of texto.matchAll(/foto: '([^']+)'/g)) suma(m[1], 560, 560);
    for (const m of texto.matchAll(/archivo="([^"]+)"/g)) suma(m[1], 824, 1784);
  }
  // Las fotos que salen de la muestra: los cuatro primeros ejercicios de cada músculo, que son los que se ven, y los platos.
  for (const x of DATOS.musculos.flatMap((q) => (q.visible ? q.ejercicios.slice(0, 4) : []))) suma(x.foto, 560, 560);
  for (const x of DATOS.comidas.flatMap((q) => q.opciones)) suma(x.foto, 360, 250);
  assert.deepEqual(readdirSync(carpeta).sort(), [...usadas.keys()].sort(), 'ninguna imagen de más ni de menos');
  for (const [archivo, tamano] of usadas) {
    const ruta = join(carpeta, archivo);
    assert.ok(statSync(ruta).size < 250 * 1024, `${archivo} pesa menos de 250 KB`);
    assert.deepEqual(tamanoDelWebp(readFileSync(ruta)), tamano, archivo);
  }
  for (const [nombre, texto] of TODA_LA_PORTADA) assert.doesNotMatch(texto, /data:image|base64/, nombre);
  const descripciones = [...PORTADA.matchAll(/descripcion="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(descripciones.length, 3, 'las tres pantallas de la app');
  for (const d of descripciones) assert.ok(d.length > 60, d);
});

test('tocar un músculo que no está en la lista también muestra ejercicios con su foto', () => {
  const hay = new Set(readdirSync(join(WEB, 'public/portada')));
  for (const m of DATOS.musculos) for (const e of m.ejercicios.slice(0, 4)) assert.ok(hay.has(e.foto), `${m.zona}: ${e.nombre}`);
});

// Las cuentas no tienen React: Node las lee como están, sacando los tipos.
registerHooks({ resolve: (que, contexto, sigue) => sigue(/^\.\/cuentas$/.test(que) ? './cuentas.ts' : que, contexto) });
const S = await import(new URL('../src/components/portada/renglon-en-semanas.ts', import.meta.url).href);
const C = await import(new URL('../src/components/portada/cuentas.ts', import.meta.url).href);

test('lo que se marca va por semanas enteras, adentro del seguimiento', () => {
  assert.deepEqual(C.aSemanas(DATOS, 3, 3), [0, 6]);
  assert.deepEqual(C.aSemanas(DATOS, 20, 3), [0, 20], 'al revés, igual');
  for (let d = DATOS.desde; d <= DATOS.hoy; d += 1) {
    const [a, b] = C.aSemanas(DATOS, d, d);
    assert.ok(a >= DATOS.desde && b <= DATOS.hoy && a % 7 === 0 && b - a === 6, `día ${d}: ${a} a ${b}`);
    // Donde hay una columna dibujada, hay un número.
    if (DATOS.kilos.some(([w]) => w * 7 === a)) assert.equal(C.kilosDel(DATOS, [a, b]).length, 1, `día ${d}`);
  }
  assert.deepEqual(C.correr(DATOS, [DATOS.desde, DATOS.desde + 6], -4, false), [DATOS.desde, DATOS.desde + 6], 'no se va por la izquierda');
  assert.deepEqual(C.correr(DATOS, [63, 76], 4, false), [70, 83], 'ni por la derecha: hasta la última semana entera');
  assert.deepEqual(C.correr(DATOS, [0, 13], 1, true), [0, 20], 'se estira');
  for (const m of leer('src/components/portada/muestra.ts').matchAll(/tramo: \[(-?\d+), (-?\d+)\]/g)) assert.deepEqual(C.aSemanas(DATOS, Number(m[1]), Number(m[2])), [Number(m[1]), Number(m[2])], 'los tres momentos, en semanas enteras');
});

test('las fechas de otro año dicen el año, y los objetivos del medio no se saltean', () => {
  assert.equal(C.deCuandoACuando(DATOS, [-56, -22]), '3 ago a 6 sep');
  assert.equal(C.deCuandoACuando(DATOS, [-287, -281]), '15 dic a 21 dic 2025');
  assert.equal(C.deCuandoACuando(DATOS, [-287, 83]), '15 dic 2025 a 20 dic');
  assert.deepEqual(C.objetivosDel(DATOS, [-224, -71]), [1650, 2050, 1600]);
  assert.deepEqual(C.objetivosDel(DATOS, [0, 6]), [1950]);
});

test('la suma de las partes es el peso en cada toma, y lo que cambió se dice con esos números', () => {
  for (const t of DATOS.tomas) if (t.musculo !== null) assert.ok(Math.abs(t.grasa + t.musculo + t.resto - t.peso) < 0.11, `toma ${t.d}`);
  const [a, b] = [DATOS.tomas[5], DATOS.tomas[4]];
  assert.equal(C.respuestaDe(a, b), 'Según estos métodos: la grasa y el músculo, iguales; el resto, 0,4 kg más.');
  const falta = DATOS.tomas.findIndex((t) => t.musculo === null);
  assert.match(C.respuestaDe(DATOS.tomas[falta], DATOS.tomas[falta - 1]), /falta un pliegue, así que el músculo no se separa\.$/);
  assert.equal(C.nn(1950), '1.950');
  assert.equal(C.nn(-0.4), '−0,4');
});

test('el día de comidas: el abanico va de lo menos a lo más, y lo elegido queda adentro', () => {
  for (const n of ['kcal', 'proteinas', 'carbohidratos', 'grasas']) {
    const { menos, mas, linea } = C.comoSuma(DATOS.comidas, [0, 1, 1, 2], n);
    linea.forEach((v, i) => assert.ok(v >= menos[i] && v <= mas[i], `${n}, ${i}`));
  }
});

test('lo que se escribe en un renglón se lee con la cuenta del editor, y los cuatro ejemplos se entienden', () => {
  const pieza = PIEZAS.find(([n]) => n === 'lo-que-escribis.tsx')[1];
  assert.match(pieza, /leerPrescripcion\(texto\)/);
  const ejemplos = [...pieza.matchAll(/texto: '([^']+)', corto:/g)].map((m) => m[1]);
  assert.equal(ejemplos.length, 4);
  for (const e of ejemplos) assert.equal(P.leerPrescripcion(e).ok, true, e);
});

test('el renglón avanza semana a semana con las cuentas del editor, y la barra lleva los discos de esa semana', () => {
  const leido = (texto) => { const l = P.leerPrescripcion(texto); assert.equal(l.ok, true, texto); return l.leida; };
  const semanas = (texto, ejercicio, avance, descarga) => { const p = leido(texto); return S.semanasDelRenglon(p, ejercicio, S.reglaDelRenglon(p, ejercicio, avance, descarga)); };
  const [sentadilla, rumano, press, plancha] = ['Sentadilla trasera con barra', 'Peso muerto rumano con barra', 'Press de hombros con mancuernas', 'Plancha sobre antebrazos'];
  assert.deepEqual(semanas('4×8-12 RIR 2 · 60 kg · 90 s', sentadilla, 'LINEAR', true).map((x) => x.carga), [60, 62.5, 65, 40, 67.5, 70]);
  assert.deepEqual(semanas('5×5 @RIR1 · 72,5 kg · 3 min', rumano, 'UNDULATING', true).map((x) => x.carga), [72.5, 57.5, 65, 40, 72.5, 57.5]);
  const doble = semanas('3×8-10 RIR 1 · 12,5 kg · 60 s', press, 'DOUBLE', true);
  assert.deepEqual(doble.map((x) => x.carga), [12.5, 12.5, 12.5, 7.5, 15, 15]);
  assert.equal(doble[2].repeticiones, 10);
  assert.equal(S.puedeAvanzar(leido('3×40 s · 1:00')), false);
  assert.ok(semanas('3×40 s · 1:00', plancha, 'LINEAR', false).every((x) => x.carga === null && x.series === 3));
  assert.deepEqual(S.loQueCarga(sentadilla, 62.5, 'kg'), { discos: [20, 1.25] });
  assert.deepEqual(S.loQueCarga(press, 12.5, 'kg'), { kg: 12.5 });
  assert.equal(S.loQueCarga(plancha, null, 'kg'), null);
});

test('el cuerpo que hace los ejercicios va con su licencia y con el crédito a la vista', () => {
  const carpeta = join(WEB, 'public/cuerpo-3d');
  assert.deepEqual(readdirSync(carpeta).sort(), ['LICENCIAS.txt', 'cuerpo-hombre.js', 'cuerpo-mujer.js', 'escena.css', 'escena.js', 'indice.json', 'signo.png', 'sombras.js']);
  assert.match(readFileSync(join(carpeta, 'LICENCIAS.txt'), 'utf8'), /BodyParts3D/);
  assert.match(PIEZAS.find(([n]) => n === 'cuerpo-en-movimiento.tsx')[1], /CREDITO_DEL_CUERPO[^;]*BodyParts3D[^;]*CC/s);
  assert.match(PIEZAS.find(([n]) => n === 'lo-que-escribis.tsx')[1], /\{CREDITO_DEL_CUERPO\}/);
});

test('con «menos movimiento» la figura arranca quieta con el botón en «empezar», y si la persona lo toca se mueve', () => {
  const pieza = PIEZAS.find(([n]) => n === 'cuerpo-en-movimiento.tsx')[1];
  const segun = /const segunPrefiere = \(\) => \{([\s\S]*?)\n {4}\};/.exec(pieza)[1];
  assert.match(segun, /if \(!prefiere\.matches \|\| !este\) return;[\s\S]*este\.pausa\(true\);\s*setPausado\(true\);/, 'queda en pausa de verdad, y el botón lo dice');
  assert.match(pieza, /segunPrefiere\(\);\s*setMontado\(este\);/, 'antes de mostrarse');
  assert.match(pieza, /prefiere\.addEventListener\('change', segunPrefiere\)/);
  assert.match(pieza, /prefiere\.removeEventListener\('change', segunPrefiere\)/);
  assert.match(pieza, /if \(!quieta && menosMovimiento\(\)\.matches\) montado\?\.ajustar\(\{ quieto: false \}\);/, 'sin esto, «empezar» no haría nada');
  for (const q of [/onKeyUp=\{ponerseAlDia\}/, /montado\.pausa\(!montado\.estado\.pausado\);\s*ponerseAlDia\(\);/]) assert.match(pieza, q);
  // Lo que se le pide a la escena existe: queda quieta según la preferencia, salvo que se le diga otra cosa.
  assert.match(readFileSync(join(WEB, 'public/cuerpo-3d/escena.js'), 'utf8'), /const quieto = \(\) => I\.op\.quieto \?\? reducido\.matches;/);
});

test('dónde trabaja el profesional: cuatro pantallas de verdad, cada una con lo que muestra y tres cosas que resuelve', () => {
  const pieza = PIEZAS.find(([n]) => n === 'donde-trabajas.tsx')[1];
  const alt = [...pieza.matchAll(/alt="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(alt.length, 4);
  for (const a of alt) assert.ok(a.length > 100, a);
  assert.equal([...pieza.matchAll(/^ {6}\['/gm)].length, 12);
  assert.match(PORTADA, /<DondeTrabajas>/);
});

test('las revisiones: lo que la persona se lleva, con las tres salidas del informe, y ninguna promesa que BE no cumpla', () => {
  assert.match(MUESTRA, /id="revisiones"[\s\S]*Tu trabajo, como lo ve/);
  assert.match(PIEZAS.find(([n]) => n === 'barra.tsx')[1], /id: 'revisiones'/, 'se llega desde la barra');
  for (const que of ['La presentación.', 'El PDF.', 'Las imágenes.']) assert.ok(MUESTRA.includes(`<b>${que}</b>`), que);
  assert.match(MUESTRA, /no se guarda ni se manda/);
  assert.doesNotMatch(TODA_LA_PORTADA.map(([, x]) => x).join(''), /más pacientes|vas a cobrar más|te garantiza/i);
});

test('lo que ya servía sigue: el acceso, la descarga de la app con su ancla y los avisos de prueba', () => {
  assert.match(PORTADA, /<PortadaConSesion>/);
  assert.match(PORTADA, /<DescargaDeLaApp textoDelBoton=\{AVISOS_DE_PRUEBA_VISIBLES \? AVISOS_DE_PRUEBA\.descargarLaApk : COPY_DESCARGA\.bajar\} \/>/);
  assert.match(PORTADA, /<div id="la-app" className="presentacion__descarga">\s*<DescargaDeLaApp/);
  assert.match(PORTADA, /href="#la-app"/, 'la persona llega a la descarga desde arriba');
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
  // Dirección, 2026-12-29: la página ya se muestra, sin carteles de prueba.
  assert.doesNotMatch(todo, /(personas?|plan|tomas|equipo|pantallas|figura) de muestra[,.;<'"]|datos inventados/i);
});
