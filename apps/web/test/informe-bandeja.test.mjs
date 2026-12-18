/**
 * La bandeja «Para la revisión» al empezar el informe (problema confirmado por Elián el 2026-12-17: lo marcado con
 * «Para la revisión» solo lo usaba la revisión sin informe; con informe, se perdía):
 * - IB-01: lo de la bandeja va primero en «Empezar», en su orden, con su nota, y no se repite si el enfoque lo trae;
 * - IB-02: sin bandeja, la lista es la de siempre;
 * - IB-03: lo que viene tildado: lo de la bandeja que no es ya un hallazgo, hasta los hallazgos que quedan;
 * - IB-04: las piezas del Resumen no entran en el informe (lleva gráficos de Analizar) y se dice;
 * - IB-05: en la pantalla: la nota arranca la explicación del hallazgo, y al registrar la bandeja se vacía.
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

const S = await import('../src/app/pro/advisees/seguimiento/selector-de-graficos-reglas.ts');
const d = await import('@be/domain');
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

const sug = (chartId) => ({ kind: 'SUGGESTED', chartId, exercise: null, bodyMetric: null });
const clave = (chartId) => d.claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph: sug(chartId) });
const op = (chartId) => ({ clave: clave(chartId), graph: sug(chartId), titulo: chartId, detalle: 'de Nutrición' });
/** Un elegido de la bandeja, como lo guarda `alternarEnLaBandeja` desde Analizar. */
const deAnalizar = (chartId, note = '') => ({ chart: 'ANALYSIS', graph: sug(chartId), titulo: `Título de ${chartId}`, period: { start: '2026-11-20', end: '2026-12-17' }, note });
const todosConDatos = () => true;

test('IB-01 · lo de la bandeja va primero, en su orden y con su nota; el enfoque no lo repite', () => {
  const { opciones } = S.deLaBandeja([deAnalizar('nutricion.macros-en-paneles', '  Los fines de semana sube la grasa.  '), deAnalizar('nutricion.energia-por-dia')]);
  const enfoque = [op('nutricion.energia-por-dia'), op('cruce.energia-y-peso')];
  const sugeridos = [op('nutricion.macros-en-paneles'), op('nutricion.indicado-y-registrado-por-dia')];
  const c = S.candidatosParaEmpezar(enfoque, sugeridos, [], todosConDatos, opciones);
  assert.deepEqual(
    c.map((x) => [x.clave, x.origen]),
    [
      // La bandeja, en su orden (no en el del enfoque ni en el del registro).
      [clave('nutricion.macros-en-paneles'), 'BANDEJA'],
      [clave('nutricion.energia-por-dia'), 'BANDEJA'],
      // El del enfoque que ya estaba en la bandeja no se repite.
      [clave('cruce.energia-y-peso'), 'ENFOQUE'],
      [clave('nutricion.indicado-y-registrado-por-dia'), 'SUGERIDO'],
    ],
  );
  // Con nota: la trae sin espacios en los bordes; sin nota, no trae el campo.
  assert.equal(c[0].nota, 'Los fines de semana sube la grasa.');
  assert.equal('nota' in c[1], false);
  assert.equal('nota' in c[2], false, 'lo que no viene de la bandeja no lleva nota');
  // El título con que lo vio y el rótulo de la bandeja.
  assert.equal(c[0].titulo, 'Título de nutricion.macros-en-paneles');
  assert.equal(c[0].detalle, 'marcado para la revisión');
  assert.equal(S.ROTULO_DE_LA_BANDEJA, 'Lo que marcaste para la revisión');
  // Lo de la bandeja nunca va apagado, aunque no tenga datos en el período: lo eligió él.
  const sinDatos = S.candidatosParaEmpezar([], [], [], () => false, opciones);
  assert.deepEqual(sinDatos.map((x) => [x.origen, x.conDatos, S.vaApagado(x)]), [['BANDEJA', false, false], ['BANDEJA', false, false]]);
});

test('IB-02 · sin bandeja, «Empezar» es el de siempre', () => {
  const enfoque = [op('nutricion.energia-por-dia')];
  const sugeridos = [op('nutricion.energia-por-dia'), op('nutricion.macros-en-paneles')];
  const antes = S.candidatosParaEmpezar(enfoque, sugeridos, [], todosConDatos);
  const conVacia = S.candidatosParaEmpezar(enfoque, sugeridos, [], todosConDatos, S.deLaBandeja([]).opciones);
  assert.deepEqual(conVacia, antes);
  assert.deepEqual(antes.map((x) => x.origen), ['ENFOQUE', 'SUGERIDO']);
  assert.deepEqual(S.deLaBandeja([]), { opciones: [], queNoEntran: [] });
  assert.equal(S.marcadosAlEmpezar([], new Set(), d.MAXIMO_DE_HALLAZGOS).size, 0, 'CA-01: sin bandeja, nada viene tildado');
});

test('IB-03 · vienen tildados los de la bandeja que no son ya un hallazgo, hasta los hallazgos que quedan', () => {
  const { opciones } = S.deLaBandeja(['nutricion.energia-por-dia', 'nutricion.macros-en-paneles', 'cruce.energia-y-peso'].map((x) => deAnalizar(x)));
  assert.deepEqual([...S.marcadosAlEmpezar(opciones, new Set(), d.MAXIMO_DE_HALLAZGOS)], opciones.map((o) => o.clave));
  // Si se volvió a «Empezar» (o se retomó el borrador), el que ya es un hallazgo no se tilda: se sumaría dos veces.
  assert.deepEqual([...S.marcadosAlEmpezar(opciones, new Set([clave('nutricion.energia-por-dia')]), 5)], [clave('nutricion.macros-en-paneles'), clave('cruce.energia-y-peso')]);
  // Con el informe casi lleno, solo los primeros de la bandeja; sin lugar, ninguno.
  assert.deepEqual([...S.marcadosAlEmpezar(opciones, new Set(), 1)], [clave('nutricion.energia-por-dia')]);
  assert.equal(S.marcadosAlEmpezar(opciones, new Set(), 0).size, 0);
  assert.equal(S.marcadosAlEmpezar(opciones, new Set(), -2).size, 0);
});

test('IB-04 · las piezas del Resumen no entran en el informe, y se dice cuáles', () => {
  const pieza = (chart, note = '') => ({ chart, period: { start: '2026-11-20', end: '2026-12-17' }, note });
  const r = S.deLaBandeja([pieza('NUTRITION_DAY_BY_DAY', 'Mirá los domingos.'), deAnalizar('nutricion.energia-por-dia', 'Sube.'), pieza('NUTRITION_MEAL_TIMES')]);
  assert.deepEqual(r.opciones.map((o) => [o.clave, o.nota]), [[clave('nutricion.energia-por-dia'), 'Sube.']]);
  assert.deepEqual(r.queNoEntran, ['Calorías y macros por día', 'A qué hora come']);
  assert.equal(
    S.textoDeLoQueNoEntra(r.queNoEntran),
    '«Calorías y macros por día» y «A qué hora come», que marcaste en el Resumen, no entran en el informe: el informe lleva gráficos de Analizar. Para usarlos, hacé la revisión sin informe; al registrar esta, la bandeja se vacía.',
  );
  assert.match(S.textoDeLoQueNoEntra(['Semana a semana']), /^«Semana a semana», que marcaste en el Resumen, no entra en el informe: .* Para usarlo, /);
  assert.match(S.textoDeLoQueNoEntra(['A', 'B', 'C']), /^«A», «B» y «C», /);
  // Uno de Analizar sin `graph` (no debería pasar) no entra y no se nombra: no hay qué dibujar.
  assert.deepEqual(S.deLaBandeja([{ chart: 'ANALYSIS', period: { start: '2026-11-20', end: '2026-12-17' }, note: '' }]), { opciones: [], queNoEntran: [] });
});

test('IB-05 · en la pantalla: la bandeja arriba y tildada, la nota como explicación y la bandeja vacía al registrar', () => {
  const ARMADO = sinComentarios(leer('app/pro/advisees/informe/armado-del-informe.tsx'));
  assert.match(ARMADO, /const bandeja = useBandeja\(persona\.asesoradoId, area\);/);
  assert.match(ARMADO, /const marcado = useMemo\(\(\) => deLaBandeja\(bandeja\.elegidos\), \[bandeja\]\);/);
  // Al empezar, en el orden de la lista (la bandeja primero) y con la nota como explicación.
  assert.match(ARMADO, /onClick=\{\(\) => onEmpezar\(candidatos\.filter\(\(c\) => elegidos\.has\(c\.clave\)\)\)\}/);
  assert.match(ARMADO, /graficos\.map\(\(g\) => hallazgoDeGraficos\(\[g\.graph\], periodo, g\.nota\)\)/);
  assert.match(ARMADO, /conIdLocal\(\{ title: '', explanation: explicacion, evidence:/);
  assert.match(ARMADO, /\{c\.nota \? <span className="informe__nota-de-la-bandeja">Tu nota: «\{c\.nota\}»<\/span> : null\}/);
  assert.match(ARMADO, /\{textoDeLoQueNoEntra\(marcado\.queNoEntran\)\}/);
  // Se vacía recién al registrar (como la revisión sin informe), no al empezar: si no registra, lo marcado sigue ahí.
  const registrar = ARMADO.slice(ARMADO.indexOf('async function registrarLaRevision('), ARMADO.indexOf('if (registrada) {'));
  assert.match(registrar, /if \(!r\.ok\) return setFallo\(mensajeDeFallo\(r\)\);\n\s*vaciarLaBandeja\(asesoradoId, area\);\n\s*setRegistrada\(r\.datos\.data\.reviewId\);/);
  assert.equal((ARMADO.match(/vaciarLaBandeja\(/g) ?? []).length, 1, 'solo al registrar');
  // El mismo criterio que la revisión sin informe.
  for (const [ruta, area] of [['nutrition', 'NUTRICION'], ['training', 'ENTRENAMIENTO']]) {
    assert.match(leer(`app/pro/advisees/${ruta}/revisiones.tsx`), new RegExp(`vaciarLaBandeja\\(asesoradoId, '${area}'\\);`), ruta);
  }
  for (const r of ['app/pro/advisees/seguimiento/selector-de-graficos-reglas.ts', 'app/pro/advisees/informe/armado-del-informe.tsx']) {
    assert.doesNotMatch(leer(r), /cumplimiento|adherencia|volumen/i, r);
  }
});
