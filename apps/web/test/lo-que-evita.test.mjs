/** DL-259 · Los alimentos del plan que coinciden con lo que la persona tiene que evitar, y dónde se dice. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const { avisosDelPlan } = await import('../src/app/pro/advisees/nutrition/avisos-del-plan.ts');
const d = await import('@be/domain');
const leer = (ruta) => readFileSync(new URL(`../src/app/pro/advisees/${ruta}`, import.meta.url), 'utf8');
const NOMBRES = { q: 'Queso cheddar', p: 'Pan blanco de molde (lactal)', m: 'Manzana con cáscara, cruda' };
const comida = (...ids) => ({ label: 'Almuerzo', options: [{ label: 'Opción 1', items: ids.map((catalogItemId) => ({ catalogItemId })) }] });

test('cada aviso lleva a su alimento, y lo que lo tiene va primero', () => {
  const plan = [{ label: 'Día', meals: [comida('m', 'p'), comida('q')] }, { label: 'Otro', meals: [comida('p')] }];
  const avisos = avisosDelPlan(plan, (id) => NOMBRES[id], () => null, [d.leerLoQueEvita('leche', 'ALERGIA')]);
  assert.deepEqual(avisos.map((a) => [a.nombre, d.COPY_LO_QUE_EVITA.enLaFila(a.avisos), a.lugares.map((x) => x.donde)]), [
    ['Queso cheddar', 'Tiene leche', ['Día · Almuerzo']],
    ['Pan blanco de molde (lactal)', 'Puede tener leche', ['Día · Almuerzo', 'Otro · Almuerzo']],
  ]);
  const l = d.lugarDelProblema(avisos[0].lugares[0].path);
  assert.deepEqual([l.dia, l.comida, l.opcion, l.item], [0, 1, 0, 0]);
  assert.deepEqual(avisosDelPlan(plan, (id) => NOMBRES[id], () => null, []), []);
});

test('se dice en la fila, en el buscador, en las recetas y antes de activar; y si no se pudo leer, también', () => {
  assert.match(leer('nutrition/comida-del-editor.tsx'), /<MarcaDelAlimento nombre=\{nombre\}/);
  assert.match(leer('nutrition/cuadro-de-la-opcion.tsx'), /<MarcaDelAlimento nombre=\{r\.alimento\.name\}/);
  assert.match(leer('nutrition/panel-de-recetas.tsx'), /<MarcaDeLaReceta/);
  assert.match(leer('nutrition/editor.tsx'), /paraEvitar=\{confirmar \? <ParaEvitar/);
  assert.match(leer('nutrition/editor.tsx'), /: \{ estado: 'falla' \}/);
});
