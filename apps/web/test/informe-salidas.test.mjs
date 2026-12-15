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
  // El rótulo de la franja va en la leyenda, con su muestra: adentro tapaba los datos y afuera, los números de la escala.
  assert.equal(franja.rotulo, null);
  assert.deepEqual(geo.rotulosDeLoIndicado, ['Indicado 6 a 8 rep · v2']);
  assert.equal(geo.carriles[0].unidad, 'rep');
  assert.equal(I.geometriaDeLaInstantanea({ ...series, series: [{ ...series.series[0], metricId: 'entrenamiento.rir', label: 'RIR registrado en la serie 1', unit: 'RIR' }] }).carriles[0].unidad, '', 'la unidad no se repite si el nombre ya la dice');
  // Tres paneles (la crítica del 14/12 al PR 417): cada uno con su alto, su nombre con aire, la escala ajustada a los datos
  // y a lo indicado, y el RIR indicado como franja angosta, igual que las repeticiones.
  const carga = { metricId: 'entrenamiento.carga', label: 'Carga registrada en la serie 1', unit: 'kg', values: '67.5;;;;;;;67.5;;;;;;;;;;;;;;67.5;;;;;;;67.5' };
  const rir = { metricId: 'entrenamiento.rir', label: 'RIR registrado en la serie 1', unit: '', values: '2;;;;;;;2;;;;;;;;;;;;;;1;;;;;;;1', indicated: { kind: 'RANGE', steps: [{ start: '2026-11-11', end: '2026-12-14', low: 2, high: 2, label: 'Indicado RIR 2 · v2' }] } };
  const tres = { ...series, title: 'Hip thrust con barra · ¿Qué cambió entre sesiones?', series: [carga, series.series[0], rir] };
  for (const variante of ['presentacion', 'pdf']) {
    const m = I.MEDIDAS_DE_LA_INSTANTANEA[variante];
    const g3 = I.geometriaDeLaInstantanea(tres, m);
    for (const [k, c] of g3.carriles.entries()) {
      const ys = c.escala.map((e) => e.y);
      assert.ok(ys.slice(1).every((y, j) => ys[j] - y >= m.letraChica * 1.4), `${variante}: la escala de «${c.etiqueta}» con aire (${c.escala.map((e) => e.texto).join(' · ')})`);
      assert.ok(c.abajo - c.arriba >= m.altoMinimoDelCarril, `${variante}: «${c.etiqueta}» con su alto`);
      if (k > 0) assert.ok(c.arriba - m.altoDelRotulo >= g3.carriles[k - 1].abajo + m.separacion - 0.01, `${variante}: el nombre de «${c.etiqueta}» no toca la base del panel de arriba`);
    }
    const reps = g3.carriles[1];
    assert.ok(reps.minimo >= 4 && reps.maximo <= 10, `${variante}: las repeticiones entre 4 y 10, no de 0 a 10 (${reps.escala.map((e) => e.texto).join(' · ')})`);
    assert.equal(g3.carriles[2].minimo, 0, `${variante}: el RIR no baja de cero`);
    const delRir = g3.carriles[2].indicado.tramos[0];
    assert.ok(delRir.yBajo - delRir.yAlto >= m.radio * 2 + 4 - 0.01, `${variante}: el RIR indicado, una franja angosta (antes, una línea punteada)`);
    assert.deepEqual(g3.rotulosDeLoIndicado, ['Indicado 6 a 8 rep · v2', 'Indicado RIR 2 · v2']);
  }
  const delRecap = I.graficoDelRecap(tres);
  assert.deepEqual(delRecap.series.map((s) => s.metricId), ['entrenamiento.repeticiones']);
  assert.equal(delRecap.title, 'Hip thrust con barra');
  assert.equal(I.graficoDelRecap(energia), energia, 'uno solo, como está');
  // Los días sin registro, en una tira propia debajo de la base: no se leen como un cero.
  for (const variante of ['presentacion', 'pdf', 'recap']) {
    const m = I.MEDIDAS_DE_LA_INSTANTANEA[variante];
    const c = I.geometriaDeLaInstantanea(energia, m, { datosAl: '2026-12-14' }).carriles[0];
    assert.ok(c.yDeLaTira > c.abajo + m.radio, `${variante}: la tira, debajo de la base`);
    assert.ok(I.geometriaDeLaInstantanea(energia, m).abajo >= c.yDeLaTira + m.radio, `${variante}: las fechas, debajo de la tira`);
  }
  assert.equal(I.geometriaDeLaInstantanea(series, I.MEDIDAS_POR_OMISION).carriles[0].yDeLaTira, null, 'sin días sin registro, sin tira');
  // «Mostrar desde»: con semanas de antes, «Esta revisión» desde su primer día; sin semanas de antes, nada.
  const conAntes = I.geometriaDeLaInstantanea(series, I.MEDIDAS_POR_OMISION, { revision: { start: '2026-12-02', end: '2026-12-14' } });
  assert.ok(Math.abs(conAntes.revision.x - (conAntes.xDe('2026-12-02') - conAntes.porDia / 2)) < 0.01);
  assert.equal(conAntes.revision.rotulo.texto, 'Esta revisión');
  assert.equal(I.geometriaDeLaInstantanea(series, I.MEDIDAS_POR_OMISION, { revision: { start: '2026-11-11', end: '2026-12-14' } }).revision, null);
  // Pocos números (mutación: uno en cada punto de un tramo, que tapaba la línea): el último, el de un día marcado y, en un
  // tramo, el más alto y el más bajo.
  const pts = [10, 30, 20, 25, 15, 18].map((valor, j) => ({ x: j, y: 0, fecha: `2026-11-2${j}`, valor }));
  assert.deepEqual(
    I.valoresAEscribir(pts, [{ tipo: 'TRAMO', desde: '2026-11-20', hasta: '2026-11-24' }]).map((p) => p.valor),
    [10, 30, 18],
  );
  assert.deepEqual(I.valoresAEscribir(pts, [{ tipo: 'PUNTO', desde: '2026-11-22', hasta: '2026-11-22' }]).map((p) => p.valor), [20, 18]);
  // La letra de cada señal: ningún número la tapa; la de un día no pisa el nombre del panel ni «Esta revisión».
  for (const variante of ['presentacion', 'pdf', 'recap']) {
    const m = I.MEDIDAS_DE_LA_INSTANTANEA[variante];
    const senales = [
      { tipo: 'TRAMO', desde: '2026-11-11', hasta: '2026-11-20' },
      { tipo: 'PUNTO', desde: '2026-11-18', hasta: '2026-11-18' },
      { tipo: 'PUNTO', desde: '2026-12-13', hasta: '2026-12-13' },
    ];
    const g3 = I.geometriaDeLaInstantanea(tres, m, { senales, revision: { start: '2026-12-02', end: '2026-12-14' } });
    assert.equal(g3.letras.length, 3);
    const r = m.letra * 0.62;
    for (const l of g3.letras) {
      for (const v of g3.carriles.flatMap((c) => c.valores)) {
        const w = I.anchoDelTexto(v.texto, m.letra);
        const x0 = v.ancla === 'start' ? v.x : v.ancla === 'end' ? v.x - w : v.x - w / 2;
        const pisa = x0 < l.x + r && x0 + w > l.x - r && v.y - m.letra < l.y + r && v.y + 3 > l.y - r;
        assert.ok(!pisa, `${variante}: «${v.texto}» tapa una letra`);
      }
    }
    assert.ok(g3.letras[1].y > g3.arriba, `${variante}: la letra de un día junto al nombre del panel va adentro`);
    assert.ok(Math.abs(g3.letras[2].y - g3.arriba) < 0.01, `${variante}: lejos del nombre, sobre el borde`);
    // Ningún número encima del borde de un tramo, de la línea de un día marcado ni del borde de «Esta revisión» (mutación:
    // el «67,5» sobre el borde derecho de A).
    const bordes = [g3.xDe('2026-11-11') - g3.porDia / 2, g3.xDe('2026-11-20') + g3.porDia / 2, g3.xDe('2026-11-18'), g3.xDe('2026-12-13'), g3.revision.x];
    for (const v of g3.carriles.flatMap((c) => c.valores)) {
      const w = I.anchoDelTexto(v.texto, m.letra);
      const x0 = v.ancla === 'start' ? v.x : v.ancla === 'end' ? v.x - w : v.x - w / 2;
      assert.ok(!bordes.some((x) => x > x0 - 3 && x < x0 + w + 3), `${variante}: «${v.texto}» toca un borde`);
    }
  }
  // Nada va tenue (Dirección, 14/12: con una revisión de un día, lo de adentro de una señal salía lavado).
  assert.doesNotMatch(leer('app/pro/advisees/informe/instantanea.tsx'), /instantanea__antes/);
  assert.doesNotMatch(leer('app/pro/advisees/informe/salidas.css'), /\.instantanea__antes/);
  // El pie de la presentación y la cabecera del PDF: el período de los gráficos («Mostrar desde»), no el de la revisión; un
  // solo día, sin «al» (antes, «14/12 al 14/12»).
  const revision = { start: '2026-12-14', end: '2026-12-14', timeZone: 'America/Argentina/Buenos_Aires' };
  const conGraficos = [{ evidence: { kind: 'CHARTS', charts: [], period: { start: '2026-11-17', end: '2026-12-14' } } }, { evidence: { kind: 'PHOTOS' } }];
  assert.deepEqual(R.periodoQueSeMuestra(revision, conGraficos), { start: '2026-11-17', end: '2026-12-14' });
  assert.deepEqual(R.periodoQueSeMuestra(revision, [{ evidence: { kind: 'PHOTOS' } }]), { start: '2026-12-14', end: '2026-12-14' });
  assert.equal(R.periodoEnNumeros('2026-12-14', '2026-12-14'), '14/12');
  assert.equal(R.periodoEnNumeros('2026-12-14', '2026-12-14', true), '14/12/2026');
  assert.equal(R.periodoEnNumeros('2026-11-17', '2026-12-14', true), '17/11 al 14/12/2026');
  assert.equal(R.periodoCorto('2026-12-14', '2026-12-14'), '14 dic');
  assert.doesNotMatch(SALIDAS, /fechaCorta\(i\.period\.start\)\} al/, 'el pie y la cabecera, con el período de los gráficos');
  assert.equal((SALIDAS.match(/periodoDeLosGraficos\(i/g) ?? []).length, 2);
  // Las salidas: el dibujo, sin zoom, con la leyenda de lo que se ve.
  const INST = leer('app/pro/advisees/informe/instantanea.tsx');
  assert.match(INST, /Sin registro: no es cero/);
  assert.match(INST, /geo\.rotulosDeLoIndicado\.map/, 'los rótulos de las franjas, en la leyenda');
  assert.match(INST, /franjasDeLaUltima\(observaciones, u\.numeros/, 'con «Última serie», la franja de la última de cada sesión');
  assert.match(INST, /ejercicioResuelto\(g\.exercise/, '«el más registrado» se resuelve, como en el armado');
  assert.match(INST, /variante === 'recap' \? graficoDelRecap\(completo\) : completo/);
  assert.match(leer('app/pro/advisees/informe/salidas.css'), /\.hallazgo__evidencia \.salida__graficos:has\(\.instantanea\)/);
  assert.match(SALIDAS, /datosAl=\{lectura\.informe\.chartData\?\.dataAsOf\} revision=\{lectura\.informe\.period\}/);
});
test('IS-09 · DL-244 (revisión del PR 421): «no cuenta como cero» solo si el gráfico tiene un día sin registro (mutación: siempre en un hallazgo de gráficos)', async () => {
  const I = await import('../src/app/pro/advisees/informe/instantanea-reglas.ts');
  const grafico = { kind: 'SUGGESTED', chartId: 'x', exercise: null, bodyMetric: null };
  const clave = (await import('@be/domain')).claveDelGraficoDelInforme(grafico);
  const energia = { key: clave, title: 'Calorías', period: { start: '2026-12-09', end: '2026-12-14' }, series: [{ metricId: 'nutricion.energia', label: 'Calorías', unit: 'kcal', values: '1708;1701;;2313;1900;1800' }] };
  const sesiones = { key: clave, title: 'Hip thrust', period: { start: '2026-11-11', end: '2026-12-14' }, series: [{ metricId: 'entrenamiento.repeticiones', label: 'Repeticiones', unit: 'rep', values: '7;;;;;;;7;;;;;;;;;;;;;;8;;;;;;;8' }] };
  // Nutrición con un día que no trae (el 11): sí. Entrenamiento por sesión: un día sin sesión no falta, no.
  assert.equal(I.graficoConDiasSinRegistro(energia, '2026-12-14'), true);
  assert.equal(I.graficoConDiasSinRegistro(sesiones, '2026-12-14'), false);
  // Completo hasta el día de los datos: no (después, un día sin dato todavía no es un día sin registro).
  assert.equal(I.graficoConDiasSinRegistro({ ...energia, series: [{ ...energia.series[0], values: '1708;1701;1650;2313' }] }, '2026-12-12'), false);
  const hallazgo = (charts) => ({ number: 1, title: 't', explanation: 'e', evidence: { kind: 'CHARTS', period: { start: '2026-11-11', end: '2026-12-14' }, charts }, signals: [] });
  const disponible = { graph: grafico, availability: 'AVAILABLE' };
  const con = (g) => ({ chartData: { dataAsOf: '2026-12-14', charts: [g] }, findings: [hallazgo([disponible])] });
  assert.equal(R.hallazgoConDiasSinRegistro(con(energia), con(energia).findings[0]), true);
  assert.equal(R.hallazgoConDiasSinRegistro(con(sesiones), con(sesiones).findings[0]), false);
  assert.equal(R.informeConDiasSinRegistro(con(sesiones)), false);
  assert.equal(R.informeConDiasSinRegistro(con(energia)), true);
  // Sin instantánea (un informe de antes, en vivo) no se sabe: se dice, como antes. Una figura o fotos, nunca.
  assert.equal(R.hallazgoConDiasSinRegistro({ chartData: null }, hallazgo([disponible])), true);
  assert.equal(R.hallazgoConDiasSinRegistro({ chartData: null }, INFORME.findings[1]), false);
  // Las tres salidas lo usan: el pie de la diapositiva, el del cierre y el del PDF, y la nota de la lámina del recap.
  assert.match(SALIDAS, /\{hallazgoConDiasSinRegistro\(i, h\) \? \(\s*<span className="hallazgo__pie">/);
  assert.match(SALIDAS, /\{informeConDiasSinRegistro\(i\) \? <span>\{PIE_DE_LOS_DIAS_SIN_REGISTRO\}<\/span> : null\}/);
  assert.match(SALIDAS, /\{informeConDiasSinRegistro\(i\) \? `\$\{PIE_DE_LOS_DIAS_SIN_REGISTRO\} ` : ''\}Los cambios se leen/);
  assert.match(RECAP, /\{hallazgoConDiasSinRegistro\(i, h, true\) \? <span className="recap__nota">/);
});