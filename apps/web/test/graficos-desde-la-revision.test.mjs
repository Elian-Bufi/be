/**
 * El selector de gráficos y «Agregar un gráfico» en la revisión que se prepara (pedido de Elián del 2026-12-07; DL-233, a
 * ratificar). Las reglas, sin React (`selector-de-graficos-reglas.ts`), con el registro de verdad; el selector y el
 * formulario, leyendo el componente:
 * - GDR-01: «Sugeridos de <área>»: los del registro que se ofrecen con esta persona y van en esta revisión; nada de la otra
 *   área ni de un área sin acceso; el ejercicio queda fijo;
 * - GDR-02: «Tus enfoques»: los gráficos de un enfoque que se dibujan y van acá; de un armado, solo las series que se leen;
 * - GDR-03: «Armá uno»: se guarda como un armado de Analizar; con series solo de la otra área no va, y se dice qué cambiar;
 * - GDR-04: por qué no se elige (nada elegido, ya está, el tope que recibe);
 * - GDR-05: el formulario: el botón con su motivo a los ocho, el cuadro a pedido, un solo cuadro, y lo sumado va a la
 *   bandeja (con su título) y al final del formulario.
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

const d = await import('@be/domain');
const { REGISTRO_DE_GRAFICOS } = await import('../src/app/pro/advisees/graficos/registros.ts');
const R = await import('../src/app/pro/advisees/seguimiento/selector-de-graficos-reglas.ts');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

const SENTADILLA = '2aba46d7-c2d9-539c-847f-dc13a4322e18';
const REMO = '11111111-2222-4333-8444-555555555555';
const SIN_PROPIOS = { NUTRICION: false, ENTRENAMIENTO: false, ANTROPOMETRIA: false };
const acceso = (alcances, propios = {}) => ({ alcances, propios: { ...SIN_PROPIOS, ...propios } });
const ejercicio = (id, sesiones, nombre) => ({ exerciseKey: `e:${id}`, name: nombre, otherNames: [], homonym: false, sessions: sesiones, setNumbers: [1, 2, 3], loadUnits: ['kg'], lastDate: '2026-11-10' });
const EJERCICIOS = [ejercicio(REMO, 12, 'Remo con mancuerna'), ejercicio(SENTADILLA, 8, 'Sentadilla trasera con barra')];
/** Las tres áreas, con planes y tomas propios: lo más que se puede ofrecer. */
const TODO = { acceso: acceso(['NUTRICION', 'ENTRENAMIENTO', 'ANTROPOMETRIA'], { NUTRICION: true, ENTRENAMIENTO: true, ANTROPOMETRIA: true }), ejercicios: EJERCICIOS, medidas: ['peso', 'pliegue-triceps'] };
/** Solo Entrenamiento (un entrenador). */
const ENTRENADOR = { acceso: acceso(['ENTRENAMIENTO'], { ENTRENAMIENTO: true }), ejercicios: EJERCICIOS, medidas: null };
const CARBOHIDRATOS = { metricId: 'nutricion.carbohidratos', exerciseKey: null, setIndex: null, unit: null };
const CARGA = { metricId: 'entrenamiento.carga', exerciseKey: `e:${SENTADILLA}`, setIndex: 1, unit: 'kg' };
const PESO = { metricId: 'antropometria.peso', exerciseKey: null, setIndex: null, unit: null };

test('GDR-01 · «Sugeridos de Nutrición»: los del registro que van en esta revisión, primero los del área; nada de Entrenamiento', () => {
  const opciones = R.sugeridosDelArea(TODO, REGISTRO_DE_GRAFICOS, 'NUTRICION');
  assert.ok(opciones.length > 0);
  for (const o of opciones) {
    assert.equal(o.graph.kind, 'SUGGESTED');
    assert.ok(d.esGraficoQueSeAdjunta(o.graph.chartId), o.graph.chartId);
    assert.ok(!o.graph.chartId.startsWith('entrenamiento.'), `${o.graph.chartId}: es de la otra área`);
    // Lo que el servidor acepta en una revisión de Nutrición (la misma regla que aplica la API).
    assert.deepEqual(d.problemasDeLosGraficos([{ chart: 'ANALYSIS', graph: o.graph, period: { start: '2026-09-01', end: '2026-11-30' }, note: 'x' }], 'NUTRICION'), [], o.graph.chartId);
    assert.equal(o.clave, d.claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph: o.graph }));
  }
  // Los del área primero; después los que sirven en las dos (Antropometría, los cruces).
  const primeroDeOtra = opciones.findIndex((o) => !o.graph.chartId.startsWith('nutricion.'));
  assert.ok(primeroDeOtra > 0, 'hay de Nutrición y, después, de las dos');
  assert.ok(opciones.slice(primeroDeOtra).every((o) => !o.graph.chartId.startsWith('nutricion.')));
  assert.ok(opciones.some((o) => o.graph.chartId.startsWith('antropometria.') || o.graph.chartId.startsWith('cruce.')));
  // Sin repetir.
  assert.equal(new Set(opciones.map((o) => o.clave)).size, opciones.length);
});

test('GDR-01 · «Sugeridos de Entrenamiento»: con un ejercicio, el elegido queda fijo; un área sin acceso no deja rastro', () => {
  const conRemo = R.sugeridosDelArea(ENTRENADOR, REGISTRO_DE_GRAFICOS, 'ENTRENAMIENTO', `e:${REMO}`);
  const delEjercicio = conRemo.filter((o) => o.graph.kind === 'SUGGESTED' && o.graph.exercise !== null);
  assert.ok(delEjercicio.length > 0);
  const nombre = (key) => EJERCICIOS.find((x) => x.exerciseKey === key)?.name;
  for (const o of delEjercicio) {
    assert.equal(o.graph.exercise.kind, 'FIXED', 'el ejercicio que se ve, fijo: la revisión vuelve a dibujar ese');
    assert.ok(o.titulo.startsWith(`${nombre(o.graph.exercise.exerciseKey)} · `), `el título lleva el ejercicio adelante: ${o.titulo}`);
  }
  // El elegido manda donde se puede; el 1RM estimado, como en «Patrones», solo con los de la lista de la estimación.
  assert.ok(delEjercicio.some((o) => o.graph.exercise.exerciseKey === `e:${REMO}`));
  assert.ok(delEjercicio.filter((o) => o.graph.exercise.exerciseKey !== `e:${REMO}`).every((o) => o.graph.chartId === 'entrenamiento.fuerza-estimada'));
  const conSentadilla = R.sugeridosDelArea(ENTRENADOR, REGISTRO_DE_GRAFICOS, 'ENTRENAMIENTO', `e:${SENTADILLA}`);
  assert.ok(conSentadilla.filter((o) => o.graph.kind === 'SUGGESTED' && o.graph.exercise).every((o) => o.graph.exercise.exerciseKey === `e:${SENTADILLA}`));
  // Sin Nutrición ni Antropometría, nada de ellas: ni sus gráficos ni los cruces que las piden (lo que el registro ofrece
  // con este acceso, sí: la comparación de dos etapas, que sirve en las dos revisiones).
  for (const o of conRemo) assert.ok(!/^(nutricion|antropometria)\./.test(o.graph.chartId), o.graph.chartId);
  for (const o of conRemo.filter((x) => x.graph.chartId.startsWith('cruce.'))) assert.ok(REGISTRO_DE_GRAFICOS.grafico(o.graph.chartId).ofrecido(ENTRENADOR), o.graph.chartId);
});

test('GDR-02 · «Tus enfoques»: los que se dibujan y van acá; de un armado, solo las series que se leen', () => {
  const enfoque = [
    { kind: 'SUGGESTED', chartId: 'entrenamiento.carga-repeticiones-y-rir', exercise: { kind: 'MOST_RECORDED', rank: 1 }, bodyMetric: null },
    { kind: 'SUGGESTED', chartId: 'nutricion.energia-por-dia', exercise: null, bodyMetric: null },
    { kind: 'CUSTOM', title: 'Carbohidratos y carga', series: [CARBOHIDRATOS, CARGA], mode: 'OVERLAY' },
    { kind: 'CUSTOM', title: 'Peso', series: [PESO], mode: 'PANELS' },
  ];
  // El entrenador, en su revisión: su gráfico (con el ejercicio fijo) y el armado con la serie de su área; el de Nutrición
  // no está, y el de Antropometría tampoco (no la ve).
  const deEntrenamiento = R.deUnEnfoque(enfoque, ENTRENADOR, REGISTRO_DE_GRAFICOS, 'ENTRENAMIENTO');
  assert.deepEqual(
    deEntrenamiento.map((o) => (o.graph.kind === 'CUSTOM' ? `armado:${o.graph.title}` : o.graph.chartId)),
    ['entrenamiento.carga-repeticiones-y-rir', 'armado:Carbohidratos y carga'],
  );
  const armado = deEntrenamiento[1].graph;
  assert.deepEqual(
    armado.series.map((s) => s.metricId),
    ['entrenamiento.carga'],
    'la serie de Nutrición no viaja: no se puede leer',
  );
  assert.equal(deEntrenamiento[1].detalle, 'armado');
  // Con las tres áreas, en una revisión de Nutrición: el de Nutrición, el armado de las dos y el de Peso.
  const deNutricion = R.deUnEnfoque(enfoque, TODO, REGISTRO_DE_GRAFICOS, 'NUTRICION');
  assert.deepEqual(
    deNutricion.map((o) => (o.graph.kind === 'CUSTOM' ? `armado:${o.graph.title}` : o.graph.chartId)),
    ['nutricion.energia-por-dia', 'armado:Carbohidratos y carga', 'armado:Peso'],
  );
  for (const o of deNutricion) assert.deepEqual(d.problemasDeLosGraficos([{ chart: 'ANALYSIS', graph: o.graph, period: { start: '2026-09-01', end: '2026-11-30' }, note: 'x' }], 'NUTRICION'), []);
});

test('GDR-03 · «Armá uno»: se guarda como un armado de Analizar; solo con series de la otra área no va, y dice qué cambiar', () => {
  const largo = 'Un nombre muy largo para un gráfico armado que pasa de sesenta letras sin parar';
  const g = R.graficoDelArmado({ title: largo, series: [CARGA, CARBOHIDRATOS], mode: 'PANELS' });
  assert.equal(g.kind, 'CUSTOM');
  assert.ok(g.title.length <= 60 && g.title.endsWith('…'), 'el título del contrato');
  assert.ok(d.GraficoDelEnfoqueSchema.safeParse(g).success);
  assert.equal(R.motivoDelArmado(g, 'NUTRICION'), null, 'con series de las dos áreas va en las dos');
  const soloCarga = R.graficoDelArmado({ title: 'Carga', series: [CARGA], mode: 'PANELS' });
  assert.equal(R.motivoDelArmado(soloCarga, 'ENTRENAMIENTO'), null);
  assert.equal(R.motivoDelArmado(soloCarga, 'NUTRICION'), 'Con series de Entrenamiento y ninguna de Nutrición, va en una revisión de Entrenamiento. Para esta, sumá una serie de Nutrición.');
  assert.equal(R.motivoDelArmado(R.graficoDelArmado({ title: 'Peso', series: [PESO], mode: 'PANELS' }), 'NUTRICION'), null, 'Antropometría va en las dos');
});

test('GDR-04 · por qué no se suma: nada elegido, ya está o ya hay ocho', () => {
  const elegidos = new Set(['ANALYSIS|nutricion.energia-por-dia||']);
  assert.equal(R.motivoParaNoSumar(null, elegidos, 8), 'Elegí un gráfico de la lista.');
  assert.equal(R.motivoParaNoSumar({ clave: 'ANALYSIS|nutricion.energia-por-dia||' }, elegidos, 8), 'Ese gráfico ya está elegido.');
  assert.equal(R.motivoParaNoSumar({ clave: 'ANALYSIS|otro||' }, elegidos, 1), 'Ya elegiste 1: para sumar otro, sacá uno.', 'el tope es el que recibe el selector');
  assert.equal(R.motivoParaNoSumar({ clave: 'ANALYSIS|otro||' }, elegidos, 8), null);
});

test('GDR-05 · el formulario: el botón dice su motivo a los ocho, el cuadro se carga a pedido y es uno solo', () => {
  const adjuntos = leer('app/pro/advisees/seguimiento/graficos-adjuntos.tsx');
  // A pedido, como el dibujo de los de Analizar: una revisión que no lo abre no baja el registro.
  assert.match(adjuntos, /const SelectorDeGraficos = dynamic\(\(\) => import\('\.\/selector-de-graficos'\)\.then\(\(m\) => m\.SelectorDeGraficos\), \{ ssr: false/);
  // El formulario le pasa lo que el selector pide (el área, la persona, el período, lo elegido y el tope) y recibe el gráfico.
  assert.match(adjuntos, /<SelectorDeGraficos\s+abierto=\{cuadro === 'abierto'\}\s+area=\{area\}\s+persona=\{lectura\}\s+periodo=\{periodo\}\s+elegidos=\{new Set\(valor\.map\(\(g\) => claveDelGraficoAdjunto\(g\)\)\)\}\s+tope=\{MAXIMO_DE_GRAFICOS_ADJUNTOS\}/);
  // El botón sigue enfocable a los ocho, con el motivo escrito y como su descripción.
  assert.match(adjuntos, /aria-disabled=\{lleno \? true : undefined\}\s*aria-describedby=\{lleno \? idDelTope : undefined\}/);
  assert.match(adjuntos, /<p className="nota" id=\{idDelTope\}>/);
  // Lo sumado va a la bandeja del área con su título (como «Para la revisión» desde Analizar) y al final del formulario.
  assert.match(adjuntos, /alternarEnLaBandeja\(lectura\.asesoradoId, area, \{ chart: 'ANALYSIS', graph, titulo \}, periodo\)/);
  assert.match(adjuntos, /onCambiar\(\(antes\) => sumarAlFinal\(antes, \[\{ chart: 'ANALYSIS', graph, period: \{ start: periodo\.start, end: periodo\.end \}, note: '' \}\]\)\)/);
  // Un solo cuadro: «Armá uno» es un paso del mismo `CuadroEnfocado`, no otro `<dialog>` encima.
  const cuadro = leer('app/pro/advisees/seguimiento/selector-de-graficos.tsx');
  // Independiente: no sabe del formulario de la revisión ni de la bandeja (lo reusa la revisión rediseñada).
  assert.doesNotMatch(sinComentarios(cuadro), /graficos-adjuntos|EleccionDeGraficos|bandeja'|alternarEnLaBandeja/);
  assert.match(cuadro, /export function SelectorDeGraficos\(p: PropsDelSelectorDeGraficos\)/);
  assert.equal((sinComentarios(cuadro).match(/<CuadroEnfocado\b/g) ?? []).length, 1);
  assert.doesNotMatch(sinComentarios(cuadro), /<dialog\b|<CompositorDeGraficos\b/);
  assert.match(cuadro, /const armar = useCompositor\(/);
  // El compositor de «Patrones» sigue igual, con su cuadro y «Agregar al enfoque».
  const compositor = leer('app/pro/advisees/graficos/arma-tu-grafico/compositor-en-pantalla.tsx');
  assert.match(compositor, /principal=\{\{ texto: C\.agregarAlEnfoque, apagado: a\.apagado, alTocar: \(\) => onAgregar\(a\.armado\) \}\}/);
  // La vista previa, con lo disponible ya leído (una sola lectura para la lista y el dibujo).
  assert.match(cuadro, /<DibujoDelGraficoDeAnalizar key=\{opcion\.clave\} graph=\{opcion\.graph\} disponibles=\{disponibles\} \/>/);
});

test('GDR · los textos nuevos no califican: sin «cumplimiento», «adherencia» ni «volumen»', () => {
  for (const archivo of ['app/pro/advisees/seguimiento/selector-de-graficos.tsx', 'app/pro/advisees/seguimiento/selector-de-graficos-reglas.ts', 'app/pro/advisees/seguimiento/graficos-adjuntos.tsx']) {
    assert.doesNotMatch(sinComentarios(leer(archivo)), /cumplimiento|adherencia|volumen/i, archivo);
  }
});
