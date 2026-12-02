/**
 * Pasada final del website (1/12) · sin React: lo que cambió y se puede probar con cuentas o con el código.
 *  - A5: con el período en el solo día de hoy, el indicador dice que hoy sigue en curso y lleva a Registros;
 *  - A6: «Sin indicado del día» dice el motivo del ÚLTIMO día, no el más frecuente;
 *  - M13: un solo rango de macros en el editor de Nutrición; M22: «Versión N» / «V N»; M25: sin referencia con nombre.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const { soloElDiaEnCurso, TEXTO_DE_HOY_EN_CURSO, REGISTROS_DE_CADA_AREA } = await import('../src/app/pro/advisees/seguimiento/hoy-en-curso.ts');
const { motivoDelUltimoDia } = await import('../src/app/pro/advisees/graficos/nutricion/motivo-del-ultimo-dia.ts');

test('PASADA-A5 · el período de solo hoy dice que hoy sigue en curso, con el camino a Registros', () => {
  assert.equal(soloElDiaEnCurso('2026-12-01', '2026-12-01', '2026-12-01'), true);
  assert.equal(soloElDiaEnCurso('2026-11-30', '2026-12-01', '2026-12-01'), false, 'dos días: hay un día completo');
  assert.equal(soloElDiaEnCurso('2026-11-30', '2026-11-30', '2026-12-01'), false, 'un día que no es hoy');
  assert.equal(TEXTO_DE_HOY_EN_CURSO, 'Hoy sigue en curso: el resumen toma días completos. Lo de hoy está en');
  assert.equal(REGISTROS_DE_CADA_AREA.NUTRICION.vista, 'registros');
  const fuente = leer('app/pro/advisees/seguimiento/resumen-indicadores.tsx');
  assert.match(fuente, /r\.valor === null && soloElDiaEnCurso\(desde, hasta, hoy\)/);
  assert.match(fuente, />Registros<\/Enlace>/);
});

test('PASADA-M13 · un rango se escribe siempre «0 a 42», sin decimales vacíos; con el mismo extremo, un número', async () => {
  const { rangoEnTexto } = await import('../src/app/pro/advisees/nutrition/rangos.ts');
  assert.equal(rangoEnTexto('0,0', '42,0'), '0 a 42');
  assert.equal(rangoEnTexto('1,1', '5,4'), '1,1 a 5,4');
  assert.equal(rangoEnTexto('520', '520'), '520');
  assert.equal(rangoEnTexto('1.430', '2.035'), '1.430 a 2.035');
});

test('PASADA-A6 · «Sin indicado del día» dice el motivo del último día, aunque haya más días sin plan', () => {
  const sinPlan = (date) => ({ date, state: 'UNDETERMINED', reason: 'NO_ACTIVE_PLAN' });
  const dias = [...['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30'].map(sinPlan), { date: '2026-12-01', state: 'UNDETERMINED', reason: 'SEVERAL_OPTIONS' }];
  assert.equal(motivoDelUltimoDia(dias), 'comidas con varias opciones');
  assert.equal(motivoDelUltimoDia([...dias].reverse()), 'comidas con varias opciones', 'no depende del orden de la lista');
  assert.equal(motivoDelUltimoDia(dias.slice(0, 6)), 'sin plan vigente');
  assert.equal(motivoDelUltimoDia([]), 'el plan no indica cantidades por día');
});

test('PASADA-M10 · Registros: los días seguidos sin plan van en un renglón tenue; un tramo no se corta al paginar', () => {
  const fuente = leer('app/pro/advisees/nutrition/registros.tsx');
  assert.match(fuente, /const renglones = useMemo\(\(\) => renglonesDeLosDias\(aLaVista\), \[aLaVista\]\);/);
  assert.match(fuente, /<TramoSinPlan key=\{r\.clave\}/);
  assert.match(fuente, /className="dia-de-registros__sin-plan"/);
  assert.match(fuente, /tramoSinPlanEnPalabras\(desde, hasta, hoy\)/);
  // «Ver días anteriores» cuenta días, no renglones: un tramo de cuatro días son cuatro.
  assert.match(fuente, /cubiertos \+= r\.tipo === 'DIA' \? 1 : r\.dias\.length;/);
  const css = leer('app/globals.css');
  const regla = css.slice(css.indexOf('.dia-de-registros__sin-plan {'), css.indexOf('}', css.indexOf('.dia-de-registros__sin-plan {')));
  assert.match(regla, /color: var\(--tenue\)/);
  assert.doesNotMatch(regla, /font-weight: (6|7|bold)/, 'sin negrita');
});

test('PASADA-B11 · Registros: la cantidad aproximada de la comida diferente va en «Cantidades», en minúscula', () => {
  const fuente = leer('app/pro/advisees/nutrition/registros.tsx');
  assert.match(fuente, /<span className="comida-del-dia__aproximada">\{aproximadas\.join\(' · '\)\}<\/span>/);
  assert.match(fuente, /valor\.charAt\(0\)\.toLocaleLowerCase\('es-AR'\)/);
  // Con la opción del plan en la misma comida, «Cantidades» es la de la opción: la aproximada sigue junto a la descripción.
  assert.match(fuente, /\{opcion && aproximada\(d\) \? `, \$\{aproximada\(d\)\}` : ''\}/);
});

test('PASADA-B05 · el descanso indicado se lee igual en todo el sitio («2 min 30 s»); la máscara «mm:ss» queda solo para escribirlo', () => {
  // Lo que se lee: la tabla «Así lo ve tu asesorado», la vista de la persona y el antes y después de un preset.
  assert.match(leer('app/pro/advisees/training/objetivos-por-serie.tsx'), /<Valor texto=\{textoDelDescansoONulo\(f\.restSeconds\)\}/);
  assert.match(leer('app/pro/advisees/training/vista-de-la-persona.tsx'), /descansoRecomendado\} \$\{textoDelDescanso\(segundos\)\}/);
  assert.match(leer('app/pro/advisees/galeria-de-presets.tsx'), /const segundos = \(s: number \| null\) => \(s === null \? 'Sin dato' : textoDelDescanso\(s\)\);/);
  // El plan activo y la hoja imprimible leen las filas del dominio (`seriesDelEjercicio`), que ya escriben el formato único.
  assert.match(leer('app/pro/advisees/training/estructura-del-plan.tsx'), /\{f\.descanso \?\? sinObjetivo\}/);
  // Lo que se escribe: los campos con máscara siguen en «mm:ss» (la máscara los vuelve a leer).
  assert.match(leer('app/pro/advisees/training/ejercicio-del-editor.tsx'), /escribir=\{\(v\) => textoDeSegundos\(v\) \?\? ''\}/);
});
