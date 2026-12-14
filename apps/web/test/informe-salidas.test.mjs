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

test('IS-08 · DL-244: el gráfico guardado con lo indicado, el eje del período, valores redondos y los días sin registro', async () => {
  const I = await import('../src/app/pro/advisees/informe/instantanea-reglas.ts');
  // Valores redondos: nunca «2.313» como tope (mutación: el máximo de los datos como escala).
  assert.deepEqual(I.valoresRedondos(0, 2313.15, 4, { enteros: false, desdeCero: true }), [0, 1000, 2000, 3000]);
  assert.deepEqual(I.valoresRedondos(67.5, 67.5, 3, { enteros: false, desdeCero: false }), [60, 65, 70, 75], 'todos iguales: se abre a los dos lados');
  assert.ok(I.valoresRedondos(0, 8, 3, { enteros: true, desdeCero: true }).every(Number.isInteger));
  // Nutrición, del 9 al 14 de diciembre: cada día rotulado, el primero y el último adentro; los días que la serie no trae
  // hasta el día de los datos son días sin registro (también en una instantánea de antes); el objetivo, con su rótulo.
  const energia = {
    key: 'k',
    title: 'Calorías',
    period: { start: '2026-12-09', end: '2026-12-14' },
    series: [{ metricId: 'nutricion.energia', label: 'Calorías registradas', unit: 'kcal', values: '1708.75;1701.15;;2313.15', indicated: { kind: 'TARGET', steps: [{ start: '2026-12-09', end: '2026-12-14', low: 1950, high: 1950, label: 'Objetivo · 1.950 kcal' }] } }],
  };
  for (const variante of ['presentacion', 'pdf', 'recap']) {
    const m = I.MEDIDAS_DE_LA_INSTANTANEA[variante];
    const geo = I.geometriaDeLaInstantanea(energia, m, { senales: [{ tipo: 'TRAMO', desde: '2026-12-12', hasta: '2026-12-14' }], datosAl: '2026-12-14' });
    assert.deepEqual(geo.marcasDelEje.map((x) => x.fecha), ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'], `${variante}: cada día del período, ni uno más (antes salía «15 dic»)`);
    for (const x of geo.marcasDelEje) {
      const medio = I.anchoDelTexto(x.texto, m.letraChica) / 2;
      assert.ok(x.x - medio >= 0 && x.x + medio <= m.ancho, `${variante}: «${x.texto}» entra en el dibujo`);
    }
    assert.equal(geo.marcasDelEje[3].semana, 'sáb', 'en un período corto, el día de la semana');
    const c = geo.carriles[0];
    assert.deepEqual(c.huecos.map((h) => h.fecha), ['2026-12-11', '2026-12-13', '2026-12-14'], `${variante}: los días sin registro, huecos (no cero)`);
    assert.deepEqual(c.escala.map((e) => e.texto), ['0', '1.000', '2.000', '3.000']);
    assert.equal(c.indicado.tipo, 'TARGET');
    assert.equal(c.indicado.tramos[0].rotulo.texto, 'Objetivo · 1.950 kcal');
    assert.ok(Math.abs(c.indicado.tramos[0].yAlto - c.yDe(1950)) < 0.01, 'la línea del objetivo, en la escala del carril');
    // El valor escrito: el del día de la señal (el sábado) y el último; no los otros.
    assert.deepEqual(c.valores.map((v) => v.texto), ['2.313']);
  }
  // Después del día de los datos, un día sin dato todavía no es un día sin registro.
  const antes = I.geometriaDeLaInstantanea(energia, I.MEDIDAS_POR_OMISION, { datosAl: '2026-12-12' });
  assert.deepEqual(antes.carriles[0].huecos.map((h) => h.fecha), ['2026-12-11']);
  // Entrenamiento, 34 días: una marca por semana; una sesión se une con la siguiente (un día sin sesión no falta); la franja.
  const series = {
    key: 's',
    title: 'Hip thrust',
    period: { start: '2026-11-11', end: '2026-12-14' },
    series: [{ metricId: 'entrenamiento.repeticiones', label: 'Repeticiones registradas en la serie 1', unit: 'rep', values: '7;;;;;;;7;;;;;;;;;;;;;;8;;;;;;;8', indicated: { kind: 'RANGE', steps: [{ start: '2026-11-11', end: '2026-12-14', low: 6, high: 8, label: 'Indicado 6 a 8 rep · v2' }] } }],
  };
  const geo = I.geometriaDeLaInstantanea(series, I.MEDIDAS_POR_OMISION);
  assert.ok(geo.marcasDelEje.length >= 4 && geo.marcasDelEje.length <= 5, 'una marca por semana');
  assert.ok(geo.marcasDelEje.every((x) => new Date(`${x.fecha}T00:00:00Z`).getUTCDay() === 1), 'los lunes');
  assert.equal(geo.carriles[0].tramos.length, 1, 'las sesiones unidas (antes, puntos sueltos)');
  assert.equal(geo.carriles[0].huecos.length, 0, 'un día sin sesión no es un día sin registro');
  const franja = geo.carriles[0].indicado.tramos[0];
  assert.ok(franja.yAlto < franja.yBajo && Math.abs(franja.yBajo - geo.carriles[0].yDe(6)) < 0.01);
  assert.equal(franja.rotulo.texto, 'Indicado 6 a 8 rep · v2');
  assert.equal(geo.carriles[0].unidad, 'rep');
  assert.equal(I.geometriaDeLaInstantanea({ ...series, series: [{ ...series.series[0], metricId: 'entrenamiento.rir', label: 'RIR registrado en la serie 1', unit: 'RIR' }] }).carriles[0].unidad, '', 'la unidad no se repite si el nombre ya la dice');
  // Tres carriles: en uno bajo, la escala no se amontona (el piso y el techo); en el recap, un carril, el de lo indicado.
  const carga = { metricId: 'entrenamiento.carga', label: 'Carga registrada en la serie 1', unit: 'kg', values: '67.5;;;;;;;67.5;;;;;;;;;;;;;;67.5;;;;;;;67.5' };
  const tres = { ...series, title: 'Hip thrust con barra · ¿Qué cambió entre sesiones?', series: [carga, series.series[0], { ...series.series[0], metricId: 'entrenamiento.rir', label: 'RIR registrado en la serie 1', unit: '', indicated: undefined }] };
  for (const variante of ['presentacion', 'pdf']) {
    const m = I.MEDIDAS_DE_LA_INSTANTANEA[variante];
    for (const c of I.geometriaDeLaInstantanea(tres, m).carriles) {
      const ys = c.escala.map((e) => e.y);
      assert.ok(ys.slice(1).every((y, k) => ys[k] - y >= m.letraChica * 1.4), `${variante}: la escala de «${c.etiqueta}» con aire (${c.escala.map((e) => e.texto).join(' · ')})`);
    }
  }
  const delRecap = I.graficoDelRecap(tres);
  assert.deepEqual(delRecap.series.map((s) => s.metricId), ['entrenamiento.repeticiones']);
  assert.equal(delRecap.title, 'Hip thrust con barra');
  assert.equal(I.graficoDelRecap(energia), energia, 'uno solo, como está');
  // El rótulo de la franja no pisa los datos (en el recap, adentro de la franja quedaba sobre la línea).
  for (const variante of ['presentacion', 'pdf', 'recap']) {
    const m = I.MEDIDAS_DE_LA_INSTANTANEA[variante];
    const c = I.geometriaDeLaInstantanea(delRecap, m).carriles[0];
    const r = c.indicado.tramos[0].rotulo;
    assert.ok(r, `${variante}: la franja lleva su rótulo`);
    const w = I.anchoDelTexto(r.texto, m.letraChica);
    const x0 = r.ancla === 'start' ? r.x : r.ancla === 'end' ? r.x - w : r.x - w / 2;
    assert.ok(!c.puntos.some((p) => p.x >= x0 - m.radio && p.x <= x0 + w + m.radio && p.y >= r.y - m.letraChica - m.radio && p.y <= r.y + 3 + m.radio), `${variante}: el rótulo no tapa un punto`);
  }
  // Las salidas: el dibujo, sin zoom, con la leyenda de lo que se ve.
  const INST = leer('app/pro/advisees/informe/instantanea.tsx');
  assert.match(INST, /Sin registro: no es cero/);
  assert.match(INST, /franjasDeLaUltima\(observaciones, u\.numeros/, 'con «Última serie», la franja de la última de cada sesión');
  assert.match(INST, /ejercicioResuelto\(g\.exercise/, '«el más registrado» se resuelve, como en el armado');
  assert.match(INST, /variante === 'recap' \? graficoDelRecap\(completo\) : completo/);
  assert.match(leer('app/pro/advisees/informe/salidas.css'), /\.hallazgo__evidencia \.salida__graficos:has\(\.instantanea\)/);
  assert.match(SALIDAS, /cuantos=\{graficos\.length\} datosAl=\{lectura\.informe\.chartData\?\.dataAsOf\}/);
});