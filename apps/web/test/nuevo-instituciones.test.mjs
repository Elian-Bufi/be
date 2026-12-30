/**
 * La página para instituciones: las cuentas del gimnasio de muestra, y que se diga que todavía no está abierta.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const CARPETA = fileURLToPath(new URL('../src/app/(entrada)/nuevo/instituciones/', import.meta.url));
const FOTOS = fileURLToPath(new URL('../public/instituciones/', import.meta.url));
const leer = (n) => readFileSync(join(CARPETA, n), 'utf8');
const c = await import(new URL('../src/app/(entrada)/nuevo/instituciones/cuentas.ts', import.meta.url));
const { ejercicios, personas, historia } = JSON.parse(leer('muestra.json'));
const MUESTRA = leer('muestra.ts');
const PANTALLAS = readdirSync(CARPETA).filter((n) => n.endsWith('.tsx'));
const TODO = PANTALLAS.map(leer).join('\n');

const MAQUINAS = [
  { id: 'poleas', nombre: 'Torre de poleas', grupo: 'Poleas', da: ['poleaA', 'poleaB'] },
  { id: 'jalon', nombre: 'Polea alta', grupo: 'Poleas', da: ['poleaA'] },
];
const EJ = [
  { nombre: 'Flexiones', zona: 'Pecho', pide: [[]], foto: null },
  { nombre: 'Tríceps en polea', zona: 'Brazos', pide: [['poleaA']], foto: null },
  { nombre: 'Curl', zona: 'Brazos', pide: [['mancuernas'], ['poleaB', 'piso']], foto: null },
  { nombre: 'Sin dato', zona: 'Brazos', pide: null, foto: null },
];

test('un ejercicio se puede hacer si está todo lo de una de sus formas; si no se sabe qué pide, no entra', () => {
  const con = (...ids) => [...c.seHacen(EJ, MAQUINAS, ['piso'], new Set(ids))];
  assert.deepEqual(con(), ['Flexiones']);
  assert.deepEqual(con('jalon'), ['Flexiones', 'Tríceps en polea']);
  assert.deepEqual(con('poleas'), ['Flexiones', 'Tríceps en polea', 'Curl']);
});

test('la máquina que más agrega es la que falta y suma más; si ninguna suma, ninguna', () => {
  const mejor = c.laQueMasAgrega(EJ, MAQUINAS, ['piso'], new Set());
  assert.deepEqual([mejor.maquina.id, mejor.suma], ['poleas', 2]);
  assert.equal(c.laQueMasAgrega(EJ, MAQUINAS, ['piso'], new Set(['poleas'])), null, 'la polea alta no agrega nada a la torre');
  assert.deepEqual(c.seHacenCon(EJ, ['poleaB'], ['piso']).map((e) => e.nombre), ['Curl'], 'los que usan esa máquina');
  assert.deepEqual(c.seHacenCon(EJ, ['poleaB'], []), [], 'si pide algo más que la máquina y el piso, no se cuenta');
});

test('el reparto: lo que entró es, peso por peso, lo de cada profesional más lo del gimnasio', () => {
  const precio = { N: 42000, E: 36000, NE: 68000 };
  // De los 68.000, 36.600 son de Nutrición (42 de cada 78) y 31.400 de Entrenamiento.
  const uno = c.repartoDelMes([{ entrena: 'a', come: 'b', pago: true }, { entrena: 'a', come: null, pago: false }], { a: 60, b: 70 }, precio);
  assert.deepEqual(uno, { entro: 68000, falta: 36000, gimnasio: 23540, de: { b: 25620, a: 18840 } });
  for (const parte of [0, 35, 55, 100]) {
    const r = c.repartoDelMes(personas, { tv: parte, ms: 60, pr: 70, ak: 55, bl: 60 }, precio);
    assert.equal(Object.values(r.de).reduce((s, v) => s + v, 0) + r.gimnasio, r.entro);
  }
});

test('quien empezó hace poco no cuenta como que dejó', () => {
  const l = [
    { nombre: 'A', area: 'E', desde: 0, hasta: null },
    { nombre: 'B', area: 'E', desde: 0, hasta: 0 },
    { nombre: 'C', area: 'E', desde: 4, hasta: null },
  ];
  assert.deepEqual(c.cuantosLlegan(l, 2, 4), { llegaron: 1, de: 2, todavia: 1, dejaron: 1, enElPrimero: 1 });
  assert.equal(historia.filter((t) => t.hasta === null).length, personas.length, 'las que siguen son las de hoy');
});

test('el mensaje se lee como lo diría una persona', () => {
  assert.equal(c.mensajeDelLugar({ tipo: 'gimnasio', sedes: 1, profesionales: 6, personas: 40 }), 'Hola. Tengo un gimnasio. Trabajan 6 profesionales con 40 personas. Quiero saber cómo sumar BE y cuánto sale.');
  assert.equal(c.mensajeDelLugar({ tipo: 'club', sedes: 3, profesionales: 1, personas: 20 }), 'Hola. Tengo un club con 3 sedes. Trabaja un profesional con 20 personas. Quiero saber cómo sumar BE y cuánto sale.');
  assert.match(c.mensajeDelLugar({ tipo: 'consultorio', sedes: 1, profesionales: 1, personas: 1 }), /Trabaja un profesional con una persona\. /);
  assert.equal(c.enLista(['a', 'b', 'c']), 'a, b y c');
});

test('un lugar grande entra entero en el mensaje, y sin dirección no se manda a nadie a buscarla', () => {
  assert.match(c.mensajeDelLugar({ tipo: 'club', sedes: 12, profesionales: 80, personas: 12000 }), /con 12 sedes\. Trabajan 80 profesionales con 12\.000 personas/);
  const forma = leer('empezar.tsx');
  assert.match(forma, /a=\{99999\}/);
  assert.match(forma, /maxLength=\{7\}/);
  assert.doesNotMatch(forma, /\/help/);
  assert.match(forma, /todavía no está publicada/);
});

test('lo que todavía no existe se cuenta en futuro', () => {
  assert.doesNotMatch(TODO, /BE propone|BE hace la cuenta|tu equipo elige|BE comprueba|avisados a tu equipo|BE les avisa/);
});

test('cada foto nombrada existe, y no hay ninguna de más', () => {
  const nombradas = new Set([...ejercicios.flatMap((e) => (e.foto ? [e.foto] : [])), ...[...MUESTRA.matchAll(/foto: '([0-9a-f]{8})'/g)].map((m) => m[1])]);
  for (const f of nombradas) assert.ok(existsSync(join(FOTOS, `${f}.webp`)), f);
  assert.deepEqual(readdirSync(FOTOS).filter((n) => n.endsWith('.webp') && !nombradas.has(n.replace('.webp', ''))), []);
  for (const m of leer('arranque.tsx').matchAll(/fotos: \[([^\]]+)\]/g)) for (const f of m[1].match(/[0-9a-f]{8}/g)) assert.ok(nombradas.has(f), f);
});

test('cada rostro del equipo existe, no hay ninguno de más y se dice de dónde salieron', () => {
  const PORTADA = readFileSync(new URL('../src/app/page.tsx', import.meta.url), 'utf8');
  const caras = new Set([...`${MUESTRA}${TODO}${PORTADA}`.matchAll(/cara: '(\w+)'|caraDe\('(\w+)'\)/g)].map((m) => m[1] ?? m[2]));
  assert.deepEqual(readdirSync(join(FOTOS, 'equipo')).sort(), [...[...caras].map((n) => `${n}.webp`), 'CREDITOS.txt'].sort());
  assert.match(readFileSync(join(FOTOS, 'equipo', 'CREDITOS.txt'), 'utf8'), /generados con inteligencia artificial/);
});

test('«Tu sede» en la portada y el equipo de esta página son la misma gente, con las mismas personas', () => {
  const PORTADA = readFileSync(new URL('../src/app/page.tsx', import.meta.url), 'utf8');
  const suyos = {};
  for (const p of personas) for (const id of [p.entrena, p.come]) if (id) suyos[id] = (suyos[id] ?? 0) + 1;
  const equipo = new Map(MUESTRA.split('\n').flatMap((l) => (/cara: '/.test(l) && /\bid: '/.test(l) ? [[/cara: '(\w+)'/.exec(l)[1], suyos[/\bid: '(\w+)'/.exec(l)[1]] ?? 0]] : [])));
  const sede = [...PORTADA.matchAll(/cara: '(\w+)', area: '\w+', personas: (\d+)/g)].map((m) => [m[1], Number(m[2])]);
  assert.ok(sede.length >= 4 && equipo.size >= sede.length, `${sede.length} y ${equipo.size}`);
  for (const [cara, n] of sede) assert.equal(n, equipo.get(cara), cara);
});

test('donde se ven los cuerpos en 3D se dice de quién son: lo pide la licencia', () => {
  const DEL_CUERPO = readFileSync(new URL('../src/components/portada/cuerpo-en-movimiento.tsx', import.meta.url), 'utf8');
  for (const t of [leer('layout.tsx'), DEL_CUERPO]) assert.match(t, /BodyParts3D, © The Database Center for Life Science/);
});

test('el gimnasio en 3D: cada máquina con su toma y su tapa, liviana, y se puede pausar', () => {
  const T = leer('arranque.tsx');
  const tomas = [...T.matchAll(/valor: '([\w-]+)', texto/g)].map((m) => m[1]);
  assert.equal(tomas.length, 3);
  for (const t of tomas) assert.match(MUESTRA, new RegExp(`id: '${t}'`), 'es una de las máquinas que se marcan más abajo');
  assert.deepEqual(readdirSync(join(FOTOS, 'gimnasio')).sort(), tomas.flatMap((t) => [`${t}.mp4`, `${t}.webp`]).sort());
  for (const t of tomas) {
    assert.ok(statSync(join(FOTOS, 'gimnasio', `${t}.mp4`)).size < 2.5e6, t);
    assert.ok(statSync(join(FOTOS, 'gimnasio', `${t}.webp`)).size < 250 * 1024, t);
  }
  assert.match(T, /muted loop playsInline/);
  assert.match(T, /Pausar el movimiento/);
  assert.match(T, /prefers-reduced-motion/);
  assert.match(leer('page.tsx'), /<main id="contenido">\s*<Arranque \/>/, 'es lo primero');
});

test('se dice que todavía no se puede usar, sin carteles de prueba; no hay precio ni promesas de hoy', () => {
  assert.match(leer('arranque.tsx'), /Quiero estar entre los primeros/);
  assert.match(leer('arranque.tsx'), /Vas a armar tu salón/);
  assert.doesNotMatch(TODO, /de muestra[ :.,]|inventad|En preparación/);
  assert.match(leer('empezar.tsx'), /¿Ya se puede usar\?', respuesta: 'Todavía no\./);
  assert.match(leer('page.tsx'), /robots: \{ index: false, follow: false \}/);
  assert.doesNotMatch(TODO + MUESTRA, /Arce|WhatsApp|gratis|cumplimiento|adherencia|volumen/i);
});

test('no se guarda ni se manda nada: solo se lee el correo de ayuda', () => {
  assert.deepEqual([...TODO.matchAll(/\bapi\.(\w+)/g)].map((m) => m[1]), ['consultarCanalDeContacto']);
  assert.doesNotMatch(TODO, /localStorage|sessionStorage|fetch\(|<form|wa\.me/);
});

test('nada del sistema a la vista, ni colores escritos, ni estilos de más', () => {
  const css = leer('instituciones.css');
  assert.doesNotMatch(TODO, /\stitle=|<select|<datalist|<abbr|alert\(|confirm\(/);
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(/i);
  const clases = (texto, patron) => new Set([...texto.matchAll(patron)].map((m) => m[1]));
  const usadas = clases(TODO + leer('gimnasio/page.tsx') + leer('gimnasio/el-gimnasio.tsx'), /(?<![\w/-])(be-inst[\w-]*)/g);
  const conEstilo = clases(css, /\.(be-inst[\w-]*)/g);
  assert.deepEqual([...usadas].filter((u) => !conEstilo.has(u)), []);
  assert.deepEqual([...conEstilo].filter((u) => !usadas.has(u)), []);
});

test('el gimnasio en 3D: no pide nada afuera, están todos sus archivos y sin carteles de muestra', () => {
  const G = fileURLToPath(new URL('../public/gimnasio-3d/', import.meta.url));
  const marco = readFileSync(G + 'marco.html', 'utf8');
  const usa = [...marco.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => u !== '/gimnasio-3d/');
  assert.ok(usa.length > 40);
  for (const u of usa) assert.ok(u.startsWith('/gimnasio-3d/') && readFileSync(G + u.slice('/gimnasio-3d/'.length)).length > 0, u);
  // La seguridad del sitio no deja usar letras adentro de los estilos: van en archivos.
  for (const m of readFileSync(G + 'css/kit.css', 'utf8').matchAll(/url\("?([^")]+)/g)) assert.ok(readFileSync(G + 'css/' + m[1]).length > 0, m[1]);
  assert.doesNotMatch(readFileSync(G + 'js/g-app.js', 'utf8'), /datos de muestra|plan de muestra/);
  assert.match(leer('arranque.tsx'), /href="\/nuevo\/instituciones\/gimnasio"/);
});
