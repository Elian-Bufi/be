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
  // Nada viene marcado, salvo lo que él mismo marcó «Para la revisión» (`informe-bandeja.test.mjs`).
  assert.match(ARMADO, /const \[elegidos, setElegidos\] = useState<ReadonlySet<string>>\(\(\) => marcadosAlEmpezar\(marcado\.opciones, clavesDeLosHallazgos\(hallazgos\), MAXIMO_DE_HALLAZGOS - hallazgos\.length\)\);/);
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
  assert.match(ARMADO, /onClick=\{\(\) => \(listo \? onRegistrar\(false\) : falta\[0\] && onIrAlLugar\(falta\[0\]\.lugar\)\)\}/);
  // Con «Ajustar» o «Sustituir», «Registrar y preparar…» (crítica de Elián del 2026-12-10): el mismo camino a lo que falta,
  // y después aplica con la pieza común; si no se puede, la causa queda en la pantalla de la revisión registrada.
  assert.match(ARMADO, /onClick=\{\(\) => \(listo \? onRegistrar\(true\) : falta\[0\] && onIrAlLugar\(falta\[0\]\.lugar\)\)\}/);
  assert.match(ARMADO, /PREPARAN_UN_BORRADOR\.has\(d\.result\)/);
  assert.match(ARMADO, /if \(yPreparar\) await aplicacion\.aplicar\(false, r\.datos\.data\.reviewId\);/);
  assert.match(ARMADO, /<NoSeAplicaConSalida/);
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
  // DL-244: también con la revisión resaltada («Mostrar desde»), aunque el hallazgo no tenga señales.
  assert.match(paneles, /<SenalesDelCarril senales=\{senales \?\? \[\]\} x=\{xDe\} porDia=\{escala\.porDia\} alto=\{alto\} conLetra=\{primero\} revision=\{revision\} \/>/);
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

// ─── La revisión del armado (2026-12-09) ───────────────────────────────────────────────────────

test('IA-06 · cada hallazgo tiene un id propio y estable: quitar uno no le pasa su estado al de al lado', async () => {
  const a = R.conIdLocal({ title: 'A', explanation: '', evidence: null, signals: [] });
  const b = R.conIdLocal({ title: 'B', explanation: '', evidence: null, signals: [] });
  const c = R.conIdLocal({ title: 'C', explanation: '', evidence: null, signals: [] });
  assert.notEqual(R.idLocalDe(a), R.idLocalDe(b));
  // Cambiar un campo conserva el id; volver a pasarle `conIdLocal` también.
  assert.equal(R.idLocalDe({ ...a, title: 'otro' }), R.idLocalDe(a));
  assert.equal(R.idLocalDe(R.conIdLocal(a)), R.idLocalDe(a));
  // Quitar el primero: el que queda primero es B, con su id (la key de su tarjeta), no el de A.
  const sinA = [a, b, c].filter((h) => R.idLocalDe(h) !== R.idLocalDe(a));
  assert.deepEqual(sinA.map(R.idLocalDe), [R.idLocalDe(b), R.idLocalDe(c)]);
  // El id no viaja.
  const D = await import('@be/domain');
  assert.equal('idLocal' in D.informeParaGuardar({ findings: [a], recap: D.RECAP_POR_DEFECTO }).findings[0], false);
  const S = sinComentarios(ARMADO);
  assert.match(S, /key=\{idLocalDe\(h\) \|\| `posicion-\$\{i\}`\}/, 'la key de la tarjeta es su id');
  assert.doesNotMatch(S, /<li\s+key=\{i\}\s+className="informe__hallazgo"/);
  // «Deshacer» deshace solo esa acción, sobre lo que hay ahora.
  const conLoEscrito = [{ ...b, title: 'B escrito después' }, c];
  assert.deepEqual(R.reponerEnSuLugar(conLoEscrito, a, 0).map((h) => h.title), ['A', 'B escrito después', 'C']);
  assert.deepEqual(R.devolverALaPosicion([b, c, a], R.idLocalDe(a), 0).map((h) => h.title), ['A', 'B', 'C']);
});

test('IA-07 · el autoguardado sale de a uno: el segundo espera al primero y sale con la versión nueva', () => {
  const cola = new R.ColaDeGuardado(3);
  assert.equal(cola.pedir(), true, 'el primero sale');
  assert.equal(cola.version, 3);
  assert.equal(cola.pedir(), false, 'mientras está en vuelo, otro no sale (con la misma versión daba VERSION_CONFLICT)');
  assert.equal(cola.terminar(4), true, 'al terminar, sale el que quedó anotado');
  assert.equal(cola.version, 4, 'con la versión que devolvió el primero');
  assert.equal(cola.pedir(), true);
  assert.equal(cola.terminar(null), false, 'una falla no cambia la versión');
  assert.equal(cola.version, 4);
  assert.equal(R.esperaDelReintento(0), 5000);
  assert.equal(R.esperaDelReintento(1), 15000);
  assert.equal(R.esperaDelReintento(4), 15000);
  const S = sinComentarios(ARMADO);
  assert.match(S, /if \(!cola\.current\.pedir\(\)\) return;/);
  assert.match(S, /expectedVersion: cola\.current\.version,/);
  assert.match(S, /useCambiosSinGuardar\(!registrada && estadoDelGuardado !== 'al-dia', 'el informe de la revisión'\);/, 'la falla y el conflicto también cuentan como sin guardar');
  assert.match(S, /esperaDelReintento\(intentos\.current\)/, 'el guardado fallido se reintenta solo');
});

test('IA-08 · la figura: nunca la misma toma dos veces, y los puntos siguen a la toma', () => {
  const tomas = [
    { id: 't3', metricas: ['cintura', 'cadera'] },
    { id: 't2', metricas: ['cintura'] },
    { id: 't1', metricas: ['cintura', 'cadera'] },
  ];
  const fig = { currentTakeId: 't3', comparedTakeId: 't2', measures: ['cintura'] };
  // «La toma» pasa a ser la de «Frente a»: se dan vuelta.
  const r = R.figuraConOtraToma(fig, [], tomas, 't2');
  assert.equal(r.currentTakeId, 't2');
  assert.equal(r.comparedTakeId, 't3');
  assert.notEqual(r.currentTakeId, r.comparedTakeId);
  // Otra toma distinta: «Frente a» queda como estaba.
  assert.equal(R.figuraConOtraToma(fig, [], tomas, 't1').comparedTakeId, 't2');
  // Los puntos sobre la toma pasan a la nueva; uno en un sitio que la nueva no mide se quita; los de día quedan.
  const enCintura = { kind: 'POINT', at: { kind: 'TAKE', takeId: 't3' }, siteKey: 'cintura', label: null };
  const enCadera = { kind: 'POINT', at: { kind: 'TAKE', takeId: 't3' }, siteKey: 'cadera', label: 'X' };
  const deDia = { kind: 'POINT', at: { kind: 'DAY', date: '2026-12-01' }, label: null };
  const s = R.figuraConOtraToma(fig, [enCintura, enCadera, deDia], tomas, 't2').senales;
  assert.deepEqual(s, [{ ...enCintura, at: { kind: 'TAKE', takeId: 't2' } }, deDia]);
  assert.match(sinComentarios(ARMADO), /const r = figuraConOtraToma\(previa, x\.signals, tomas, nueva\);/);
});

test('IA-09 · en modo Tramo o Punto, tocar un control o fuera del área de trazado no crea una señal', () => {
  assert.equal(R.creaUnaSenal(false, 120, 600), true);
  assert.equal(R.creaUnaSenal(true, 120, 600), false, '«Detalle» o «Quitar este gráfico» hacen lo suyo');
  assert.equal(R.creaUnaSenal(false, -4, 600), false, 'a la izquierda del área de trazado');
  assert.equal(R.creaUnaSenal(false, 640, 600), false, 'a la derecha');
  for (const control of ['button', 'a', 'input', 'select', 'textarea', 'summary']) assert.ok(R.SELECTOR_DE_CONTROLES.split(', ').includes(control), control);
  const S = sinComentarios(ARMADO);
  assert.match(S, /e\.target\.closest\(SELECTOR_DE_CONTROLES\) !== null/);
  assert.match(S, /if \(!p \|\| !creaUnaSenal\(enUnControl, p\.x, p\.ancho\)\) return;/);
  // Sin días, el teclado tampoco crea señales.
  assert.equal((S.match(/if \(lleno \|\| sinDias\) return;/g) ?? []).length, 3);
  // El anuncio lleva la letra de la nueva, con la regla de `conLetras` (las letras siguen de un hallazgo al otro).
  const h = (n) => ({ title: '', explanation: '', evidence: null, signals: Array.from({ length: n }, () => ({ kind: 'POINT', at: { kind: 'DAY', date: '2026-12-01' }, label: null })) });
  assert.equal(R.letraDeLaSenalNueva([h(2), h(1)], 1, { kind: 'POINT', at: { kind: 'DAY', date: '2026-12-02' }, label: null }), 'D');
  assert.equal(R.letraDeLaSenalNueva([h(0)], 0, { kind: 'POINT', at: { kind: 'DAY', date: '2026-12-02' }, label: null }), 'A');
});

test('IA-10 · DL-244 «Mostrar desde»: la revisión, 4 semanas o 3 meses, terminando con la revisión y nunca menos', () => {
  const revision = { start: '2026-12-09', end: '2026-12-14' };
  assert.deepEqual(R.ALCANCES.map((a) => a.texto), ['Esta revisión', '4 semanas', '3 meses']);
  assert.deepEqual(R.periodoDelAlcance(revision, 'REVISION'), revision);
  assert.deepEqual(R.periodoDelAlcance(revision, 'CUATRO_SEMANAS'), { start: '2026-11-17', end: '2026-12-14' });
  assert.deepEqual(R.periodoDelAlcance(revision, 'TRES_MESES'), { start: '2026-09-15', end: '2026-12-14' });
  // Una revisión de más de 4 semanas: «4 semanas» es la revisión entera (nunca menos), y los dos quedan elegidos.
  const larga = { start: '2026-10-01', end: '2026-12-14' };
  assert.deepEqual(R.periodoDelAlcance(larga, 'CUATRO_SEMANAS'), larga);
  assert.deepEqual(R.alcancesDelPeriodo(larga, larga), ['REVISION', 'CUATRO_SEMANAS']);
  assert.equal(R.ALCANCE_POR_OMISION, 'CUATRO_SEMANAS');
  // Al achicar, una señal de antes se quita y una que cruza el borde se recorta (y se dice, para deshacerlo).
  const h = {
    title: '',
    explanation: '',
    evidence: { kind: 'CHARTS', charts: [], period: R.periodoDelAlcance(revision, 'CUATRO_SEMANAS') },
    signals: [
      { kind: 'RANGE', start: '2026-11-20', end: '2026-11-22', label: null },
      { kind: 'RANGE', start: '2026-12-07', end: '2026-12-10', label: 'Cruza' },
      { kind: 'POINT', at: { kind: 'DAY', date: '2026-12-12' }, label: null },
    ],
  };
  const r = R.conAlcance(h, revision, 'REVISION');
  assert.deepEqual(r.hallazgo.evidence.period, revision);
  assert.equal(r.quitadas, 1);
  assert.equal(r.recortadas, 1);
  assert.deepEqual(r.hallazgo.signals[0], { kind: 'RANGE', start: '2026-12-09', end: '2026-12-10', label: 'Cruza' });
  assert.equal(r.hallazgo.signals.length, 2);
  // Al agrandar, nada se pierde.
  const r2 = R.conAlcance(h, revision, 'TRES_MESES');
  assert.equal(r2.quitadas + r2.recortadas, 0);
  assert.equal(r2.hallazgo.signals.length, 3);
  // La pantalla: el gráfico se lee con el período del hallazgo, la revisión resaltada si se ve lo de antes, y un gráfico
  // nuevo arranca con 4 semanas.
  const S = sinComentarios(ARMADO);
  assert.match(S, /period: periodoDelAlcance\(\{ start: p\.start, end: p\.end \}, ALCANCE_POR_OMISION\)/);
  assert.match(S, /<ProveedorDeUnGrafico token=\{persona\.token\} asesoradoId=\{persona\.asesoradoId\} sesionPerdida=\{persona\.sesionPerdida\} desde=\{periodoDeLaEvidencia\.start\} hasta=\{periodoDeLaEvidencia\.end\}>/);
  assert.match(S, /<ProveedorDeLaRevision value=\{periodoDeLaEvidencia\.start < periodo\.start \?/);
  assert.match(S, /role="radiogroup" aria-labelledby=\{`hallazgo-\$\{n\}-alcance`\}/);
  assert.match(leer('app/pro/advisees/graficos/senales-en-el-grafico.tsx'), /Esta revisión/);
});
test('IA-11 · regla de Elián del 14/12, ningún texto como botón: las acciones de la tarjeta del hallazgo son botones secundarios chicos', () => {
  const armado = leer('app/pro/advisees/informe/armado-del-informe.tsx');
  for (const marca of ['data-quitar-hallazgo', 'data-alinear-grafico']) {
    assert.match(armado, new RegExp(`className="boton boton--secundario boton--compacto"[^\\n]*${marca}`), marca);
  }
  for (const texto of ['Subir', 'Bajar', 'Quitar este gráfico']) {
    assert.match(armado, new RegExp(`className="boton boton--secundario boton--compacto"[^\\n]*>\\s*${texto}`), texto);
  }
  // Ninguna acción del armado queda con aspecto de texto o de enlace (tampoco «Lo que falta», que lleva a su lugar).
  assert.doesNotMatch(armado, /boton--discreto|boton--enlace/);
  assert.match(leer('app/pro/advisees/graficos/patrones/cuerpo-de-patrones-en-pantalla.tsx'), /<Enlace href=\{href\} className="boton boton--secundario boton--compacto" data-abrir-en-analizar>/);
  // «Volver a la revisión» del PDF y del recap, y «Salir» de la presentación, también son botones.
  for (const archivo of ['salidas.tsx', 'recap.tsx']) assert.doesNotMatch(leer(`app/pro/advisees/informe/${archivo}`), /boton--discreto/, archivo);
});