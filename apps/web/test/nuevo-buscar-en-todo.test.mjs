/**
 * Buscar desde cualquier pantalla, en la versión nueva: qué se encuentra, en qué orden y adónde lleva (`app/nuevo/buscar/lectura.ts`), y
 * lo que la ventana no puede perder.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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

const B = await import('../src/app/nuevo/buscar/lectura.ts');
const { armarElDirectorio } = await import('../src/app/pro/directorio.ts');
const D = await import('../../../packages/domain/dist/index.js');
const codigoDe = (ruta) =>
  readFileSync(new URL(`../src/app/nuevo/${ruta}`, import.meta.url), 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');

const id = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const PRO = id(99);
const FINALIDAD = { NUTRICION: 'ACOMPANAMIENTO_NUTRICIONAL', ENTRENAMIENTO: 'PLANIFICACION_DEL_ENTRENAMIENTO', ANTROPOMETRIA: 'EVALUACION_ANTROPOMETRICA' };
let n = 200;
const vinculo = (quien, nombre, code, mas = {}) =>
  D.VinculoSchema.parse({
    relationshipId: id((n += 1)),
    version: 'v1',
    professional: { identityId: PRO, displayName: 'Quien mira' },
    advisee: { identityId: id(quien), displayName: nombre },
    scope: { code, label: D.ETIQUETA_DE_ALCANCE[code] },
    purpose: FINALIDAD[code],
    relationshipState: 'ACEPTADO',
    consentState: 'ACTIVE',
    accessMode: 'CONTEXTUAL',
    pausedBy: null,
    acceptedAt: '2026-05-06T12:00:00.000Z',
    ...mas,
  });
const PERSONAS = armarElDirectorio(
  [
    vinculo(1, 'Carolina R.', 'NUTRICION'),
    vinculo(1, 'Carolina R.', 'ENTRENAMIENTO'),
    vinculo(2, 'Tomás C.', 'ENTRENAMIENTO'),
    vinculo(3, 'Inés V.', 'NUTRICION', { relationshipState: 'FINALIZADO', accessMode: 'BLOCKED', consentState: 'REVOKED' }),
    vinculo(4, 'Tomás C.', 'NUTRICION'),
  ],
  PRO,
  (a) => a.displayName,
);
const NADA = { encontrados: [], sonParecidos: false };
const SIN_BIBLIOTECAS = { plantillas: NADA, ejercicios: NADA, recetas: NADA, alimentos: NADA };
const uno = (texto) => ({ clave: texto, texto, detalle: null, seVe: { que: 'icono', icono: 'alimento' }, va: { href: '/nuevo/alimentos' } });

test('se encuentra a alguien por una parte de su nombre, sin tildes, y se va a su ficha', () => {
  const [caro, ...otros] = B.lasPersonas(PERSONAS, 'CARO');
  assert.equal(otros.length, 0);
  assert.deepEqual([caro.texto, caro.detalle, caro.va.href], ['Carolina R.', 'Nutrición, Entrenamiento', `/nuevo/personas/ficha?id=${id(1)}`]);
  assert.equal(B.lasPersonas(PERSONAS, 'tomas').length, 2);
});

test('de quien hoy no se ve nada, se va a Personas, que dice cómo está el vínculo', () => {
  const [ines] = B.lasPersonas(PERSONAS, 'ines');
  assert.equal(ines.va.href, `/nuevo/personas?persona=${id(3)}`);
  assert.match(ines.detalle, /Finalizado/);
});

test('dos que se llaman igual se distinguen', () => {
  const [a, b] = B.lasPersonas(PERSONAS, 'tomas c');
  assert.notEqual(a.detalle, b.detalle);
  assert.ok(a.detalle.includes(' · ') && b.detalle.includes(' · '));
});

test('con el nombre y un área se va derecho a esa parte, solo si se la ve', () => {
  const [caro, ...otros] = B.lasPersonas(PERSONAS, 'caro nutri');
  assert.equal(otros.length, 0);
  assert.deepEqual([caro.detalle, caro.va.href], ['Ir a Nutrición', `/nuevo/personas/ficha/nutricion?id=${id(1)}`]);
  assert.deepEqual(B.lasPersonas(PERSONAS, 'caro antro'), []);
  assert.equal(B.lasPersonas(PERSONAS, 'caro revi')[0].va.href, `/nuevo/personas/ficha/revisiones?id=${id(1)}`);
  // «re» todavía puede ser el comienzo de un apellido.
  assert.deepEqual(B.lasPersonas(PERSONAS, 'caro re'), []);
  assert.deepEqual(B.lasPersonas(PERSONAS, 'ines nutri'), []);
});

test('sin nada escrito están las últimas personas, lo que se puede hacer y todas las secciones', () => {
  const grupos = B.deEntrada(B.lasUltimasPersonas(PERSONAS, [id(2), id(3), id(1), id(77)]));
  assert.deepEqual(grupos.map((g) => g.titulo), ['Las últimas que abriste', 'Hacer', 'Ir a']);
  // La que ya no se ve y la que no está no aparecen.
  assert.deepEqual(grupos[0].hallados.map((h) => h.clave), [`persona-${id(2)}`, `persona-${id(1)}`]);
  assert.deepEqual(B.deEntrada([]).map((g) => g.clave), ['hacer', 'ir']);
  for (const s of ['Tu semana', 'Personas', 'Plantillas', 'Recetas', 'Ejercicios', 'Alimentos', 'Novedades']) assert.ok(grupos[2].hallados.some((h) => h.texto === s), s);
});

test('primero las personas, y las bibliotecas después; de cada grupo, cinco y cuántos son', () => {
  const siete = { encontrados: Array.from({ length: 7 }, (_, i) => uno(`Pan ${i}`)), sonParecidos: false };
  const grupos = B.loHallado('pan', [uno('Pancho P.')], { ...SIN_BIBLIOTECAS, alimentos: siete, recetas: { encontrados: [uno('Pan casero')], sonParecidos: false } });
  assert.deepEqual(grupos.map((g) => [g.clave, g.hallados.length, g.deCuantos]), [['personas', 1, null], ['recetas', 1, null], ['alimentos', 5, 7]]);
});

test('lo parecido se ofrece solo si no hay nada más, y se dice que es parecido', () => {
  const parecidos = { encontrados: [uno('Zapallo')], sonParecidos: true };
  assert.deepEqual(B.loHallado('zapayo', [], { ...SIN_BIBLIOTECAS, alimentos: parecidos }).map((g) => g.titulo), ['Alimentos con un nombre parecido']);
  assert.deepEqual(B.loHallado('zapayo', [uno('Zapayo Z.')], { ...SIN_BIBLIOTECAS, alimentos: parecidos }).map((g) => g.clave), ['personas']);
  assert.deepEqual(B.loHallado('zzz', [], SIN_BIBLIOTECAS), []);
});

test('lo que se hace se encuentra también con otras palabras', () => {
  const claves = (texto) => B.loHallado(texto, [], SIN_BIBLIOTECAS).flatMap((g) => g.hallados.map((h) => h.clave));
  assert.ok(claves('invitar').includes('hacer-invitar'));
  assert.ok(claves('whatsapp').includes('hacer-invitar'));
  assert.ok(claves('solicitud').includes('hacer-pedir'));
  assert.ok(claves('invitaciones').includes('hacer-esperan'));
  assert.ok(claves('habitual').includes('ir-habituales'));
});

test('va antes el que empieza con lo escrito, después el que tiene una palabra que empieza así', () => {
  const nombres = ['Tostada con pan', 'Empanada', 'Pan francés', 'Arroz'];
  assert.deepEqual(B.porCercania(nombres, 'pan', (x) => x), ['Pan francés', 'Tostada con pan', 'Empanada', 'Arroz']);
});

test('las flechas dan la vuelta, y otra tecla no mueve nada', () => {
  assert.equal(B.alMoverse('ArrowDown', 3, 2), 0);
  assert.equal(B.alMoverse('ArrowUp', 3, 0), 2);
  assert.equal(B.alMoverse('ArrowDown', 0, 0), null);
  for (const t of ['Home', 'End', 'ArrowLeft', 'a']) assert.equal(B.alMoverse(t, 3, 1), null, t);
});

test('cada sección a la que se puede ir existe', () => {
  const href = B.deEntrada([]).find((g) => g.clave === 'ir').hallados.map((h) => h.va.href);
  assert.equal(new Set(href).size, href.length);
  for (const h of href) assert.ok(existsSync(new URL(`../src/app${h}/page.tsx`, import.meta.url)), h);
});

// ─── La ventana ───────────────────────────────────────────────────────────────────────────────

test('Ctrl K la abre desde cualquier pantalla y no encima de otra ventana; en la barra tiene su botón', () => {
  const marco = codigoDe('marco/marco.tsx');
  assert.match(marco, /e\.key\.toLowerCase\(\) !== 'k'/);
  assert.match(marco, /!document\.querySelector\('dialog\[open\]'\)\) abrir\(\{ que: 'buscar' \}\)/);
  assert.match(codigoDe('marco/barra.tsx'), /aria-keyshortcuts="Control\+K"/);
});

test('el lector de pantalla sabe qué está elegido sin que el foco salga del campo', () => {
  const ventana = codigoDe('buscar/buscar.tsx');
  for (const [que, forma] of Object.entries({ campo: /role="combobox"/, elegida: /aria-activedescendant=/, lista: /role="listbox"/, opcion: /role: 'option'/, cuantos: /role="status"/ })) assert.match(ventana, forma, que);
});

test('lo que se escribe y a quién se abrió no quedan en la dirección ni en el navegador', () => {
  for (const ruta of ['buscar/buscar.tsx', 'buscar/usar-lo-hallado.ts', 'buscar/lectura.ts', 'datos/ultimas-personas.ts']) assert.doesNotMatch(codigoDe(ruta), /localStorage|sessionStorage|useSearchParams|router\.|history\./, ruta);
  assert.match(codigoDe('datos/ultimas-personas.ts'), /alSalirDeLaSesion\(/);
});

test('las bibliotecas se leen recién cuando se escribe algo', () => {
  const lecturas = codigoDe('buscar/usar-lo-hallado.ts');
  for (const l of ['useElCatalogo', 'useTusEjercicios', 'useElCatalogoDeAlimentos', 'useTusAlimentos', 'useElRecetario', 'useTusRecetas', 'useLasDeBe', 'useLasTuyas', 'useLasTuyasDeComidas']) assert.match(lecturas, new RegExp(`${l}\\(token, sesionPerdida, haceFalta\\)`), l);
});
