/**
 * «Para la revisión», con más gráficos (crítica de Elián del 2026-12-04: «teniendo tantos gráficos… es una lástima»; a
 * ratificar, cambia DL-220 y DL-221):
 * - RMG-01: la bandeja acepta hasta ocho, también los de Analizar (con lo que los define y el título con que se vieron), y
 *   el título no viaja a la revisión.
 * - RMG-02: el orden lo elige el profesional: «Subir» y «Bajar», en la bandeja y en el formulario, con el teclado.
 * - RMG-03: «Para la revisión» desde Analizar: en las tarjetas de «Patrones», en los gráficos de las preguntas y en lo que
 *   se mira con métricas elegidas (un armado); a qué revisión va cada uno.
 * - RMG-04: en la revisión registrada, el primero abierto y el resto plegados, cada uno con su período y su nota; plegado
 *   no lee nada.
 * La lógica se prueba sin React; las pantallas, leyendo el componente, como el resto de las pruebas del website.
 *
 * Uso: npm run test -w @be/web (después de construir @be/domain).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import test from 'node:test';

// Los módulos importan a sus vecinos sin extensión, como los resuelve Next; y `@be/domain` es el de este repositorio.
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

const B = await import('../src/app/pro/advisees/resumen-del-area/bandeja.ts');
const R = await import('../src/app/pro/advisees/seguimiento/para-la-revision-reglas.ts');
const N = await import('../src/app/pro/advisees/seguimiento/lo-nuevo-de-la-bandeja.ts');
const d = await import('@be/domain');

const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const P = { start: '2026-09-07', end: '2026-12-03' };
const ANA = 'ana';
const EJERCICIO = 'e:0b5a7c1e-2f3d-4e5f-8a9b-0c1d2e3f4a5b';
const FUERZA = { kind: 'SUGGESTED', chartId: 'entrenamiento.fuerza-estimada', exercise: { kind: 'FIXED', exerciseKey: EJERCICIO, unit: 'kg', setIndex: null }, bodyMetric: null };
const CRUCE = { kind: 'SUGGESTED', chartId: 'cruce.energia-y-peso', exercise: null, bodyMetric: null };
const ARMADO = { kind: 'CUSTOM', title: 'Proteínas y peso', series: [{ metricId: 'nutricion.proteinas', exerciseKey: null, setIndex: null, unit: null }], mode: 'PANELS' };

test('RMG-01 · hasta ocho en la bandeja, también los de Analizar; el título se queda en la bandeja', () => {
  assert.equal(d.MAXIMO_DE_GRAFICOS_ADJUNTOS, 8);
  B.vaciarTodasLasBandejas();
  const del_resumen = ['NUTRITION_DAY_BY_DAY', 'NUTRITION_MEALS_BY_DAY', 'NUTRITION_MEAL_TIMES', 'NUTRITION_PROTEIN_BY_MEAL', 'NUTRITION_WEIGHT', 'NUTRITION_WEEK_BY_WEEK'];
  for (const c of del_resumen) B.alternarEnLaBandeja(ANA, 'NUTRICION', c, P);
  B.alternarEnLaBandeja(ANA, 'NUTRICION', { chart: 'ANALYSIS', graph: ARMADO, titulo: 'Proteínas y peso' }, P);
  B.alternarEnLaBandeja(ANA, 'NUTRICION', { chart: 'ANALYSIS', graph: CRUCE, titulo: 'Energía y peso' }, P);
  assert.equal(B.leerLaBandeja(ANA, 'NUTRICION').elegidos.length, 8);
  // El noveno no entra.
  B.alternarEnLaBandeja(ANA, 'NUTRICION', 'NUTRITION_MACRO_SHARE', P);
  assert.equal(B.leerLaBandeja(ANA, 'NUTRICION').elegidos.length, 8);
  // Viajan en su orden, con lo que los define y sin el título.
  const graficos = B.graficosDeLaBandeja(ANA, 'NUTRICION');
  assert.deepEqual(graficos[6], { chart: 'ANALYSIS', graph: ARMADO, period: P, note: '' });
  assert.equal('titulo' in graficos[7], false);
  assert.equal('graph' in graficos[0], false, 'uno del Resumen, como siempre');
  assert.equal(d.GraficosAdjuntosSchema.safeParse(graficos.map((g) => ({ ...g, note: 'x' }))).success, true, 'lo de la bandeja pasa el contrato');
  // El título con que se vio, para decirlo; y se reconoce por su clave.
  const clave = d.claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph: CRUCE });
  assert.equal(B.tituloEnLaBandeja(ANA, 'NUTRICION', clave), 'Energía y peso');
  B.notaEnLaBandeja(ANA, 'NUTRICION', clave, 'Bajan juntos');
  assert.equal(B.graficosDeLaBandeja(ANA, 'NUTRICION')[7].note, 'Bajan juntos');
  // Tocarlo otra vez lo saca.
  B.alternarEnLaBandeja(ANA, 'NUTRICION', { chart: 'ANALYSIS', graph: CRUCE, titulo: 'Energía y peso' }, P);
  assert.equal(B.estaEnLaBandeja(B.leerLaBandeja(ANA, 'NUTRICION'), clave), false);
  B.vaciarTodasLasBandejas();
});

test('RMG-02 · «Subir» y «Bajar»: el orden lo elige el profesional; en un borde no se mueve', () => {
  assert.deepEqual(B.moverEnLaLista(['a', 'b', 'c'], 2, -1), ['a', 'c', 'b']);
  assert.deepEqual(B.moverEnLaLista(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
  assert.deepEqual(B.moverEnLaLista(['a', 'b', 'c'], 0, -1), ['a', 'b', 'c']);
  assert.deepEqual(B.moverEnLaLista(['a', 'b', 'c'], 2, 1), ['a', 'b', 'c']);
  B.vaciarTodasLasBandejas();
  B.alternarEnLaBandeja(ANA, 'ENTRENAMIENTO', 'TRAINING_AGENDA', P);
  B.alternarEnLaBandeja(ANA, 'ENTRENAMIENTO', { chart: 'ANALYSIS', graph: FUERZA, titulo: 'Sentadilla · 1RM estimado' }, P);
  B.moverEnLaBandeja(ANA, 'ENTRENAMIENTO', d.claveDelGraficoAdjunto({ chart: 'ANALYSIS', graph: FUERZA }), -1);
  assert.deepEqual(
    B.graficosDeLaBandeja(ANA, 'ENTRENAMIENTO').map((g) => g.chart),
    ['ANALYSIS', 'TRAINING_AGENDA'],
  );
  B.vaciarTodasLasBandejas();
  // Las pantallas: la bandeja y el formulario tienen los dos botones, con su nombre para el lector, y anuncian el lugar.
  const orden = leer('app/pro/advisees/resumen-del-area/orden-de-los-graficos.tsx');
  assert.match(orden, /<span className="visualmente-oculto">Subir «\{nombre\}»<\/span>/);
  assert.match(orden, /<span className="visualmente-oculto">Bajar «\{nombre\}»<\/span>/);
  assert.match(orden, /disabled=\{indice === 0\}/);
  assert.match(orden, /disabled=\{indice === total - 1\}/);
  assert.match(orden, /anunciar\(lugarEnPalabras\(nombre, nuevo \+ 1, total\)\)/);
  assert.match(orden, /document\.getElementById\(`\$\{idBase\}-\$\{queda\}`\)\?\.focus\(\)/, 'el foco sigue al gráfico');
  const marco = leer('app/pro/advisees/resumen-del-area/marco-del-resumen.tsx');
  assert.match(marco, /<BotonesDeOrden idBase=\{id\} nombre=\{nombre\} indice=\{i\} total=\{n\} onMover=\{\(paso\) => moverEnLaBandeja\(asesoradoId, area, clave, paso\)\} anunciar=\{anunciar\} \/>/);
  assert.match(marco, /<span className="visualmente-oculto" role="status">\s*\{anuncio\}/);
  const adjuntos = leer('app/pro/advisees/seguimiento/graficos-adjuntos.tsx');
  assert.match(adjuntos, /onMover=\{\(paso\) => onCambiar\(moverEnLaLista\(valor, i, paso\)\)\}/);
  assert.match(adjuntos, /<b>El orden en la revisión<\/b> <span className="tenue">· el primero se ve abierto<\/span>/);
});

test('RMG-03 · a qué revisión va un gráfico de Analizar, y cómo se guarda', () => {
  const ambas = () => true;
  assert.deepEqual(R.areasParaLaRevision(FUERZA, ambas), ['ENTRENAMIENTO']);
  assert.deepEqual(R.areasParaLaRevision(CRUCE, ambas), ['NUTRICION', 'ENTRENAMIENTO'], 'un cruce, en las dos');
  assert.deepEqual(R.areasParaLaRevision(CRUCE, (a) => a === 'NUTRICION'), ['NUTRICION'], 'solo las áreas que se pueden leer');
  assert.deepEqual(R.areasParaLaRevision(FUERZA, (a) => a === 'NUTRICION'), [], 'sin Entrenamiento, uno de Entrenamiento no se ofrece');
  // El ejercicio que se ve viaja fijo; si su forma no pasa el contrato, la referencia del enfoque.
  assert.deepEqual(R.sugeridoParaLaRevision('entrenamiento.fuerza-estimada', { exerciseKey: EJERCICIO, unidad: 'kg', serie: null }, null), FUERZA);
  const masRegistrado = { kind: 'SUGGESTED', chartId: 'entrenamiento.fuerza-estimada', exercise: { kind: 'MOST_RECORDED', rank: 1 }, bodyMetric: null };
  assert.deepEqual(R.sugeridoParaLaRevision('entrenamiento.fuerza-estimada', { exerciseKey: 'otra-cosa', unidad: null, serie: null }, null, masRegistrado), masRegistrado);
  assert.equal(R.sugeridoParaLaRevision('no-es-un-grafico', null, null), null);
  assert.equal(R.tituloDelArmado('  Proteínas   y peso '), 'Proteínas y peso');
  assert.equal(R.tituloDelArmado('x'.repeat(80)).length, 60);
  assert.ok(R.tituloDelArmado('x'.repeat(80)).endsWith('…'));
  // Las pantallas: «Patrones» de la ficha, las preguntas con gráficos y lo que se mira en Analizar.
  const patrones = leer('app/pro/advisees/graficos/patrones/patrones-de-la-ficha-en-pantalla.tsx');
  assert.match(patrones, /paraLaRevision=\{\(t\) => <ParaLaRevisionDesdeAnalizar graph=\{graficoDeLaTarjeta\(t\)\} titulo=\{tituloDeLaTarjeta\(t\)\} \/>\}/);
  const cuerpo = leer('app/pro/advisees/graficos/patrones/cuerpo-de-patrones-en-pantalla.tsx');
  assert.match(cuerpo, /\{p\.paraLaRevision \? p\.paraLaRevision\(t\) : null\}/);
  assert.doesNotMatch(leer('app/pro/advisees/graficos/patrones/patrones-del-plan-en-pantalla.tsx'), /paraLaRevision/, 'en el editor del plan no está');
  assert.match(leer('app/pro/advisees/seguimiento/graficos-en-analizar.tsx'), /<ParaLaRevisionDesdeAnalizar\s+graph=\{sugeridoParaLaRevision\(g\.id,/);
  const analizar = leer('app/pro/advisees/seguimiento/analizar.tsx');
  assert.match(analizar, /GraficoDelEnfoqueSchema\.safeParse\(\{ kind: 'CUSTOM', title: tituloParaLaRevision, series: estado\.metricas, mode: modo === 'OVERLAY' \? 'OVERLAY' : 'PANELS' \}\)/);
  const boton = leer('app/pro/advisees/seguimiento/para-la-revision.tsx');
  assert.match(boton, /if \(!graph \|\| panel\.tipo !== 'listo'\) return null;/, 'fuera de la ficha (el dibujo adjunto), nada');
  assert.match(boton, /aria-pressed=\{elegido\}/);
  // Revisión de #376 (D): la bandeja llena no apaga el botón; queda enfocable, con el motivo escrito como su descripción.
  assert.doesNotMatch(boton, /\sdisabled=\{/);
  assert.match(boton, /aria-disabled=\{motivo \? true : undefined\}/);
  assert.match(boton, /aria-describedby=\{motivo \|\| aviso \? idDelMotivo : undefined\}/);
  assert.match(boton, /<span id=\{idDelMotivo\} className="nota para-la-revision__motivo" data-motivo-sin-adjuntar>/);
  assert.match(boton, /if \(!motivo\) alternarEnLaBandeja\(/);
  // Solo lo que el servidor acepta: un identificador fuera del registro no se ofrece.
  assert.equal(R.sugeridoParaLaRevision('entrenamiento.no-esta-en-el-registro', null, null), null);
  assert.match(boton, /vista=resumen/, '«Ver la bandeja» lleva al Resumen del área');
});

test('RMG-04 · en la revisión registrada, el primero abierto y el resto plegados; plegado no lee nada', () => {
  const adjuntos = leer('app/pro/advisees/seguimiento/graficos-adjuntos.tsx');
  assert.match(adjuntos, /<GraficoAdjuntoPlegable key=\{claveDelGraficoAdjunto\(g\)\} g=\{g\} abiertoAlEmpezar=\{i === 0\}/);
  assert.match(adjuntos, /<details className="graficos-adjuntos__plegable" open=\{abierto\} onToggle=\{\(e\) => setAbierto\(e\.currentTarget\.open\)\}>/);
  assert.match(adjuntos, /\{abierto \? <ElGrafico grafico=\{g\} periodo=\{g\.period\} lectura=\{lectura\} area=\{area\} \/> : null\}/);
  // En el resumen del plegable, su período y su nota.
  assert.match(adjuntos, /<span className="nota"> · \{rangoCivil\(g\.period\.start, g\.period\.end\)\}<\/span>\s*<span className="graficos-adjuntos__nota">«\{g\.note\}»<\/span>/);
  // Los de Analizar, con la tarjeta de «Patrones», cargada a pedido.
  assert.match(adjuntos, /dynamic\(\(\) => import\('\.\/grafico-de-analizar-adjunto'\)\.then\(\(m\) => m\.GraficoDeAnalizarAdjunto\)/);
  const deAnalizar = leer('app/pro/advisees/seguimiento/grafico-de-analizar-adjunto.tsx');
  assert.match(deAnalizar, /tarjetasDelEnfoque\(\[graph\], contexto, REGISTRO_DE_GRAFICOS\)/);
  assert.match(deAnalizar, /edicion=\{null\}/);
  assert.doesNotMatch(deAnalizar, /paraLaRevision/, 'dibujado en la revisión, sin «Para la revisión»');
});

test('RMG-06 · pedido del 2026-12-07: lo que la bandeja gana con el formulario abierto se suma al final, hasta ocho, sin tocar lo elegido', () => {
  const g = (chart, note = '') => ({ chart, period: P, note });
  const analisis = (graph, note = '') => ({ chart: 'ANALYSIS', graph, period: P, note });
  const clave = (x) => d.claveDelGraficoAdjunto(x);
  // Al abrir: el formulario tiene dos (una con nota); el tercero estaba en la bandeja y el profesional lo sacó.
  const elegidos = [g('NUTRITION_WEEK_BY_WEEK', 'Bajan los fines de semana'), analisis(CRUCE)];
  const vistos = new Set([...elegidos, g('NUTRITION_MEAL_TIMES')].map(clave));
  // La bandeja, después: lo de antes (con el que se sacó) y dos nuevos.
  const bandeja = [g('NUTRITION_WEEK_BY_WEEK'), analisis(CRUCE), g('NUTRITION_MEAL_TIMES'), analisis(ARMADO, 'del Resumen'), g('NUTRITION_WEIGHT')];
  const nuevos = N.loNuevoDeLaBandeja(vistos, bandeja);
  assert.deepEqual(nuevos.map(clave), [clave(analisis(ARMADO)), clave(g('NUTRITION_WEIGHT'))], 'solo lo que no se vio nunca: el que se sacó no vuelve');
  const despues = N.sumarAlFinal(elegidos, nuevos);
  assert.deepEqual(despues.slice(0, 2), elegidos, 'lo elegido queda en su lugar, con su nota');
  assert.equal(despues[0].note, 'Bajan los fines de semana');
  assert.deepEqual(despues.map((x) => x.chart), ['NUTRITION_WEEK_BY_WEEK', 'ANALYSIS', 'ANALYSIS', 'NUTRITION_WEIGHT'], 'los nuevos, al final y en su orden');
  assert.equal(despues[2].note, 'del Resumen', 'el nuevo viaja con la nota que tenía en la bandeja');
  // El tope: con siete elegidos entra uno solo de los dos nuevos; el otro queda sin elegir.
  const siete = ['NUTRITION_DAY_BY_DAY', 'NUTRITION_MEALS_BY_DAY', 'NUTRITION_MEAL_TIMES', 'NUTRITION_PROTEIN_BY_MEAL', 'NUTRITION_WEEK_BY_WEEK', 'NUTRITION_MACRO_SHARE', 'NUTRITION_MACROS_PER_DAY'].map((c) => g(c));
  const conTope = N.sumarAlFinal(siete, nuevos);
  assert.equal(conTope.length, d.MAXIMO_DE_GRAFICOS_ADJUNTOS);
  assert.deepEqual(conTope.slice(0, 7), siete);
  assert.equal(clave(conTope[7]), clave(analisis(ARMADO)));
  // Uno que ya estaba elegido no se duplica.
  assert.equal(N.sumarAlFinal(elegidos, [analisis(CRUCE, 'otra nota')]).length, 2);
  assert.equal(N.sumarAlFinal(elegidos, [analisis(CRUCE, 'otra nota')])[1].note, '', 'y su nota no se pisa');
  // La pantalla: se suscribe a la bandeja de la pestaña (la lee al montar y cuando cambia) y suma con una función (sobre lo
  // último elegido, sin pisar una nota que se esté escribiendo). La bandeja vive en la memoria de la pestaña: volver a la
  // ventana no trae nada de otra, así que no se escucha el foco ni la visibilidad (revisión del PR 377).
  const adjuntos = leer('app/pro/advisees/seguimiento/graficos-adjuntos.tsx');
  assert.match(adjuntos, /const bandeja = useBandeja\(lectura\.asesoradoId, area\);/);
  assert.match(adjuntos, /useEffect\(\(\) => \{\n\s*releerLaBandeja\(\);\n\s*\}, \[bandeja, releerLaBandeja\]\);/);
  assert.doesNotMatch(adjuntos, /addEventListener\('focus'|visibilitychange/);
  assert.match(adjuntos, /onCambiar\(\(antes\) => sumarAlFinal\(antes, nuevos\)\);/);
  // El camino a Analizar, dicho en el formulario, con un enlace interno (pasa por la guardia de la salida).
  assert.match(adjuntos, /Para sumar gráficos de Analizar, tocá «Para la revisión» en cada uno antes de empezar la revisión\./);
  assert.match(adjuntos, /<Enlace href=\{hrefDeAnalizar\(lectura\.asesoradoId, periodo, parametros\)\}>Ir a Analizar<\/Enlace>/);
  assert.equal(N.hrefDeAnalizar('ana/1', P), '/pro/advisees?id=ana%2F1&vista=analizar&desde=2026-09-07&hasta=2026-12-03');
  // Revisión del PR 377: con la vuelta, los parámetros de la página de la revisión (sin el id ni otra vuelta).
  assert.equal(N.hrefDeAnalizar('ana/1', P, new URLSearchParams('id=ana%2F1&vista=revisiones&preparar=1&volver=x')), '/pro/advisees?id=ana%2F1&vista=analizar&desde=2026-09-07&hasta=2026-12-03&volver=' + encodeURIComponent('vista=revisiones&preparar=1'));
  // Las dos revisiones le pasan su `setGraficos`, que acepta una función.
  for (const f of ['app/pro/advisees/nutrition/revisiones.tsx', 'app/pro/advisees/training/revisiones.tsx']) assert.match(leer(f), /valor=\{graficos\} onCambiar=\{setGraficos\}/, f);
});

test('RMG · los textos nuevos no califican: sin «cumplimiento», «adherencia» ni «volumen»', () => {
  for (const archivo of [
    'app/pro/advisees/seguimiento/para-la-revision.tsx',
    'app/pro/advisees/seguimiento/para-la-revision-reglas.ts',
    'app/pro/advisees/seguimiento/grafico-de-analizar-adjunto.tsx',
    'app/pro/advisees/seguimiento/graficos-adjuntos.tsx',
    'app/pro/advisees/resumen-del-area/orden-de-los-graficos.tsx',
    'app/pro/advisees/resumen-del-area/marco-del-resumen.tsx',
  ]) {
    assert.doesNotMatch(sinComentarios(leer(archivo)), /cumplimiento|adherencia|volumen/i, archivo);
  }
});

test('RMG-05 · revisión de #376 (A): lo que cambia el significado no se adjunta y el botón dice por qué; las capas encima de los datos, sí, y se dice', () => {
  const tal = { modo: 'PANELS', etapas: false, comparacion: false, ultimaSerie: false, agrupadas: false, bandas: false, eventos: false, objetivoOIndicado: false };
  assert.equal(R.motivoParaNoAdjuntar(tal), null, 'series y modo: se adjunta');
  assert.equal(R.motivoParaNoAdjuntar({ ...tal, modo: 'OVERLAY' }), null);
  // Cada cosa que la revisión no puede volver a dibujar igual tiene su motivo, con lo que hay que cambiar.
  const casos = [
    [{ modo: 'RELATIVE' }, /Cambio relativo/],
    [{ etapas: true }, /etapas/],
    [{ comparacion: true }, /dos períodos/],
    [{ ultimaSerie: true }, /última serie/],
    [{ agrupadas: true }, /Agrupar por/],
  ];
  for (const [cambio, texto] of casos) assert.match(R.motivoParaNoAdjuntar({ ...tal, ...cambio }) ?? '', texto, JSON.stringify(cambio));
  for (const [cambio] of casos) assert.doesNotMatch(R.motivoParaNoAdjuntar({ ...tal, ...cambio }) ?? '', /cumplimiento|adherencia|volumen/i);
  // Las capas encima de los mismos datos no bloquean: se suma sin ellas, y lo dicen el botón y la revisión.
  for (const capa of [{ bandas: true }, { eventos: true }, { objetivoOIndicado: true }]) assert.equal(R.motivoParaNoAdjuntar({ ...tal, ...capa }), null, JSON.stringify(capa));
  assert.deepEqual(R.capasQueNoSeAdjuntan({ bandas: true, eventos: true, objetivoOIndicado: false }), ['PLAN_BANDS', 'EVENTS']);
  assert.deepEqual(R.capasQueNoSeAdjuntan({ bandas: false, eventos: false, objetivoOIndicado: false }), []);
  const boton = leer('app/pro/advisees/seguimiento/para-la-revision.tsx');
  assert.match(boton, /const aviso = capasSinDibujar\.length > 0 \? `Se suma \$\{sinLasCapas\(capasSinDibujar\)\}: la revisión dibuja solo las series\.` : null;/);
  assert.match(boton, /\{ chart: 'ANALYSIS', graph, titulo, \.\.\.\(capasSinDibujar\.length > 0 \? \{ omittedLayers: \[\.\.\.capasSinDibujar\] \} : \{\}\) \}/);
  const adjuntos = leer('app/pro/advisees/seguimiento/graficos-adjuntos.tsx');
  assert.match(adjuntos, /Se sumó \{sinLasCapas\(g\.omittedLayers\)\}: en Analizar se veían encima de estas series\./);
  assert.match(adjuntos, /<SinLasCapas g=\{g\} \/>\s*\{abierto \? <ElGrafico/);
  assert.match(adjuntos, /<SinLasCapas g=\{elegido\} \/>/);
  B.vaciarTodasLasBandejas();
  B.alternarEnLaBandeja(ANA, 'NUTRICION', { chart: 'ANALYSIS', graph: ARMADO, titulo: 'Proteínas y peso', omittedLayers: ['PLAN_BANDS'] }, P);
  assert.deepEqual(B.graficosDeLaBandeja(ANA, 'NUTRICION')[0].omittedLayers, ['PLAN_BANDS'], 'viaja a la revisión');
  B.vaciarTodasLasBandejas();
  // Analizar le pasa lo que dibuja: el modo, las etapas, la comparación, la última serie, la agrupación y las capas.
  const analizar = leer('app/pro/advisees/seguimiento/analizar.tsx');
  assert.match(analizar, /const motivoSinAdjuntar = motivoParaNoAdjuntar\(vistaParaLaRevision\);/);
  for (const parte of ['etapas: conEtapas', 'comparacion: estado.comparacion !== null', 'agrupadas: series.some((s) => s.grano !== granoDeObservacion(s.definicion))', 'bandas: estado.bandas && bandas.length > 0', 'eventos: estado.eventos && hitos.length > 0', 'objetivoOIndicado: listas.some((s) => s.estado.objetivo.length > 0 || s.estado.indicado !== null)']) assert.ok(analizar.includes(parte), parte);
  assert.match(analizar, /<ParaLaRevisionDesdeAnalizar graph=\{armadoParaLaRevision\.data\} titulo=\{tituloParaLaRevision\} sinAdjuntar=\{motivoSinAdjuntar\} capasSinDibujar=\{capasSinDibujar\} \/>/);
  assert.match(analizar, /const capasSinDibujar = capasQueNoSeAdjuntan\(vistaParaLaRevision\);/);
  assert.doesNotMatch(analizar, /va en «Alineadas»/, 'el cambio relativo ya no se adjunta como otro modo');
  // Mientras una serie se lee no se sabe si lleva capas: el botón espera.
  assert.match(analizar, /!seriesLeyendose \? GraficoDelEnfoqueSchema\.safeParse/);
});