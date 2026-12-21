/**
 * DL-245 · la pasada del 14/12 sobre la revisión del profesional (pedido de Elián: «en la revisión y en los gráficos,
 * todo ultra bien, estético y profesional»):
 * - D245-01: la revisión registrada con informe muestra cada hallazgo con su título aparte de su explicación, y no dice
 *   «no guardó evidencia seleccionada» (el informe es la evidencia);
 * - D245-02: en la figura del armado, el selector de medidas ofrece solo lo medido (sin la edad) y distingue las que se
 *   llaman igual («Pantorrilla · pliegue» y «Pantorrilla · perímetro»);
 * - D245-03: la figura del cuerpo sale con el sexo declarado o, si no contestó, con el de las ecuaciones de la toma (en
 *   «Tomas» y en las salidas del informe), no de hombre para una mujer;
 * - D245-04: al empezar el informe, primero el enfoque, después los sugeridos con datos (sin repetir) y, al final y
 *   apagados, los que no tienen datos en el período;
 * - D245-05: en «Empezar», «Ver con sus datos» y «Hacer la revisión sin informe» son botones, y un nombre que ya termina en
 *   punto no lleva otro;
 * - D245-06: en la presentación, al lado de la figura, las medidas elegidas con las dos tomas y el cambio; en el PDF, la
 *   tabla con las mismas filas; un cambio que da cero dice «sin cambio»;
 * - D245-07: una salida que no se puede abrir avisa en el medio de la pantalla (qué pasó, qué hacer y el camino de vuelta a
 *   la revisión), y si algo falla al dibujarla, lo mismo: nunca en blanco.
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
const d = await import('@be/domain');
const FIGURA = await import('../src/app/pro/advisees/anthropometry/figura-del-sexo.ts');
const S = await import('../src/app/pro/advisees/seguimiento/selector-de-graficos-reglas.ts');
const { REGISTRO_DE_GRAFICOS } = await import('../src/app/pro/advisees/graficos/registros.ts');
const leer = (ruta) => readFileSync(new URL(`../src/${ruta}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

test('D245-01 · la revisión registrada con informe: un hallazgo por renglón, y sin «no guardó evidencia»', () => {
  // La interpretación de una revisión con informe, como la guarda la API (`informeComoTexto`).
  const texto = '1. El fin de semana se fue por encima del objetivo\nEn A, el sábado registraste 2.313 kcal.\n\n2. El abdominal bajó un poco; el resto, igual\nEn B, el pliegue abdominal bajó 0,2 mm.';
  const h = d.hallazgosDeLaInterpretacion(texto, 2);
  assert.deepEqual(h, [
    { numero: 1, titulo: 'El fin de semana se fue por encima del objetivo', explicacion: 'En A, el sábado registraste 2.313 kcal.' },
    { numero: 2, titulo: 'El abdominal bajó un poco; el resto, igual', explicacion: 'En B, el pliegue abdominal bajó 0,2 mm.' },
  ]);
  const componente = sinComentarios(leer('app/pro/advisees/interpretacion-de-la-revision.tsx'));
  assert.match(componente, /<span className="revision-registrada__titulo-del-hallazgo">\{x\.titulo\}<\/span>/);
  assert.match(componente, /<span className="revision-registrada__explicacion">\{x\.explicacion\}<\/span>/);
  // Sin informe, el texto tal cual.
  assert.match(componente, /if \(!h\) return <p>\{revision\.interpretation\}<\/p>;/);
  for (const area of ['nutrition', 'training']) {
    const lista = sinComentarios(leer(`app/pro/advisees/${area}/revisiones.tsx`));
    assert.match(lista, /<span className="revision-registrada__linea">\{lineaDeLaInterpretacion\(revision\)\}<\/span>/, area);
    assert.match(lista, /<InterpretacionDeLaRevision revision=\{revision\} \/>/, area);
    assert.doesNotMatch(lista, /<p>\{revision\.interpretation\}<\/p>/, area);
    assert.match(lista, /<EvidenciaRegistrada\s+conInforme=\{Boolean\(revision\.report\)\}/, area);
  }
  // Con informe y sin referencias, nada; sin informe, el aviso de siempre.
  const evidencia = sinComentarios(leer('app/pro/advisees/evidencia-registrada.tsx'));
  assert.match(evidencia, /if \(revision\.evidenceReferences\.length === 0\) return conInforme \? null : <p className="nota evidencia-registrada__vacia">\{COPY_EVIDENCIA_REGISTRADA\.sinEvidencia\}<\/p>;/);
  // El estilo: el título en su renglón, la explicación debajo, con sus párrafos.
  const css = leer('app/globals.css');
  assert.match(css, /\.revision-registrada__titulo-del-hallazgo \{\s*display: block;/);
  assert.match(css, /\.revision-registrada__explicacion \{[^}]*white-space: pre-line;/);
});

test('D245-02 · las medidas de la figura: sin la edad, y las que se llaman igual se distinguen', () => {
  // Lo que mide una toma de Carolina, en el orden de la toma.
  const toma = ['peso', 'talla', 'edad', 'pliegue-triceps', 'pliegue-pantorrilla', 'perimetro-cintura', 'perimetro-pantorrilla', 'diametro-humero'];
  const m = R.medidasDeLaFigura(toma);
  assert.deepEqual(
    m.map((x) => [x.clave, x.nombre]),
    [
      ['peso', 'Peso'],
      ['talla', 'Talla'],
      ['pliegue-triceps', 'Tricipital'],
      ['pliegue-pantorrilla', 'Pantorrilla · pliegue'],
      ['perimetro-cintura', 'Cintura'],
      ['perimetro-pantorrilla', 'Pantorrilla · perímetro'],
      ['diametro-humero', d.nombreCortoDeMetrica('diametro-humero')],
    ],
  );
  assert.ok(!m.some((x) => x.clave === 'edad'), 'la edad al momento de la toma no es una medida');
  // Con una sola pantorrilla, el nombre corto alcanza.
  assert.deepEqual(R.medidasDeLaFigura(['pliegue-pantorrilla', 'perimetro-cintura']).map((x) => x.nombre), ['Pantorrilla', 'Cintura']);
  // Una guardada que la toma ya no mide, con su nombre corto.
  assert.equal(R.nombreDeLaMedida('perimetro-cadera', m), 'Cadera');
  const armado = sinComentarios(leer('app/pro/advisees/informe/armado-del-informe.tsx'));
  assert.match(armado, /const deLaActual = medidasDeLaFigura\(tomas\.find\(\(t\) => t\.id === actual\)\?\.metricas \?\? \[\]\);/);
  assert.match(armado, /<span>\{m\.nombre\}<\/span>/);
  assert.match(armado, /<th scope="row">\{nombreDeLaMedida\(m, deLaActual\)\}<\/th>/);
  // Las cuatro de entrada salen de la lista ya filtrada: la edad no entra nunca sola.
  assert.equal((armado.match(/deLaActual\.slice\(0, 4\)\.map\(\(m\) => m\.clave\)/g) ?? []).length, 2);
});

test('D245-03 · la figura del cuerpo: la del sexo declarado; sin contestar, la de las ecuaciones de la toma («Prefiero no decirlo» se respeta), en «Tomas» y en las salidas', () => {
  const { figuraDeLaTomaAbierta } = FIGURA;
  // En «Tomas»: lo elegido en «Ecuaciones de» y, si no, lo de sus cálculos guardados (Carolina: ecuaciones de mujeres).
  assert.equal(figuraDeLaTomaAbierta(null, ['MET-GRASA-DW-M', 'MET-IMC']), 'MUJER');
  assert.equal(figuraDeLaTomaAbierta('hombre', ['MET-GRASA-DW-M']), 'HOMBRE', 'lo elegido arriba manda');
  assert.equal(figuraDeLaTomaAbierta('mujer', []), 'MUJER');
  assert.equal(figuraDeLaTomaAbierta(null, ['MET-IMC']), null, 'sin ecuaciones por sexo, ninguna: la regla de siempre');
  const silueta = sinComentarios(leer('app/pro/advisees/anthropometry/silueta-de-las-tomas-en-pantalla.tsx'));
  assert.match(silueta, /const sexo: SexoDeLaLamina = elegida \?\? figuraDelSexo\(perfilDeLaPersona\?\.sex\) \?\? deLaToma \?\? antes \?\? FIGURA_POR_OMISION;/);
  // «Prefiero no decirlo» se respeta: con NO_INDICA, la de la toma no se usa (la elige el profesional, como antes).
  assert.match(silueta, /const deLaToma = perfilDeLaPersona\?\.sex === 'NO_INDICA' \? null : figuraDeLaToma;/);
  const tomas = sinComentarios(leer('app/pro/advisees/anthropometry/evaluaciones.tsx'));
  assert.match(tomas, /figuraDeLaToma=\{figuraDeLaTomaAbierta\(parametros\.get\('ecuaciones'\), clavesDeLosCalculos\)\}/);
  assert.match(tomas, /<SiluetaDeLaToma toma=\{toma\} anterior=\{anterior\} calculos=\{calculos\} \/>/);
  assert.match(tomas, /calculos\.corridas\.filter\(\(c\) => c\.evaluationId === toma\.evaluationId && corridaVigente\(c\)\)/, 'solo los cálculos vigentes de esa toma');
  // En las salidas no está el perfil de la persona: la figura la trae el informe (API-INF-06).
  const salidas = sinComentarios(leer('app/pro/advisees/informe/salidas.tsx'));
  assert.match(salidas, /<SiluetaDeLasTomas ultima=\{ultima\} anterior=\{anterior\} href=\{href\} conLaLamina=\{false\} figuraDeLaToma=\{lectura\.informe\.figure \?\? null\} \/>/);
  // La API la manda solo al profesional, y solo con una figura que se puede ver; la app de la persona no la recibe.
  const api = readFileSync(new URL('../../api/src/informe/lectura-del-informe.ts', import.meta.url), 'utf8');
  assert.match(api, /\.\.\.\(d\.lector\.tipo === 'PROFESIONAL' && tomasDeLasFiguras\.length > 0 \? \{ figure: await figuraDeLasTomas\(tx, r, tomasDeLasFiguras\) \} : \{\}\),/);
  assert.match(api, /const \{ sex \} = await perfilDelAsesoradoPara\(tx, r\.autorId, r\.personaId\);/);
  assert.match(sinComentarios(api), /if \(sex !== null\) return figuraDeLaPersona\(sex, \[\]\);/, 'lo que contestó, aun «Prefiero no decirlo», decide sin mirar las ecuaciones');
  assert.equal(d.figuraDeLaPersona('NO_INDICA', ['MET-GRASA-DW-M']), null);
  assert.match(api, /reemplazadaPor: \{ is: null \}, entradas: \{ none: \{ medicion: \{ anulacion: \{ isNot: null \} \} \} \}/);
  // El contrato: opcional, para que la APK que valida estricto no cambie.
  assert.equal(d.InformeParaLasSalidasSchema.shape.figure.safeParse(undefined).success, true);
  assert.equal(d.InformeParaLasSalidasSchema.shape.figure.safeParse('MUJER').success, true);
  assert.equal(d.InformeParaLasSalidasSchema.shape.figure.safeParse('FEMENINO').success, false);
});

test('D245-04 · al empezar el informe: el enfoque, los sugeridos con datos sin repetir, lo agregado y, al final y apagados, los que no tienen datos', () => {
  const op = (clave) => ({ clave, graph: { kind: 'SUGGESTED', chartId: clave, exercise: null, bodyMetric: null }, titulo: clave, detalle: 'de Nutrición' });
  const conDatos = (o) => !['nutricion.macros-por-kilo', 'cruce.energia-y-peso'].includes(o.clave);
  const enfoque = [op('nutricion.energia-por-dia'), op('cruce.energia-y-peso')];
  const sugeridos = [op('nutricion.energia-por-dia'), op('nutricion.macros-por-kilo'), op('nutricion.macros-en-paneles'), op('antropometria.perfil-por-sitio')];
  const agregados = [op('nutricion.macros-por-kilo')];
  const c = S.candidatosParaEmpezar(enfoque, sugeridos, agregados, conDatos);
  assert.deepEqual(
    c.map((x) => [x.clave, x.origen, x.conDatos]),
    [
      // El enfoque primero, en su orden, aunque uno no tenga datos (lo eligió el profesional).
      ['nutricion.energia-por-dia', 'ENFOQUE', true],
      ['cruce.energia-y-peso', 'ENFOQUE', false],
      // Los sugeridos con datos, sin repetir el del enfoque.
      ['nutricion.macros-en-paneles', 'SUGERIDO', true],
      ['antropometria.perfil-por-sitio', 'SUGERIDO', true],
      // Lo que sumó a mano, aunque sea un sugerido sin datos: no se apaga.
      ['nutricion.macros-por-kilo', 'AGREGADO', false],
    ],
  );
  assert.deepEqual(c.filter(S.vaApagado), [], 'lo agregado a mano y lo del enfoque nunca van apagados');
  // Sin enfoque ni agregados: los sugeridos sin datos van al final, apagados.
  const solos = S.candidatosParaEmpezar([], sugeridos, [], conDatos);
  assert.deepEqual(solos.map((x) => x.clave), ['nutricion.energia-por-dia', 'nutricion.macros-en-paneles', 'antropometria.perfil-por-sitio', 'nutricion.macros-por-kilo']);
  assert.deepEqual(solos.filter(S.vaApagado).map((x) => x.clave), ['nutricion.macros-por-kilo']);

  // Si tiene datos: de lo que ya se leyó, sin lecturas nuevas. Lo que falta no es cero: sin lectura, sin datos.
  const leido = (x = {}) => S.datosDelPeriodo({ coberturaNutricional: null, ejercicios: null, antropometria: null, registroDiario: null, ...x });
  const nada = leido();
  assert.deepEqual([nada.comidas, nada.sesiones, nada.medidas.size, nada.registroDiario.size], [false, false, 0, 0]);
  const p = leido({
    coberturaNutricional: { records: 9 },
    ejercicios: [{ sessions: 0 }],
    antropometria: [{ metricCode: 'perimetro-cintura', observations: 1 }, { metricCode: 'peso', observations: 0 }],
    registroDiario: { estado: 'COMPARTIDO', dias: { pasos: 3, peso: 0, sueno: 0 }, desde: null },
  });
  assert.deepEqual([p.comidas, p.sesiones, [...p.medidas], [...p.registroDiario]], [true, false, ['perimetro-cintura'], ['steps']]);
  const sug = (chartId, bodyMetric = null) => ({ kind: 'SUGGESTED', chartId, exercise: null, bodyMetric });
  const hay = (g, datos = p) => S.conDatosEnElPeriodo(g, datos, REGISTRO_DE_GRAFICOS);
  assert.equal(hay(sug('nutricion.energia-por-dia')), true);
  assert.equal(hay(sug('nutricion.energia-por-dia'), leido({ coberturaNutricional: { records: 0 } })), false, 'sin comidas registradas');
  assert.equal(hay(sug('cruce.energia-y-peso')), false, 'comidas sin peso en el período: no hay qué cruzar');
  assert.equal(hay(sug('antropometria.perfil-por-sitio')), true, 'sin series: por el área (alguna medida en el período)');
  assert.equal(hay(sug('antropometria.perfil-por-sitio'), leido({ coberturaNutricional: { records: 9 } })), false);
  assert.equal(hay(sug('cruce.dos-etapas')), true, 'las dos etapas comparan lo registrado: las comidas alcanzan');
  assert.equal(hay(sug('cruce.dos-etapas'), nada), false, 'sin comidas ni sesiones, no hay qué comparar');
  assert.equal(hay(sug('nutricion.algo-que-este-website-no-conoce'), nada), true, 'uno que este website no conoce no se apaga: ante la duda, se ofrece');
  const armado = (ids) => ({ kind: 'CUSTOM', title: 'x', series: ids.map((metricId) => ({ metricId, exerciseKey: null, setIndex: null, unit: null })), mode: 'PANELS' });
  assert.equal(hay(armado(['registro-diario.pasos'])), true);
  assert.equal(hay(armado(['registro-diario.sueno'])), false);
  assert.equal(hay(armado(['antropometria.perimetro-cintura', 'antropometria.peso'])), true, 'una serie del área alcanza');

  // En la pantalla: los sugeridos siempre (también con un enfoque), CA-01 intacto y el apagado sin «Ver con sus datos».
  const ARMADO = sinComentarios(leer('app/pro/advisees/informe/armado-del-informe.tsx'));
  assert.match(ARMADO, /const sugeridos = useMemo\(\(\) => \(disponibles\.cargando \? \[\] : sugeridosDelArea\(contexto, REGISTRO_DE_GRAFICOS, area\)\), \[disponibles\.cargando, contexto, area\]\);/);
  assert.match(ARMADO, /candidatosParaEmpezar\(delEnfoque, sugeridos, otros, \(o\) => conDatosEnElPeriodo\(o\.graph, datos, REGISTRO_DE_GRAFICOS\), marcado\.opciones\)/);
  // CA-01: nada viene marcado, salvo lo de la bandeja «Para la revisión» (`informe-bandeja.test.mjs`).
  assert.match(ARMADO, /const \[elegidos, setElegidos\] = useState<ReadonlySet<string>>\(\(\) => marcadosAlEmpezar\(/, 'CA-01: fuera de la bandeja, nada viene marcado');
  assert.match(ARMADO, /disabled=\{apagado\}/);
  assert.match(ARMADO, /\{c\.conDatos \? null : <span className="informe__sin-datos">Sin datos en este período<\/span>\}/);
  assert.match(ARMADO, /\{apagado \? null : \(\s*<button/);
});

test('D245-05 · «Empezar»: las acciones son botones, no texto con apariencia de enlace, y el nombre no lleva dos puntos', () => {
  const ARMADO = sinComentarios(leer('app/pro/advisees/informe/armado-del-informe.tsx'));
  // Regla de Elián del 14/12: ninguna acción como texto con apariencia de enlace.
  assert.match(ARMADO, /<button type="button" className="boton boton--secundario boton--compacto" aria-expanded=\{vista === c\.clave\} onClick=\{\(\) => setVista\(vista === c\.clave \? null : c\.clave\)\} data-ver-con-sus-datos>/);
  assert.match(ARMADO, /<button type="button" className="boton boton--secundario" onClick=\{onSinInforme\} data-sin-informe>/);
  const empezar = ARMADO.slice(ARMADO.indexOf('function Empezar('), ARMADO.indexOf('function Hallazgos('));
  assert.doesNotMatch(empezar, /boton--enlace|boton--discreto/, 'en «Empezar» no queda ninguna acción como enlace');
  // El doble punto: «Valeria Q.» ya trae el suyo.
  assert.equal(R.conPuntoFinal('Valeria Q.'), 'Valeria Q.');
  assert.equal(R.conPuntoFinal('Carolina R'), 'Carolina R.');
  assert.equal(R.conPuntoFinal('la persona'), 'la persona.');
  assert.equal(R.conPuntoFinal('Juan Pérez… '), 'Juan Pérez…');
  assert.match(ARMADO, /se ven con los datos de \{conPuntoFinal\(nombreDeLaPersona\)\} Después sumás/);
  assert.doesNotMatch(ARMADO, /\{nombreDeLaPersona\}\./, 'ningún nombre seguido de un punto fijo');
  // El mismo patrón en el anuncio de la señal: su nombre lo escribe el profesional y puede terminar en punto.
  assert.equal((ARMADO.match(/\$\{conPuntoFinal\(anuncioDeLaSenal\(/g) ?? []).length, 2);
  assert.doesNotMatch(ARMADO, /\$\{anuncioDeLaSenal\([^`]*\)\}\./);
});

test('D245-06 · la figura en las salidas: al lado, las medidas elegidas con las dos tomas y el cambio («sin cambio», con su signo)', async () => {
  const M = await import('../src/app/pro/advisees/informe/medidas-de-la-figura-reglas.ts');
  const SR = await import('../src/app/pro/advisees/informe/salidas-reglas.ts');
  const v = (value, unit) => ({ value, unit });
  const toma = (takeId, date) => ({ takeId, date, availability: 'AVAILABLE' });
  const e = {
    kind: 'FIGURE',
    currentTake: toma('t2', '2026-12-11'),
    comparedTake: toma('t1', '2026-11-14'),
    measures: [
      { key: 'peso', current: v(63.5, 'kg'), compared: v(63.5, 'kg') },
      { key: 'pliegue-abdominal', current: v(19.5, 'mm'), compared: v(19.7, 'mm') },
      { key: 'perimetro-cintura', current: v(75.2, 'cm'), compared: v(74.7, 'cm') },
      { key: 'pliegue-pantorrilla', current: v(9, 'mm'), compared: null },
      { key: 'perimetro-pantorrilla', current: v(36, 'cm'), compared: v(360, 'mm') },
    ],
  };
  const senales = [
    { kind: 'POINT', letter: 'B', at: { kind: 'TAKE', takeId: 't2' }, siteKey: 'pliegue-abdominal', label: null },
    { kind: 'POINT', letter: 'C', at: { kind: 'TAKE', takeId: 'otra' }, siteKey: 'perimetro-cintura', label: null },
    { kind: 'RANGE', letter: 'A', start: '2026-12-01', end: '2026-12-03', label: null },
  ];
  const filas = M.medidasEnLaSalida(e, senales);
  // En el orden en que las eligió el profesional.
  assert.deepEqual(filas.map((f) => f.clave), e.measures.map((m) => m.key));
  const [peso, abdominal, cintura, plieguePantorrilla, perimetroPantorrilla] = filas;
  // Cero es «sin cambio», no «0 kg»; los demás, con su signo de verdad.
  assert.equal(peso.cambio, 'sin cambio');
  assert.equal(peso.sinCambio, true);
  assert.equal(abdominal.cambio, '−0,2 mm');
  assert.equal(cintura.cambio, '+0,5 cm');
  assert.equal(abdominal.sinCambio, false);
  assert.deepEqual([abdominal.antes, abdominal.ahora], ['19,7 mm', '19,5 mm']);
  // Lo que falta no es cero; unidades distintas no se restan.
  assert.equal(plieguePantorrilla.cambio, '—');
  assert.equal(plieguePantorrilla.antes, '—');
  assert.equal(perimetroPantorrilla.cambio, 'no comparables');
  // Las que se llaman igual se distinguen, como en el armado.
  assert.deepEqual([plieguePantorrilla.nombre, perimetroPantorrilla.nombre], ['Pantorrilla · pliegue', 'Pantorrilla · perímetro']);
  // La letra de la señal puesta sobre la medida, en una de las dos tomas; la de otra toma o un tramo, no.
  assert.deepEqual(abdominal.letras, ['B']);
  assert.deepEqual(cintura.letras, []);
  assert.equal(SR.diferencia(v(74.7, 'cm'), v(74.7, 'cm')), 'sin cambio');
  assert.equal(SR.diferencia(v(74.72, 'cm'), v(74.7, 'cm')), 'sin cambio', 'lo que redondea a cero tampoco es «0 cm»');

  // En la pantalla: la lista en la presentación, la tabla en el PDF con las mismas filas, la silueta sola en el recap.
  const SALIDAS = sinComentarios(leer('app/pro/advisees/informe/salidas.tsx'));
  assert.match(SALIDAS, /<FiguraDelHallazgo lectura=\{lectura\} hallazgo=\{h\} conTabla=\{false\} conLista \/>/);
  assert.match(SALIDAS, /data-con-medidas=\{conTabla \? 'tabla' : conLista \? 'lista' : undefined\}/);
  assert.match(SALIDAS, /conLista \? <MedidasDeLaFigura evidencia=\{e\} senales=\{hallazgo\.signals\} \/>/);
  assert.match(SALIDAS, /medidasEnLaSalida\(e, senales\)\.map\(\(m\) =>/);
  assert.doesNotMatch(SALIDAS, /nombreCortoDeMetrica\(m\.key\)/, 'el PDF distingue las que se llaman igual');
  assert.match(sinComentarios(leer('app/pro/advisees/informe/recap.tsx')), /<FiguraDelHallazgo lectura=\{lectura\} hallazgo=\{h\} conTabla=\{false\} \/>/);
  const LISTA = sinComentarios(leer('app/pro/advisees/informe/medidas-de-la-figura.tsx'));
  assert.match(LISTA, /import '\.\/medidas-de-la-figura\.css';/);
  assert.match(LISTA, /data-sin-cambio=\{f\.sinCambio \? 'si' : undefined\}/);
  const CSS = leer('app/pro/advisees/informe/medidas-de-la-figura.css');
  assert.match(CSS, /\.hallazgo__cuerpo\[data-evidencia='FIGURE'\] \.hallazgo__evidencia \{\s*width: fit-content;/, 'la tarjeta se ajusta a lo que tiene');
  assert.match(CSS, /\.salida__figura\[data-con-medidas\] \.silueta__diferencia \{\s*display: none;/, 'el cambio va una sola vez, en la lista o en la tabla');
});

test('D245-07 · una salida que no se puede abrir avisa en el medio de la pantalla, con qué hacer y el camino de vuelta', async () => {
  const A = await import('../src/app/pro/advisees/informe/aviso-de-la-salida-reglas.ts');
  const SR = await import('../src/app/pro/advisees/informe/salidas-reglas.ts');
  const falla = (x) => ({ ok: false, issues: [], ...x });
  // El caso del 14/12: la API responde bien, pero esta versión del website no sabe leer un dato nuevo.
  assert.equal(A.motivoDelAviso(falla({ tipo: 'API', status: 200, codigo: 'RESPUESTA_NO_RECONOCIDA' })), 'NO_SE_PUDO_LEER');
  assert.equal(A.motivoDelAviso(falla({ tipo: 'API', status: 404, codigo: 'RESOURCE_NOT_FOUND' })), 'NO_DISPONIBLE');
  assert.equal(A.motivoDelAviso(falla({ tipo: 'RED' })), 'RED');
  assert.equal(A.motivoDelAviso(falla({ tipo: 'API', status: 503, codigo: 'X' })), 'SERVICIO');
  assert.equal(A.motivoDelAviso(falla({ tipo: 'API', status: 429, codigo: 'RATE_LIMITED' })), 'LIMITE');
  // Reintentar no sirve si no se sabe leer: se recarga la página (trae la versión nueva). Lo no disponible no se reintenta.
  assert.equal(A.AVISO_DE_LA_SALIDA.NO_SE_PUDO_LEER.accion, 'RECARGAR');
  assert.equal(A.AVISO_DE_LA_SALIDA.NO_SE_PUDO_DIBUJAR.accion, 'RECARGAR');
  assert.equal(A.AVISO_DE_LA_SALIDA.NO_DISPONIBLE.accion, null);
  for (const m of ['RED', 'SERVICIO', 'LIMITE', 'OTRO']) assert.equal(A.AVISO_DE_LA_SALIDA[m].accion, 'REINTENTAR', m);
  for (const [m, a] of Object.entries(A.AVISO_DE_LA_SALIDA)) {
    assert.ok(a.titulo && a.texto.endsWith('.'), m);
    if (m !== 'NO_DISPONIBLE') assert.equal(a.titulo, 'No pudimos abrir este informe', m);
  }
  // El camino de vuelta: a las revisiones del área, si la dirección la trae; si no, a la ficha.
  assert.equal(A.areaDeLaDireccion('nutrition'), 'nutrition');
  assert.equal(A.areaDeLaDireccion('otra'), null);
  assert.deepEqual(A.vueltaDeLaSalida('a 1', 'training'), { href: '/pro/advisees/training?id=a%201&vista=revisiones', texto: 'Volver a la revisión' });
  assert.deepEqual(A.vueltaDeLaSalida('a 1', null), { href: '/pro/advisees?id=a%201', texto: 'Volver a la ficha' });
  assert.equal(SR.hrefDeLaSalida('pdf', 'a 1', 'r1', 'nutrition'), '/pro/advisees/report?id=a%201&review=r1&salida=pdf&area=nutrition');
  assert.equal(SR.hrefDeLaSalida('pdf', 'a 1', 'r1'), '/pro/advisees/report?id=a%201&review=r1&salida=pdf', 'las direcciones de antes siguen andando');

  // En la pantalla: el aviso en lugar del bloque suelto, y el límite alrededor de cada salida (nunca en blanco).
  const SALIDAS = sinComentarios(leer('app/pro/advisees/informe/salidas.tsx'));
  assert.match(SALIDAS, /if \(!r\.ok\) return setEstado\(\{ tipo: 'fallo', motivo: motivoDelAviso\(r\) \}\);/);
  assert.match(SALIDAS, /if \(estado\.tipo === 'fallo'\) return <AvisoDeLaSalida motivo=\{estado\.motivo\} vuelta=\{vuelta\} onReintentar=\{\(\) => void leer\(\)\} \/>;/);
  assert.doesNotMatch(SALIDAS, /BloqueDeEstado|No se pudo leer el informe/);
  assert.equal((SALIDAS.match(/<LimiteDeLaSalida vuelta=\{vueltaLeida\}>/g) ?? []).length, 2, 'la presentación y el PDF, y el recap');
  const AVISO = sinComentarios(leer('app/pro/advisees/informe/aviso-de-la-salida.tsx'));
  assert.match(AVISO, /static getDerivedStateFromError\(\)/);
  assert.match(AVISO, /<Enlace className="boton boton--secundario" href=\{vuelta\.href\} data-volver>/, 'volver es un botón, no un enlace de texto');
  assert.match(AVISO, /role="alert"/);
  // Los enlaces a las salidas llevan el área; en el armado, son botones.
  assert.match(leer('app/pro/advisees/informe/enlaces-a-las-salidas.tsx'), /hrefDeLaSalida\(e\.salida, asesoradoId, reviewId, area\)/);
  assert.match(leer('app/pro/advisees/nutrition/revisiones.tsx'), /<EnlacesALasSalidas [^>]*area="nutrition" \/>/);
  assert.match(leer('app/pro/advisees/training/revisiones.tsx'), /<EnlacesALasSalidas [^>]*area="training" \/>/);
  assert.match(leer('app/pro/advisees/informe/armado-del-informe.tsx'), /<a className="boton boton--secundario boton--compacto informe__salida-accion" href=\{hrefDeLaSalida\(/);
});

test('DL-245 · los textos nuevos no califican: sin «cumplimiento», «adherencia» ni «volumen»', () => {
  for (const ruta of ['app/pro/advisees/interpretacion-de-la-revision.tsx', 'app/pro/advisees/informe/armado-reglas.ts', 'app/pro/advisees/seguimiento/selector-de-graficos-reglas.ts', 'app/pro/advisees/informe/medidas-de-la-figura.tsx', 'app/pro/advisees/informe/medidas-de-la-figura-reglas.ts', 'app/pro/advisees/informe/aviso-de-la-salida-reglas.ts', 'app/pro/advisees/informe/aviso-de-la-salida.tsx']) {
    assert.doesNotMatch(leer(ruta), /cumplimiento|adherencia|volumen/i, ruta);
  }
});
