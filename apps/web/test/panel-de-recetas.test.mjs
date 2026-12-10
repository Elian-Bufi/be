/**
 * Pedido del 10/12 (críticas 1 y 3 de Elián) · el panel de recetas del editor del plan de Nutrición y la foto de la opción
 * al lado de su rango. Las reglas, sin React (`nutrition/panel-de-recetas-reglas.ts`); las pantallas, leyendo los
 * componentes, como el resto de las pruebas del website:
 * - PR-01: sumar una receta (la opción inicial sin tocar se reemplaza) y deshacerla (vuelve la inicial);
 * - PR-02: no se suma dos veces ni pasa del máximo de opciones;
 * - PR-03: lo pedido, en palabras, y los textos del panel;
 * - PR-04: el cuadro grande (Escape, el foco adentro y de vuelta, sin «Cancelar»), con los filtros en columna y la grilla;
 * - PR-05: la opción de una receta: la foto (unos 300 px) a la izquierda y el rango a su lado; en angosto, apiladas.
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

const P = await import('../src/app/pro/advisees/nutrition/panel-de-recetas-reglas.ts');
const R = await import('../src/app/pro/recipes/filtros-de-recetas-reglas.ts');
const d = await import('@be/domain');
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const PANEL = leer('app/pro/advisees/nutrition/panel-de-recetas.tsx');
const EDITOR = leer('app/pro/advisees/nutrition/editor.tsx');
const COMIDA = leer('app/pro/advisees/nutrition/comida-del-editor.tsx');
const CUADRO = leer('components/cuadro-enfocado.tsx');
const FILTROS = leer('app/pro/recipes/filtros-de-recetas.tsx');
const ESTILOS = leer('app/globals.css');

const inicial = { label: 'Opción 1', items: [] };
const conAlimentos = { optionId: 'o1', label: 'Pollo con arroz', items: [{ catalogItemId: 'a', quantity: { value: 100, unit: 'g' } }] };
const receta = (n) => ({ recipeVersionId: `v${n}`, name: `Receta ${n}` });

test('PR-01 · sumar una receta y deshacerla: la opción inicial sin tocar se reemplaza y vuelve', () => {
  const a = P.sumarLaReceta([inicial], receta(1));
  assert.equal(a.k, 0, 'reemplaza a la inicial sin tocar');
  assert.deepEqual(a.opciones, [{ label: 'Receta 1', items: [], recipeVersionId: 'v1' }]);
  assert.deepEqual(a.agregada, { recipeVersionId: 'v1', nombre: 'Receta 1', reemplazadas: [inicial] });
  const b = P.sumarLaReceta(a.opciones, receta(2));
  assert.equal(b.k, 1, 'la segunda va al final');
  assert.deepEqual(b.agregada.reemplazadas, []);
  // Deshacer la última, y después la primera: vuelve la inicial, tal cual.
  const sinLa2 = P.deshacerLaReceta(b.opciones, b.agregada);
  assert.deepEqual(sinLa2, a.opciones);
  assert.deepEqual(P.deshacerLaReceta(sinLa2, a.agregada), [inicial]);
  // Con opciones de antes, la receta se suma al final y deshacerla no toca las demás.
  const c = P.sumarLaReceta([conAlimentos], receta(3));
  assert.equal(c.k, 1);
  assert.deepEqual(P.deshacerLaReceta(c.opciones, c.agregada), [conAlimentos]);
  // El autoguardado le dio identidad mientras el panel estaba abierto: se busca por la versión, no por el lugar.
  const guardada = c.opciones.map((o) => (o.recipeVersionId === 'v3' ? { ...o, optionId: 'o2' } : o));
  assert.deepEqual(P.deshacerLaReceta(guardada, c.agregada), [conAlimentos]);
  // Ya no está (se quitó a mano): no cambia nada.
  assert.deepEqual(P.deshacerLaReceta([conAlimentos], c.agregada), [conAlimentos]);
});

test('PR-02 · no se suma dos veces ni pasa del máximo de opciones', () => {
  assert.equal(P.porQueNoSeSuma([conAlimentos], 'v1'), null);
  assert.equal(P.porQueNoSeSuma([conAlimentos, { label: 'R', items: [], recipeVersionId: 'v1' }], 'v1'), 'YA_ESTA');
  const doce = Array.from({ length: 12 }, (_, i) => ({ label: `O${i}`, items: [conAlimentos.items[0]] }));
  assert.equal(P.porQueNoSeSuma(doce, 'v9'), 'TOPE');
  assert.equal(P.porQueNoSeSuma(doce.slice(0, 11), 'v9'), null);
  // La opción inicial sin tocar deja su lugar: no cuenta para el máximo.
  assert.equal(P.porQueNoSeSuma([inicial], 'v9'), null);
  // La tarjeta lo dice y no deja tocar «Agregar».
  assert.match(PANEL, /const noSeSuma = !sumada && motivo !== null;/);
  assert.match(PANEL, /disabled=\{noSeSuma\}/);
  assert.match(PANEL, /\{motivo === 'YA_ESTA' \? T\.yaEsta : T\.tope\}/);
});

test('PR-03 · lo pedido en palabras y los textos del panel', () => {
  const f = { ...R.FILTROS_VACIOS, tipos: ['LUNCH_OR_DINNER', 'UNSPECIFIED'], contiene: { id: 'a', nombre: 'Pollo' }, sin: { id: 'b', nombre: 'Maní' }, proteinaMinima: '30', kcalMaxima: '600' };
  assert.deepEqual(P.loPedidoEnPalabras(f, ' arroz '), ['«arroz» en el nombre', 'almuerzo o cena o sin indicar', 'con pollo', 'sin maní', '30 g de proteína o más', '600 kcal o menos', 'las que más usás primero']);
  assert.deepEqual(P.loPedidoEnPalabras({ ...R.FILTROS_VACIOS, porUso: false, kcalMinima: '300', kcalMaxima: '450,5' }, ''), ['de 300 a 450,5 kcal']);
  assert.deepEqual(P.loPedidoEnPalabras({ ...R.FILTROS_VACIOS, porUso: false, proteinaMinima: 'mucha' }, ''), [], 'lo que no se puede pedir no se nombra');
  const T = P.COPY_PANEL_DE_RECETAS;
  assert.equal(T.sobretitulo('Almuerzo', 'Día habitual', 3), 'Almuerzo · Día habitual · ya tiene 3 opciones');
  assert.equal(T.sobretitulo('Cena', 'Día de descanso', 1), 'Cena · Día de descanso · ya tiene 1 opción');
  assert.equal(T.recetario(150), 'Recetario de BE · 150');
  assert.equal(T.propias(null), 'Tus recetas', 'mientras se cuenta, sin número');
  assert.equal(T.uso(0), 'Todavía no la usaste');
  assert.equal(T.uso(1), 'La usaste en 1 plan');
  assert.equal(T.uso(6), 'La usaste en 6 planes');
  assert.equal(T.agregadas(2, 'Almuerzo'), '2 agregadas a Almuerzo:');
  assert.equal(T.cuantas(38), '38 recetas');
  for (const t of Object.values(T).map((v) => (typeof v === 'function' ? v(2, 'Almuerzo', 2) : v))) {
    assert.deepEqual(d.terminosProhibidosEn(String(t)), [], t);
    assert.doesNotMatch(String(t), /cumplimiento|adherencia|volumen|racha|px/i, t);
  }
});

test('PR-04 · un cuadro grande: Escape cierra, el foco queda adentro y vuelve; los filtros en columna y la grilla', () => {
  // El `<dialog>` modal de siempre: retiene el foco y, al cerrarse, el navegador lo devuelve al botón que lo abrió.
  assert.match(PANEL, /<CuadroEnfocado\n\s+abierto=\{abierto\}\n\s+forma="dialogo"\n\s+className="panel-de-recetas"/);
  assert.match(CUADRO, /d\.showModal\(\);/);
  assert.match(CUADRO, /onCancel=\{\(e\) => \{\n\s+e\.preventDefault\(\);\n\s+pedirCerrar\(\);/);
  // Al abrirse, el foco va al buscador.
  assert.match(PANEL, /focoInicial=\{buscador\}/);
  assert.match(PANEL, /<input ref=\{buscador\} type="search"/);
  // Arriba, «Receta nueva» junto a «Cerrar»; abajo, lo agregado con «Deshacer» y «Listo, volver al plan», sin «Cancelar».
  assert.match(PANEL, /accionesDeCabecera=\{\n\s+<button type="button" className="boton boton--secundario" onClick=\{alCrearNueva\} data-receta-nueva>/);
  assert.match(PANEL, /principal=\{\{ texto: T\.listo, alTocar: onCerrar \}\}\n\s+sinCancelar/);
  assert.match(CUADRO, /\{sinCancelar \? null : \(/);
  assert.match(PANEL, /onClick=\{\(\) => deshacer\(ultima\)\} data-deshacer-la-ultima/);
  // Cada apertura empieza sin agregadas.
  assert.match(PANEL, /if \(abierto\) setAgregadas\(\[\]\);/);
  // Las dos pestañas con su cuenta, los filtros en columna y la grilla; varias se suman sin cerrar.
  assert.match(PANEL, /\{T\.recetario\(totalDe\('recetario'\)\)\}/);
  assert.match(PANEL, /\{T\.propias\(totalDe\('propias'\)\)\}/);
  assert.match(FILTROS, /if \(columna\) \{/);
  assert.match(PANEL, /<ul className="panel-de-recetas__grilla">/);
  assert.match(PANEL, /onClick=\{sumada \? alQuitar : alAgregar\}/);
  assert.doesNotMatch(EDITOR.slice(EDITOR.indexOf('alAgregar={(receta) => {'), EDITOR.indexOf('alDeshacer={(a) => {')), /setEligiendoReceta\(null\)/, 'agregar no cierra el panel');
  // El tamaño: unos 1280 × 820, sin pasar de la pantalla; la grilla, de cuatro a 1440 y 1280.
  assert.match(ESTILOS, /\.cuadro-enfocado--dialogo\.panel-de-recetas \{\n\s+width: min\(1280px, calc\(100vw - 2rem\)\);\n\s+height: min\(820px, calc\(100dvh - 2rem\)\);/);
  assert.match(ESTILOS, /\.panel-de-recetas__grilla \{[\s\S]*?grid-template-columns: repeat\(auto-fill, minmax\(13\.5rem, 1fr\)\);/);
  assert.match(ESTILOS, /\.panel-de-recetas__cuerpo \{\n\s+display: grid;\n\s+grid-template-columns: 284px minmax\(0, 1fr\);/);
  // Lo que se lee: las mismas operaciones de siempre (API-REC-02 y API-RCT-01).
  assert.match(PANEL, /de === 'propias' \? api\.listarRecetas\(token, p\) : api\.recetarioDeBe\(token, p\)/);
  assert.doesNotMatch(PANEL, /api\.(?!listarRecetas|recetarioDeBe)\w+/);
});

test('PR-05 · la opción de una receta: la foto a la izquierda y el rango a su lado; en angosto, apiladas', () => {
  const bloque = COMIDA.slice(COMIDA.indexOf('<div className="opcion-del-editor__foto-y-rango" data-foto-y-rango>'));
  assert.ok(bloque.length > 0);
  assert.ok(bloque.indexOf('data-imagen-de-la-opcion') < bloque.indexOf('<FranjasDeLaOpcion'), 'la foto primero, el rango al lado');
  // Sin foto, el rango sigue debajo de los ítems (una sola vez).
  assert.match(COMIDA, /\{franjasDeLaOpcion && !\(opcion\.recipeVersionId && imagenDeLaOpcion\) \? <FranjasDeLaOpcion/);
  assert.match(ESTILOS, /\.opcion-del-editor__foto-y-rango \{\n\s+display: grid;\n\s+grid-template-columns: 300px minmax\(0, 1fr\);/);
  assert.match(ESTILOS, /@media \(max-width: 900px\) \{\n\s+\.opcion-del-editor__foto-y-rango \{\n\s+grid-template-columns: minmax\(0, 1fr\);/);
});
