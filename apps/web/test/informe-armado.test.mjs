/**
 * DL-236 · el armado web del informe de revisión. Las reglas, sin React (`informe/armado-reglas.ts`); la pantalla, leyendo
 * el componente, como el resto de las pruebas del website:
 * - IA-01: nada viene marcado y el botón dice cuántos (CA-01);
 * - IA-02: las señales guardan fechas: el arrastre se ajusta a días enteros, el teclado mueve los bordes sin salir del
 *   período ni cruzarlos, y el lector las anuncia (RF-INF-06, RNF-INF-01);
 * - IA-03: lo que falta para registrar, con su lugar (CA-03);
 * - IA-04: el interruptor apagado deja la revisión de hoy idéntica, y el armado se carga solo prendido (CA-07);
 * - IA-05: un tramo es un solo recuadro sobre los gráficos alineados, todo con los tokens (`--senal`).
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

const R = await import('../src/app/pro/advisees/informe/armado-reglas.ts');
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const ARMADO = leer('app/pro/advisees/informe/armado-del-informe.tsx');
const P = { start: '2026-11-27', end: '2026-12-07' };

test('IA-01 · nada viene marcado: el botón dice cuántos gráficos se eligieron', () => {
  assert.equal(R.textoDeEmpezar(0), 'Empezar en blanco');
  assert.equal(R.textoDeEmpezar(1), 'Empezar con 1 gráfico');
  assert.equal(R.textoDeEmpezar(4), 'Empezar con 4 gráficos');
  assert.match(ARMADO, /const \[elegidos, setElegidos\] = useState<ReadonlySet<string>>\(new Set\(\)\);/);
  assert.match(ARMADO, /\{textoDeEmpezar\(elegidos\.size\)\}/);
});

test('IA-02 · las señales: días enteros, el teclado sin salir del período y el anuncio para el lector', () => {
  // 11 días en 1100 px: cada día, 100 px.
  assert.equal(R.diasDelPeriodo(P), 11);
  assert.equal(R.diaEnLaPosicion(0, 1100, P), '2026-11-27');
  assert.equal(R.diaEnLaPosicion(450, 1100, P), '2026-12-01');
  assert.equal(R.diaEnLaPosicion(5000, 1100, P), '2026-12-07', 'fuera del gráfico, el último día');
  // CA-02: del 1 al 4 de diciembre, arrastrando en cualquier sentido.
  assert.deepEqual(R.tramoDelArrastre(780, 420, 1100, P), { start: '2026-12-01', end: '2026-12-04' });
  const l = R.lugarDelTramo('2026-12-01', '2026-12-04', P);
  assert.ok(Math.abs(l.izquierda - (4 / 11) * 100) < 1e-9 && Math.abs(l.ancho - (4 / 11) * 100) < 1e-9);
  const t = { kind: 'RANGE', start: '2026-12-01', end: '2026-12-04', label: null };
  assert.deepEqual(R.moverBorde(t, 'end', 1, P), { ...t, end: '2026-12-05' });
  assert.deepEqual(R.moverBorde(t, 'start', -1, P), { ...t, start: '2026-11-30' });
  assert.deepEqual(R.moverBorde({ ...t, end: '2026-12-07' }, 'end', 1, P).end, '2026-12-07', 'no sale del período');
  assert.deepEqual(R.moverBorde({ ...t, start: '2026-12-04' }, 'start', 2, P).start, '2026-12-04', 'no cruza el otro borde');
  const punto = { kind: 'POINT', at: { kind: 'DAY', date: '2026-11-27' }, label: null };
  assert.equal(R.moverBorde(punto, 'end', -1, P).at.date, '2026-11-27');
  assert.equal(R.anuncioDeLaSenal({ ...t, start: '2026-11-27', end: '2026-11-30', label: 'Almuerzos del plan' }, 'B'), 'Señal B, del 27 al 30 de noviembre, Almuerzos del plan');
  assert.equal(R.anuncioDeLaSenal(t, 'A', 3), 'Señal A, del 1 al 4 de diciembre, en los 3 gráficos');
  assert.equal(R.fechasEnPalabras('2026-11-30', '2026-12-02'), 'del 30 de noviembre al 2 de diciembre');
  // El teclado: las flechas mueven el borde derecho; con Mayúscula, el izquierdo. Sin puntero, «Tramo» crea uno.
  assert.match(ARMADO, /onCambiar\(moverBorde\(s, e\.shiftKey \? 'start' : 'end', e\.key === 'ArrowLeft' \? -1 : 1, periodo\)\);/);
  assert.match(ARMADO, /if \(e\.detail === 0\) sumar\(tramoInicial\(periodo\)\);/);
  assert.match(ARMADO, /<span className="visualmente-oculto" role="status" aria-live="polite">/);
});

test('IA-03 · lo que falta para registrar, con su lugar (CA-03)', () => {
  const informe = { findings: [{ title: 'Los días cortos', explanation: '', evidence: { kind: 'CHARTS', charts: [{ kind: 'SUGGESTED', chartId: 'nutricion.energia-por-dia', exercise: null, bodyMetric: null }], period: P }, signals: [] }], recap: { format: 'STORY_9_16', items: [], includePhotos: false, includeMeasures: false, progress: { physical: null, strength: null, consistency: null } } };
  const falta = R.loQueFaltaParaRegistrar(informe, { result: 'MAINTAIN', rationale: 'Va bien.', nextAction: { description: 'Seguir.', nextReviewAt: '2026-12-21' } });
  assert.deepEqual(falta, [{ lugar: 'hallazgo-1-explicacion', texto: 'Falta la explicación del hallazgo 1.' }]);
  assert.equal(R.resumenDeLoQueFalta(falta, 1), 'Para registrar falta 1 cosa: la explicación del hallazgo 1.');
  const sinDecision = R.loQueFaltaParaRegistrar({ ...informe, findings: [] }, null).map((f) => f.lugar);
  assert.deepEqual(sinDecision, ['informe-hallazgos', 'informe-resultado', 'informe-por-que', 'informe-que-cambia']);
  assert.equal(R.loQueFaltaParaRegistrar(informe, { result: 'FINALIZE', rationale: 'x', nextAction: { description: 'x', nextReviewAt: null } }).some((f) => f.lugar === 'informe-proxima'), false, 'al finalizar no hay próxima');
  // «Registrar» con algo pendiente lleva hasta ese campo, en vez de registrar.
  assert.match(ARMADO, /onClick=\{\(\) => \(listo \? onRegistrar\(\) : falta\[0\] && onIrAlLugar\(falta\[0\]\.lugar\)\)\}/);
  // Registrar va con la revisión: `report`, `interpretation: ''` y sin la bandeja.
  assert.match(ARMADO, /interpretation: '',/);
  assert.match(ARMADO, /report: informeParaGuardar\(informe\),/);
  assert.doesNotMatch(sinComentarios(ARMADO), /attachedCharts/);
});

test('IA-04 · el interruptor: apagado, la revisión de hoy; el armado se carga solo prendido', () => {
  for (const a of ['nutrition', 'training']) {
    const r = leer(`app/pro/advisees/${a}/revisiones.tsx`);
    assert.match(r, /const informe = useInformePrendido\(token\);/, a);
    assert.match(r, /informe && !sinInforme \? \(\n\s*<ArmadoDelInforme/, a);
    assert.match(r, /const ArmadoDelInforme = dynamic\(\(\) => import\('\.\.\/informe\/armado-del-informe'\)/, a);
    assert.match(r, /\) : \(\n\s*<FormularioDeRevision /, `${a}: apagado, el formulario de siempre`);
  }
  const interruptor = leer('app/pro/advisees/informe/interruptor.ts');
  assert.match(interruptor, /api\.disponibilidadDelInforme\(token\)\.then\(\(r\) => r\.ok && r\.datos\.data\.enabled\)/, 'ante una falla, apagado');
});

test('IA-05 · un tramo es un recuadro sobre los gráficos alineados, con los tokens', () => {
  // Cada gráfico dibuja las señales sobre su área de trazado, con su escala; la letra, arriba del primer carril.
  assert.match(ARMADO, /<ProveedorDeSenales value=\{dibujables\}>/);
  const paneles = leer('app/pro/advisees/graficos/paneles-alineados.tsx');
  assert.match(paneles, /<SenalesDelCarril senales=\{senales\} x=\{xDe\} porDia=\{escala\.porDia\} alto=\{alto\} conLetra=\{primero\} \/>/);
  const dibujo = leer('app/pro/advisees/graficos/senales-en-el-grafico.tsx');
  assert.match(dibujo, /stroke="var\(--senal\)"/);
  // El punto es una línea vertical fina sobre su día, no una marca suelta arriba de la tarjeta.
  assert.match(dibujo, /<line x1=\{x\(s\.desde\)\} x2=\{x\(s\.desde\)\} y1=\{0\} y2=\{alto\}/);
  // El arrastre se lee contra el área de trazado del gráfico, no contra la tarjeta.
  assert.match(ARMADO, /return \{ izquierda: r\.left \+ MARGEN_IZQUIERDO \* escala, ancho: \(total - MARGEN_IZQUIERDO - MARGEN_DERECHO\) \* escala \};/);
  const css = leer('app/pro/advisees/informe/informe.css');
  // Compacto: «Lo último», las notas, la tabla y «Cómo leerlo», detrás de «Detalle».
  assert.match(css, /\.informe__grafico\[data-detalle='cerrado'\] :is\(\.grafico-base__lectura, \.grafico-base__lectura-linea, \.grafico-base__nota, \.grafico-base__pie, \.grafico-base__detalle\) \{\n\s*display: none;/);
  assert.match(ARMADO, /data-detalle=\{abierto \? 'abierto' : 'cerrado'\}/);
  // El nombre de la persona, el del marco del área.
  for (const a of ['nutrition', 'training']) assert.match(leer(`app/pro/advisees/${a}/revisiones.tsx`), /const nombreDeLaPersona = usePersonaDelArea\(\) \?\? 'la persona';/);
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /#[0-9a-fA-F]{3,8}\b/, 'sin colores fuera de tokens.css');
  const tokens = leer('app/tokens.css');
  assert.equal((tokens.match(/--senal: /g) ?? []).length, 2, 'un valor por tema');
  assert.equal(R.cruzaAreas(['NUTRICION', 'ENTRENAMIENTO', null]), true);
  assert.equal(R.cruzaAreas(['NUTRICION', null]), false);
  assert.deepEqual(R.mover(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
});

test('IA · los textos no califican: sin «cumplimiento», «adherencia» ni «volumen»', () => {
  for (const archivo of ['app/pro/advisees/informe/armado-del-informe.tsx', 'app/pro/advisees/informe/armado-reglas.ts']) {
    assert.doesNotMatch(sinComentarios(leer(archivo)), /cumplimiento|adherencia|volumen/i, archivo);
  }
});
