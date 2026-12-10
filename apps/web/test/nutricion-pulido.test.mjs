/**
 * Críticas de Elián del 2026-12-10 (web/nutricion-pulido): la foto de la receta en el Plan activo, la coma decimal en todo
 * BE, y el objetivo de Nutrición uno solo para todo el plan, con lo que suma el día tipo a la vista.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { register } from 'node:module';
import { join } from 'node:path';
import test from 'node:test';

// Los módulos del website se importan sin extensión: se prueba con `.ts` (como en cierre-de-nutricion).
const enganche = `export async function resolve(especificador, contexto, siguiente) {
  try {
    return await siguiente(especificador, contexto);
  } catch (error) {
    if (/^\\.\\.?\\//.test(especificador) && !/\\.[cm]?[jt]sx?$/.test(especificador)) return siguiente(especificador + '.ts', contexto);
    throw error;
  }
}`;
register('data:text/javascript,' + encodeURIComponent(enganche), import.meta.url);

const d = await import('@be/domain');
const I = await import('../src/app/pro/advisees/nutrition/imagenes-de-las-recetas.ts');
const F = await import('../src/app/pro/advisees/nutrition/fotos-del-plan-activo.ts');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

// ── 1. La foto de la receta en las tarjetas del Plan activo ─────────────────────────────────────────────────────────

test('Plan activo · las recetas de las opciones, sin repetir y con su origen', () => {
  const receta = (recipeId, origin) => ({ recipeId, origin, recipeVersionId: `${recipeId}-v`, versionNumber: 1, name: recipeId, servings: 1, adapted: false });
  const dias = [
    { meals: [{ options: [{ recipe: receta('a', 'OWN') }, {}] }, { options: [{ recipe: receta('b', 'BE_RECIPE_BOOK') }] }] },
    { meals: [{ options: [{ recipe: receta('a', 'OWN') }] }] },
  ];
  assert.deepEqual(F.recetasDelPlanActivo(dias), [
    { recipeId: 'a', origin: 'OWN' },
    { recipeId: 'b', origin: 'BE_RECIPE_BOOK' },
  ]);
  assert.deepEqual(F.recetasDelPlanActivo([{ meals: [{ options: [{}] }] }]), []);
  // Sin imagen, nada: la tarjeta no muestra un recuadro vacío.
  assert.equal(I.imagenDeLaCabecera({ image: null }, false), null);
  assert.equal(I.imagenDeLaCabecera(null, false), null);
});

test('Plan activo · la tarjeta muestra la foto chica si la hay, y si no, el ícono de siempre', () => {
  const tarjeta = leer('app/pro/advisees/nutrition/estructura-del-plan.tsx');
  assert.match(tarjeta, /const foto = o\.recipe && fotoDeLaReceta \? fotoDeLaReceta\(o\.recipe\.recipeId, o\.recipe\.name\) : null;/);
  assert.match(tarjeta, /\{foto \? \(\n\s*<span className="opcion-del-plan__foto" data-foto-de-la-receta>\n\s*\{foto\}\n\s*<\/span>\n\s*\) : \(\n\s*<Icono nombre="receta" tamano=\{18\} \/>/);
  const plan = leer('app/pro/advisees/nutrition/plan.tsx');
  // Sin foto, `null`: ningún marcador.
  assert.match(plan, /return foto \? <ImagenGuardada token=\{token\} medioId=\{foto\.medioId\} rutas=\{foto\.rutas\} nombre=\{nombre\} sesionPerdida=\{sesionPerdida\} chica \/> : null;/);
  assert.match(plan, /<ComidasDelPlan dia=\{dia\} pedido=\{parametros\.get\('comidas'\)\} onPedir=\{\(pedido\) => ir\(\{ comidas: pedido \}\)\} fotoDeLaReceta=\{fotoDeLaReceta\} \/>/);
  // Las del Recetario de BE se leen como en el editor (API-REC-03), una vez cada una.
  const gancho = leer('app/pro/advisees/nutrition/fotos-del-plan-activo.ts');
  assert.doesNotMatch(gancho, /accederAMedio/);
  assert.match(gancho, /if \(pedidas\.current\.has\(id\)\) continue;/);
  assert.match(gancho, /api\.consultarReceta\(token, id\)/);
});

// ── 3. La coma decimal en todo BE ────────────────────────────────────────────────────────────────────────────────

test('Coma decimal · «82,5» y «82.5» guardan lo mismo, y el campo muestra «82,5»', () => {
  assert.equal(d.leerNumero('82,5'), 82.5);
  assert.equal(d.leerNumero('82.5'), 82.5);
  assert.equal(d.conComaDecimal('82.5'), '82,5');
  assert.equal(d.conComaDecimal('82,5'), '82,5');
  // Lo que viene del servidor se pone en el campo con coma.
  assert.equal(d.numero(82.5), '82,5');
});

test('Coma decimal · un solo lugar para todos los campos decimales del website, montado en la raíz', () => {
  const componente = leer('components/coma-decimal.tsx');
  assert.match(componente, /if \(campo\.inputMode !== 'decimal' \|\| \(campo\.type !== 'text' && campo\.type !== ''\)\) return;/);
  assert.match(componente, /const conComa = conComaDecimal\(campo\.value\);/);
  // Como lo haría el teclado: el estado de React queda igual que la pantalla.
  assert.match(componente, /campo\.dispatchEvent\(new Event\('input', \{ bubbles: true \}\)\);/);
  assert.match(componente, /document\.addEventListener\('focusout', alSalir, true\);/);
  assert.match(leer('app/layout.tsx'), /<ComaDecimalAlSalir \/>/);
});

test('Coma decimal · ningún campo numérico del navegador con decimales (muestra «2.5» y puede no aceptar la coma)', () => {
  // Mutación: volver a poner un `type="number"` con paso decimal o con inputMode decimal la pone en rojo.
  const raiz = new URL('../src/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  const archivos = [];
  const recorrer = (dir) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) recorrer(p);
      else if (p.endsWith('.tsx')) archivos.push(p);
    }
  };
  recorrer(raiz);
  for (const archivo of archivos) {
    const fuente = readFileSync(archivo, 'utf8');
    for (const m of fuente.matchAll(/<(?:input|Campo)\b[^>]*?type="number"[^>]*?>/gs)) {
      assert.doesNotMatch(m[0], /inputMode="decimal"|step=\{0\.5\}|step=\{L\./, `${archivo}: ${m[0].slice(0, 120)}`);
    }
  }
  assert.match(leer('app/pro/advisees/training/asistente-de-progresion.tsx'), /<NumeroConComa size=\{5\} valor=\{regla\.loadStep \?\? 0\}/);
  assert.match(leer('components/numero-con-coma.tsx'), /value=\{escrito \?\? numeroEnCampo\(valor\)\}/);
});

test('Coma decimal · en la APK, el campo decimal pasa a coma al salir', () => {
  const ui = readFileSync(new URL('../../mobile/src/ui.tsx', import.meta.url), 'utf8');
  assert.match(ui, /if \(resto\.keyboardType === 'decimal-pad' && typeof resto\.value === 'string' && resto\.onChangeText\) \{\n\s*const conComa = conComaDecimal\(resto\.value\);/);
  assert.match(ui, /\{\.\.\.resto\}\n\s*onBlur=\{alSalir\}/);
});

// ── 5. El objetivo, uno solo para todo el plan; lo que suma el día tipo, a la vista ─────────────────────────────────

test('Objetivo del día · dice que es uno solo para todo el plan, y el editor suma el día tipo junto a la tira', () => {
  assert.equal(d.COPY_DEL_PLAN.objetivoDeTodoElPlan(3), 'Uno solo para todo el plan: el mismo en todos los días tipo.');
  assert.equal(d.COPY_DEL_PLAN.objetivoDeTodoElPlan(1), 'Uno solo para todo el plan.');
  for (const ruta of ['app/pro/advisees/nutrition/editor.tsx', 'app/pro/advisees/nutrition/plan.tsx']) {
    assert.match(leer(ruta), /data-objetivo-de-todo-el-plan>\n\s*\{COPY_DEL_PLAN\.objetivoDeTodoElPlan\(/, ruta);
  }
  const editor = leer('app/pro/advisees/nutrition/editor.tsx');
  assert.match(editor, /const rangoDelDiaJuntoAlObjetivo = rangos && rangos\.comidas\.length > 0 && rangos\.dia\.energyKcal\.tipo === 'rango' \? rangoDelDiaEnPalabras\(rangos\.dia\.energyKcal\) : null;/);
  // Va dentro del bloque del objetivo, después de la tira.
  const bloque = editor.slice(editor.indexOf('<div className="plan__objetivo" data-objetivo="listo">'), editor.indexOf('data-rango-del-dia-junto-al-objetivo') + 40);
  assert.ok(bloque.includes('<TiraDelObjetivo') && bloque.includes('data-rango-del-dia-junto-al-objetivo'));
  for (const t of [d.COPY_DEL_PLAN.objetivoDeTodoElPlan(2)]) assert.deepEqual(d.terminosProhibidosEn(t), [], t);
});
