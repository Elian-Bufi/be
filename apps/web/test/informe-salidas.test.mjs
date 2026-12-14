/**
 * DL-236 · las salidas web del informe de revisión (la presentación, el PDF y el recap). Las reglas, sin React
 * (`informe/salidas-reglas.ts`); las pantallas, leyendo los componentes, como el resto de las pruebas del website:
 * - IS-01: la presentación es portada, un hallazgo por pantalla y cierre; las teclas y la letra de cada señal;
 * - IS-02: el recap ofrece solo lo que va a favor, hasta tres hallazgos, y respeta las zonas seguras de la historia;
 * - IS-03: los temas fijos (la presentación y el recap en Azul noche, el PDF en Claro), el pie de los días sin registro y
 *   la silueta para la figura;
 * - IS-04: las tarjetas de «Así sale» del armado abren cada salida una vez registrada la revisión.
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

const R = await import('../src/app/pro/advisees/informe/salidas-reglas.ts');
const Z = await import('../src/app/pro/advisees/informe/zip-sin-comprimir.ts');
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const SALIDAS = leer('app/pro/advisees/informe/salidas.tsx');
const RECAP = leer('app/pro/advisees/informe/recap.tsx');
const CSS = leer('app/pro/advisees/informe/salidas.css');
const ARMADO = leer('app/pro/advisees/informe/armado-del-informe.tsx');

const toma = (takeId, date) => ({ takeId, date, availability: 'AVAILABLE' });
const INFORME = {
  reviewId: 'r1',
  area: 'NUTRITION',
  adviseeId: 'a1',
  version: { number: 1, recordedAt: '2026-12-07T15:00:00.000Z', reason: null, previousNumber: null },
  period: { start: '2026-11-27', end: '2026-12-07', timeZone: 'America/Argentina/Buenos_Aires' },
  author: { name: 'Lic. Sofía Paz', license: null },
  decision: { result: 'ADJUST', rationale: 'Por los exámenes.', nextAction: { description: 'Un almuerzo rápido.', nextReviewAt: '2026-12-21' } },
  findings: [
    {
      number: 1,
      title: 'Los exámenes movieron todo',
      explanation: 'Registraste menos. Pasa a la vez en los tres gráficos.\nNo decimos que una cosa llevó a la otra.',
      evidence: { kind: 'CHARTS', period: { start: '2026-11-27', end: '2026-12-07' }, charts: [] },
      signals: [{ kind: 'RANGE', letter: 'A', start: '2026-12-01', end: '2026-12-04', label: null }],
    },
    {
      number: 2,
      title: 'Vas hacia tu objetivo',
      explanation: 'La toma va hacia lo que buscás.',
      evidence: { kind: 'FIGURE', currentTake: toma('t2', '2026-12-07'), comparedTake: toma('t1', '2026-11-20'), measures: [] },
      signals: [{ kind: 'POINT', letter: 'B', at: { kind: 'TAKE', takeId: 't2' }, siteKey: 'pliegue-abdominal', label: null }],
    },
  ],
  recap: { format: 'STORY_9_16', items: [{ finding: 2, phrase: null }, { finding: 1, phrase: 'Los exámenes' }], includePhotos: false, includeMeasures: false, progress: { physical: null, strength: null, consistency: null } },
  progress: {
    physical: {
      availability: 'AVAILABLE',
      against: 'PREVIOUS',
      currentTake: toma('t2', '2026-12-07'),
      comparedTake: toma('t1', '2026-11-20'),
      measures: [
        { key: 'pliegue-abdominal', desired: 'DECREASE', current: { value: 16, unit: 'mm' }, compared: { value: 17, unit: 'mm' }, difference: -1, direction: 'TOWARD_GOAL', achievement: true },
        { key: 'peso', desired: 'DECREASE', current: { value: 78, unit: 'kg' }, compared: { value: 77, unit: 'kg' }, difference: 1, direction: 'AWAY_FROM_GOAL', achievement: false },
      ],
    },
    strength: null,
    consistency: { availability: 'AVAILABLE', unit: 'DAYS', count: 5, base: 11, previous: { count: 6, base: 11 }, direction: 'AWAY_FROM_GOAL', achievement: false },
  },
  dataAsOf: '2026-12-07',
};

test('IS-01 · la presentación: portada, un hallazgo por pantalla y cierre; las teclas y la letra de cada señal', () => {
  assert.deepEqual(
    R.diapositivas(INFORME).map((d) => d.tipo),
    ['PORTADA', 'HALLAZGO', 'HALLAZGO', 'CIERRE'],
  );
  assert.deepEqual(R.teclaDeLaPresentacion('ArrowRight', 0, 4, INFORME), { ir: 1 });
  assert.deepEqual(R.teclaDeLaPresentacion('ArrowRight', 3, 4, INFORME), { ir: 3 }, 'no pasa del cierre');
  assert.deepEqual(R.teclaDeLaPresentacion('ArrowLeft', 0, 4, INFORME), { ir: 0 });
  assert.deepEqual(R.teclaDeLaPresentacion('End', 1, 4, INFORME), { ir: 3 });
  assert.deepEqual(R.teclaDeLaPresentacion('Escape', 1, 4, INFORME), { salir: true });
  assert.deepEqual(R.teclaDeLaPresentacion('b', 0, 4, INFORME), { letra: 'B', ir: 2 }, 'la letra lleva a su hallazgo');
  assert.equal(R.teclaDeLaPresentacion('z', 0, 4, INFORME), null, 'una letra que no es de ninguna señal no hace nada');
  assert.equal(R.textoDeLaSenal(INFORME.findings[0].signals[0]), 'Del 1 al 4 de diciembre');
  assert.equal(R.textoDeLaSenal(INFORME.findings[1].signals[0]), 'En la toma, abdominal');
  assert.equal(R.tituloDeLaPortada('2026-11-27', '2026-12-07'), 'Lo que vimos en estas dos semanas');
  assert.equal(R.fechaCorta('2026-12-21'), '21/12');
  assert.equal(R.fechaEnLaZona('2026-12-08T01:30:00.000Z', 'America/Argentina/Buenos_Aires'), '2026-12-07', 'a las 22:30 de Argentina sigue siendo el 7');
  assert.doesNotMatch(SALIDAS, /recordedAt\.slice\(0, 10\)/);
  assert.match(SALIDAS, /onClick=\{\(\) => setActual\(k \+ 1\)\}/, 'el índice de la portada va por posición');
  assert.equal(R.enCuantoTiempo('2026-11-27', '2026-12-07'), 'en dos semanas');
  assert.equal(R.enCuantoTiempo('2026-11-01', '2026-11-30'), 'en este mes');
  assert.equal(R.diferencia({ value: 86, unit: 'mm' }, { value: 92, unit: 'mm' }), '−6 mm', 'el signo de verdad, no un guion');
  assert.equal(R.diferencia({ value: 72.5, unit: 'cm' }, { value: 74, unit: 'cm' }), '−1,5 cm');
  assert.equal(R.diferencia({ value: 1, unit: 'kg' }, { value: 1, unit: 'lb' }), null, 'unidades distintas no se restan');
  assert.match(SALIDAS, /window\.addEventListener\('keydown', alTeclear\)/);
  assert.match(SALIDAS, /requestFullscreen/);
  assert.match(SALIDAS, /className="presentacion__barra" aria-label="Avance de la presentación"/);
});

test('IS-02 · el recap: hasta tres hallazgos con su frase, solo lo que va a favor y las zonas seguras', () => {
  const p = R.pantallasDelRecap(INFORME);
  assert.deepEqual(
    p.map((x) => x.tipo),
    ['PORTADA', 'HALLAZGO', 'HALLAZGO', 'FISICO', 'LO_QUE_SIGUE'],
    'la constancia no va a favor: no se ofrece como logro',
  );
  assert.equal(p[1].hallazgo.number, 2, 'en el orden que eligió el profesional');
  assert.equal(p[1].frase, 'Vas hacia tu objetivo', 'sin frase, el título');
  assert.equal(p[2].frase, 'Los exámenes');
  assert.deepEqual(
    p[3].medidas.map((m) => m.key),
    ['pliegue-abdominal'],
    'del progreso físico, solo lo que va a favor',
  );
  const sinNada = { ...INFORME, progress: { ...INFORME.progress, physical: { ...INFORME.progress.physical, measures: [INFORME.progress.physical.measures[1]] } } };
  assert.ok(!R.pantallasDelRecap(sinNada).some((x) => x.tipo === 'FISICO'), 'sin nada a favor, la pantalla no va');
  assert.deepEqual(R.MEDIDAS_DEL_RECAP.STORY_9_16, { ancho: 1080, alto: 1920, zonaSegura: 250, margen: 86, nombre: 'Historia 9:16' });
  assert.deepEqual([R.MEDIDAS_DEL_RECAP.CAROUSEL_4_5.ancho, R.MEDIDAS_DEL_RECAP.CAROUSEL_4_5.alto], [1080, 1350]);
  assert.match(CSS, /top: calc\(var\(--zona\) \+ 44px\);/, 'nada que leer en lo que tapa Instagram');
  assert.equal(R.archivoDelRecap('Carolina Pérez', 1, 5, 'STORY_9_16'), 'recap-carolina-1-de-5-9x16.png');
  assert.deepEqual(R.cambioPrincipal(INFORME), { cambio: '−1 mm', medida: 'Abdominal', base: 'frente a tu toma del 20/11' }, 'sin nada que dibujar: el cambio a favor, con su unidad y su base');
  assert.equal(R.cambioPrincipal({ ...INFORME, progress: { ...INFORME.progress, physical: null } }), null);
  assert.match(RECAP, /data-sin-medidas=/, 'la figura sin las medidas marcadas: la silueta, sin números');
  assert.equal(R.explicacionDelRecap('Primera oración. Segunda oración más larga.\nOtro párrafo.', 20), 'Primera oración.');
  assert.match(RECAP, /hecho con BE/);
  assert.match(RECAP, /fallas\.push\(k \+ 1\)/, '«Descargar» dice cuáles no se pudieron armar');
  assert.match(RECAP, /navigator\.canShare/);
  assert.match(RECAP, /soloElPrimeroDisponible/, 'en el recap, el primer gráfico que se puede dibujar');
  const zip = Z.zipSinComprimir([{ nombre: 'a.png', datos: new TextEncoder().encode('abc') }]);
  assert.equal(Z.crc32(new TextEncoder().encode('abc')), 0x352441c2);
  assert.deepEqual([...zip.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04], 'empieza como un ZIP');
  assert.equal(new DataView(zip.buffer).getUint16(zip.length - 22 + 10, true), 1, 'el directorio final cuenta un archivo');
  assert.match(RECAP, /i\.recap\.includeMeasures/, 'las medidas, solo si el profesional las marcó');
});

test('IS-03 · los temas fijos, el pie de los días sin registro y la silueta en la figura', () => {
  assert.match(SALIDAS, /<div className="presentacion" data-tema="azul-noche"/);
  assert.match(RECAP, /className="recap"\s+data-tema="azul-noche"/);
  assert.match(SALIDAS, /raiz\.setAttribute\('data-tema', 'claro'\)/, 'el PDF, siempre en Claro');
  assert.equal(R.PIE_DE_LOS_DIAS_SIN_REGISTRO, 'Los días sin registro no cuentan como cero.');
  assert.match(SALIDAS, /<SiluetaDeLasTomas /);
  assert.match(CSS, /@media print/);
  assert.match(CSS, /size: A4;/);
  assert.match(CSS, /var\(--senal\)/);
  assert.match(CSS, /var\(--letra-marca, Poppins\)/);
});

test('IS-04 · «Así sale» abre cada salida una vez registrada la revisión', () => {
  assert.equal(R.hrefDeLaSalida('pdf', 'a 1', 'r1'), '/pro/advisees/report?id=a%201&review=r1&salida=pdf');
  assert.equal(R.salidaDeLaDireccion('recap'), 'recap');
  assert.equal(R.salidaDeLaDireccion('otra'), 'presentacion');
  assert.match(ARMADO, /setRegistrada\(r\.datos\.data\.reviewId\)/);
  assert.match(ARMADO, /if \(registrada \|\| lectura !== 'lista' \|\| estadoDelGuardado !== 'pendiente'\) return;/, 'registrada, no se vuelve a guardar el borrador');
  assert.match(ARMADO, /useCambiosSinGuardar\(!registrada && /, 'ni avisa de cambios sin guardar');
  // DL-245: con el área, para que el aviso de una salida que no abre vuelva a la revisión.
  assert.match(ARMADO, /href=\{hrefDeLaSalida\(s\.salida, asesoradoId, reviewId, area === null \? null : area === 'NUTRICION' \? 'nutrition' : 'training'\)\}/);
  assert.match(ARMADO, /\{reviewId \? '' : ' · al registrar'\}/);
});

test('IS-07 · DL-240: la instantánea se dibuja sin volver a leer; el recap, una lámina por hallazgo y sin cortar textos', async () => {
  const I = await import('../src/app/pro/advisees/informe/instantanea-reglas.ts');
  const g = { key: 'k', title: 'Calorías', period: { start: '2026-12-01', end: '2026-12-05' }, series: [{ metricId: 'nutricion.energia', label: 'Calorías', unit: 'kcal', values: '100;200;n;150;180' }] };
  const geo = I.geometriaDeLaInstantanea(g);
  assert.equal(geo.carriles[0].tramos.length, 2, 'el día sin dato corta la línea (no es cero)');
  assert.equal(geo.carriles[0].huecos.length, 1);
  assert.ok(geo.xDe('2026-12-01') < geo.xDe('2026-12-05'));
  assert.equal(I.graficoDeLaInstantanea({ dataAsOf: '2026-12-05', charts: [g] }, 'k'), g);
  assert.equal(I.graficoDeLaInstantanea(null, 'k'), null, 'sin instantánea, en vivo');
  // Sin hallazgos elegidos para el recap: una lámina por cada uno.
  const sinElegidos = { ...INFORME, recap: { ...INFORME.recap, items: [] } };
  assert.deepEqual(R.pantallasDelRecap(sinElegidos).filter((p) => p.tipo === 'HALLAZGO').map((p) => p.hallazgo.number), [1, 2]);
  // Lo que cambia, largo: va entero en la lámina siguiente.
  const largo = 'Sumamos un almuerzo rápido para los días de exámenes y una colación a media tarde, con lo que tengas a mano en la facultad.';
  const conLargo = { ...INFORME, decision: { ...INFORME.decision, nextAction: { ...INFORME.decision.nextAction, description: largo } } };
  assert.deepEqual(R.pantallasDelRecap(conLargo).at(-1), { tipo: 'LO_QUE_SIGUE_COMPLETO', texto: largo });
  assert.equal(R.tamanoDelTitulo('Corto'), 'grande');
  assert.equal(R.tamanoDelTitulo('x'.repeat(80)), 'chico');
  assert.doesNotMatch(RECAP, /recortar\(/, 'nada se corta con «…» a la mitad');
  assert.match(SALIDAS, /graficoDeLaInstantanea\(lectura\.informe\.chartData, claveDelGraficoDelInforme\(g\.graph\)\)/);
  assert.match(SALIDAS, /data-oculta=\{k === actual \? undefined : 'si'\}/, 'los hallazgos quedan montados: avanzar es al instante');
  const ARMADO = leer('app/pro/advisees/informe/armado-del-informe.tsx');
  assert.match(ARMADO, /reportChartData: instantanea/);
  assert.match(ARMADO, /data-siguiente-decision-al-pie/, '«Siguiente: Decisión» también al pie de los hallazgos');
  assert.match(ARMADO, /data-volver-a-empezar/);
});